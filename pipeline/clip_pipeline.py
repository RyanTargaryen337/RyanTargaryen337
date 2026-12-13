#!/usr/bin/env python3
"""yt-dlp -> ClipsAI -> Postiz.

1. Download a video (any site yt-dlp supports, or a local file).
2. Transcribe it and find clips with ClipsAI, then cut each clip out with ffmpeg.
   Optionally reframe each clip to vertical (9:16): speaker-aware with a Hugging Face
   token (ClipsAI + pyannote), or a plain centre crop without one.
3. Upload every clip to Postiz's media library through its public API and, when
   channels are given, create one post per clip (drafts by default).

Run it with the Python of the ClipsAI virtual environment (see run.sh).
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import mimetypes
import os
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path


def log(msg: str) -> None:
    print(f"[pipeline] {msg}", flush=True)


def run(cmd: list[str]) -> str:
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        sys.stderr.write(result.stdout[-4000:] + result.stderr[-4000:])
        raise SystemExit(f"Command failed ({result.returncode}): {' '.join(cmd[:3])} ...")
    return result.stdout


# ---------------------------------------------------------------- 1. yt-dlp


def download(source: str, workdir: Path, cookies: str | None, max_height: int) -> tuple[Path, str]:
    """Return (path to an mp4 file, title)."""
    if os.path.exists(source):
        path = Path(source).resolve()
        title = path.stem
        log(f"Using local file {path}")
    else:
        ytdlp = shutil.which("yt-dlp") or "yt-dlp"
        cmd = [
            ytdlp, source,
            "--no-playlist",
            "-f", f"bv*[height<={max_height}]+ba/b[height<={max_height}]/b",
            "--merge-output-format", "mp4",
            "-o", str(workdir / "source.%(ext)s"),
            "--print", "after_move:filepath",
            "--print", "after_move:title",
            "--no-simulate", "--quiet", "--no-warnings",
            "--retries", "5",
        ]
        if cookies:
            cmd += ["--cookies", cookies]
        log(f"Downloading {source} with yt-dlp")
        lines = [l for l in run(cmd).splitlines() if l.strip()]
        path, title = Path(lines[-2]), lines[-1]
        log(f"Downloaded '{title}' to {path}")

    # ClipsAI cuts and Postiz/social networks all want H.264/AAC mp4.
    if not _is_h264_mp4(path):
        mp4 = workdir / ("source.h264.mp4" if path.name == "source.mp4" else "source.mp4")
        log("Converting to H.264/AAC mp4")
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path),
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
             "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(mp4)])
        path = mp4
    return path, title


def _is_h264_mp4(path: Path) -> bool:
    if path.suffix.lower() != ".mp4":
        return False
    out = run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name",
               "-of", "csv=p=0", str(path)])
    codecs = set(out.split())
    return "h264" in codecs and "aac" in codecs


# ---------------------------------------------------------------- 2. ClipsAI


def find_clips(video: Path, workdir: Path, args) -> tuple[list[dict], str]:
    from clipsai import ClipFinder, Transcriber

    log(f"Transcribing with WhisperX ({args.whisper_model}); this is slow on CPU")
    transcription = Transcriber(model_size=args.whisper_model).transcribe(
        audio_file_path=str(video), iso6391_lang_code=args.language
    )
    (workdir / "transcript.txt").write_text(transcription.text)
    language = transcription.language

    log("Finding clips")
    finder = ClipFinder(min_clip_duration=args.min_seconds, max_clip_duration=args.max_seconds)
    clips = finder.find_clips(transcription=transcription)
    log(f"ClipsAI found {len(clips)} clip(s)")

    found = []
    for c in clips:
        if len(found) == args.max_clips:
            break
        # ClipsAI can return overlapping segments; keep the first of any overlap
        if any(c.start_time < f["end"] and c.end_time > f["start"] for f in found):
            continue
        found.append({
            "start": round(c.start_time, 2),
            "end": round(c.end_time, 2),
            "text": transcription.text[c.start_char:c.end_char].strip(),
        })
    return found, language


def cut_clip(video: Path, clip: dict, out: Path) -> None:
    run(["ffmpeg", "-y", "-loglevel", "error",
         "-ss", str(clip["start"]), "-to", str(clip["end"]), "-i", str(video),
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)])


def make_vertical(clip_path: Path, out: Path, hf_token: str | None) -> str:
    """Reframe to 9:16. Returns the method used."""
    if hf_token:
        from clipsai import MediaEditor, VideoFile, resize

        crops = resize(video_file_path=str(clip_path), pyannote_auth_token=hf_token,
                       aspect_ratio=(9, 16))
        MediaEditor().resize_video(
            original_video_file=VideoFile(str(clip_path)),
            resized_video_file_path=str(out),
            width=crops.crop_width,
            height=crops.crop_height,
            segments=crops.to_dict()["segments"],
        )
        return "speaker-tracking (ClipsAI)"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(clip_path),
         "-vf", "crop='min(iw,ih*9/16)':ih,scale=-2:'min(ih,1920)'",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-c:a", "copy", "-movflags", "+faststart", str(out)])
    return "centre crop"


def caption_for(text: str, limit: int, suffix: str) -> str:
    text = " ".join(text.split())
    room = limit - (len(suffix) + 1 if suffix else 0)
    if len(text) > room:
        cut = text[: max(room - 1, 0)]
        # finish on a sentence or word boundary
        for stop in (". ", "? ", "! "):
            if stop in cut[len(cut) // 2:]:
                cut = cut[: cut.rindex(stop) + 1]
                break
        else:
            cut = cut.rsplit(" ", 1)[0] + "…"
        text = cut
    return f"{text} {suffix}".strip() if suffix else text


# ---------------------------------------------------------------- 3. Postiz


class Postiz:
    def __init__(self, base_url: str, api_key: str):
        self.base = base_url.rstrip("/") + "/public/v1"
        self.key = api_key

    def _request(self, method: str, path: str, body: bytes | None = None,
                 content_type: str | None = None):
        req = urllib.request.Request(self.base + path, data=body, method=method)
        req.add_header("Authorization", self.key)
        if content_type:
            req.add_header("Content-Type", content_type)
        try:
            with urllib.request.urlopen(req, timeout=600) as resp:
                return json.loads(resp.read() or b"null")
        except urllib.error.HTTPError as e:
            raise SystemExit(f"Postiz {method} {path} failed: {e.code} {e.read()[:500]!r}")

    def integrations(self) -> list[dict]:
        return self._request("GET", "/integrations")

    def upload(self, file: Path) -> dict:
        boundary = uuid.uuid4().hex
        mime = mimetypes.guess_type(file.name)[0] or "application/octet-stream"
        body = b"".join([
            f"--{boundary}\r\n".encode(),
            f'Content-Disposition: form-data; name="file"; filename="{file.name}"\r\n'.encode(),
            f"Content-Type: {mime}\r\n\r\n".encode(),
            file.read_bytes(),
            f"\r\n--{boundary}--\r\n".encode(),
        ])
        return self._request("POST", "/upload", body, f"multipart/form-data; boundary={boundary}")

    def create_post(self, payload: dict):
        return self._request("POST", "/posts", json.dumps(payload).encode(), "application/json")


def pick_channels(postiz: Postiz, wanted: list[str]) -> list[dict]:
    if not wanted:
        return []
    available = [i for i in postiz.integrations() if not i.get("disabled")]
    if wanted == ["all"]:
        return available
    chosen = [i for i in available
              if i["id"] in wanted or i["identifier"] in wanted or i["name"] in wanted]
    missing = set(wanted) - {v for i in chosen for v in (i["id"], i["identifier"], i["name"])}
    if missing:
        names = ", ".join(f"{i['name']} ({i['identifier']}, id {i['id']})" for i in available) or "none"
        raise SystemExit(f"Unknown Postiz channel(s): {', '.join(missing)}. Connected: {names}")
    return chosen


# ---------------------------------------------------------------- main


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("source", help="Video URL (anything yt-dlp supports) or a local video file")
    p.add_argument("--out", default="./clip-runs", help="Folder for downloads, clips and the manifest")
    p.add_argument("--cookies", help="cookies.txt for yt-dlp (needed for YouTube from cloud servers)")
    p.add_argument("--max-height", type=int, default=1080, help="Highest video resolution to download")
    p.add_argument("--whisper-model", default="small",
                   help="WhisperX model: tiny, base, small, medium, large-v2 (bigger = better, slower)")
    p.add_argument("--language", default=None, help="Spoken language code, e.g. en (auto-detected if omitted)")
    p.add_argument("--min-seconds", type=int, default=20, help="Shortest clip")
    p.add_argument("--max-seconds", type=int, default=90, help="Longest clip")
    p.add_argument("--max-clips", type=int, default=5, help="Most clips to keep")
    p.add_argument("--vertical", action="store_true", help="Reframe clips to 9:16")
    p.add_argument("--hf-token", default=os.environ.get("HF_TOKEN"),
                   help="Hugging Face token for speaker-tracking reframing (else centre crop)")
    p.add_argument("--postiz-url", default=os.environ.get("POSTIZ_URL", "http://localhost:3000"),
                   help="Postiz backend URL")
    p.add_argument("--postiz-api-key", default=os.environ.get("POSTIZ_API_KEY"),
                   help="Postiz API key (Settings > Public API); skip Postiz if not set")
    p.add_argument("--channel", action="append", default=[],
                   help="Postiz channel to post to: id, provider (e.g. x) or name; repeatable; 'all' for every channel")
    p.add_argument("--post-type", choices=["draft", "schedule"], default="draft",
                   help="draft (default) leaves posts for review; schedule publishes at the scheduled time")
    p.add_argument("--start", help="First post time, ISO 8601 (default: one hour from now, UTC)")
    p.add_argument("--every-hours", type=float, default=24, help="Gap between posts")
    p.add_argument("--caption-limit", type=int, default=280, help="Maximum caption length")
    p.add_argument("--hashtags", default="", help="Text appended to every caption, e.g. '#podcast #clips'")
    p.add_argument("--settings", default="{}",
                   help='JSON of provider settings by identifier, e.g. \'{"youtube": {"title": "...", "type": "public"}}\'')
    args = p.parse_args()

    run_dir = Path(args.out).resolve() / dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    clips_dir = run_dir / "clips"
    clips_dir.mkdir(parents=True)
    log(f"Working in {run_dir}")

    video, title = download(args.source, run_dir, args.cookies, args.max_height)
    found, language = find_clips(video, run_dir, args)
    if not found:
        raise SystemExit("ClipsAI found no clips. Try a longer video or lower --min-seconds.")

    for n, clip in enumerate(found, 1):
        path = clips_dir / f"clip-{n:02d}.mp4"
        cut_clip(video, clip, path)
        if args.vertical:
            vertical = clips_dir / f"clip-{n:02d}-vertical.mp4"
            clip["reframe"] = make_vertical(path, vertical, args.hf_token)
            path.unlink()
            vertical.rename(path)
        clip["file"] = str(path)
        clip["caption"] = caption_for(clip["text"], args.caption_limit, args.hashtags)
        log(f"Clip {n}: {clip['start']}s-{clip['end']}s -> {path.name}")

    manifest = {"source": args.source, "title": title, "language": language,
                "video": str(video), "clips": found, "postiz": None}

    if args.postiz_api_key:
        postiz = Postiz(args.postiz_url, args.postiz_api_key)
        channels = pick_channels(postiz, args.channel)
        settings = json.loads(args.settings)
        start = (dt.datetime.fromisoformat(args.start) if args.start
                 else dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=1))
        if start.tzinfo is None:
            start = start.replace(tzinfo=dt.timezone.utc)
        posts = []
        for n, clip in enumerate(found):
            media = postiz.upload(Path(clip["file"]))
            clip["postiz_media"] = {"id": media["id"], "path": media["path"]}
            log(f"Uploaded {Path(clip['file']).name} to Postiz media library")
            if not channels:
                continue
            when = start + dt.timedelta(hours=args.every_hours * n)
            payload = {
                "type": args.post_type,
                "date": when.isoformat().replace("+00:00", "Z"),
                "shortLink": False,
                "tags": [],
                "posts": [{
                    "integration": {"id": ch["id"]},
                    "value": [{"content": clip["caption"],
                               "image": [{"id": media["id"], "path": media["path"]}]}],
                    "settings": {"__type": ch["identifier"], **settings.get(ch["identifier"], {})},
                } for ch in channels],
            }
            result = postiz.create_post(payload)
            posts.append({"clip": n + 1, "date": payload["date"], "result": result})
            log(f"Created {args.post_type} post for clip {n + 1} on "
                f"{', '.join(c['name'] for c in channels)} at {payload['date']}")
        if not channels:
            log("No --channel given: clips are in Postiz's media library, no posts created")
        manifest["postiz"] = {"url": args.postiz_url, "posts": posts}
    else:
        log("No Postiz API key: skipping the Postiz step")

    (run_dir / "manifest.json").write_text(json.dumps(manifest, indent=2))
    log(f"Done. Manifest: {run_dir / 'manifest.json'}")


if __name__ == "__main__":
    main()

# Clip pipeline: yt-dlp → ClipsAI → Postiz

One command takes a long video and turns it into short clips scheduled in Postiz:

1. **yt-dlp** downloads the video (any site yt-dlp supports, or a local file) and makes sure it is an H.264/AAC mp4.
2. **ClipsAI** transcribes it with WhisperX, finds self-contained clips in the transcript, and the clips are cut out with ffmpeg. With `--vertical` each clip is reframed to 9:16: following the speaker when a Hugging Face token is given, otherwise a centre crop.
3. **Postiz** gets every clip uploaded to its media library through the public API. With `--channel`, one post per clip is created, captioned with what is said in the clip, spaced `--every-hours` apart. Posts are **drafts** unless you pass `--post-type schedule`.

Everything from a run lands in `clip-runs/<timestamp>/`: the source video, `transcript.txt`, `clips/clip-NN.mp4` and `manifest.json` (clip times, text, captions, Postiz media ids and posts).

## Usage

```bash
export POSTIZ_API_KEY=...            # Postiz: Settings > Public API
pipeline/run.sh "https://www.youtube.com/watch?v=..." \
  --cookies cookies.txt \             # YouTube only, see below
  --language en --max-clips 5 --vertical \
  --channel x --channel linkedin \    # channel id, provider or name; or --channel all
  --hashtags "#podcast"
```

Without `--channel`, clips are only uploaded to the media library. Without `POSTIZ_API_KEY`, the Postiz step is skipped and you just get the clips.

Useful options:

| Option | Default | |
|---|---|---|
| `--whisper-model` | `small` | `tiny` / `base` / `small` / `medium` / `large-v2`; bigger is more accurate and slower |
| `--min-seconds` / `--max-seconds` | 20 / 90 | clip length bounds |
| `--max-clips` | 5 | |
| `--vertical`, `--hf-token` | off | 9:16 reframing; the token (or `HF_TOKEN`) enables speaker tracking via pyannote, whose model terms must be accepted on Hugging Face |
| `--post-type` | `draft` | `schedule` publishes at the post time |
| `--start`, `--every-hours` | in 1 hour, 24 | when the first post goes out and the gap between posts |
| `--settings` | `{}` | per-provider settings, keyed by provider, e.g. `'{"x": {"who_can_reply_post": "everyone"}, "youtube": {"title": "My clip", "type": "public"}}'` |

Some providers need settings even for drafts: Postiz rejects an X post without `who_can_reply_post`, for example. The error message names the missing field.

## Requirements

`run.sh` runs the script with the ClipsAI virtual environment's Python (`/home/user/clipsai/.venv`, or set `CLIPSAI_VENV`). It also needs `yt-dlp` and `ffmpeg` on the PATH, and Postiz running (backend at `http://localhost:3000`, or set `POSTIZ_URL`).

Version notes for the ClipsAI environment (Python 3.12; ClipsAI pins its dependencies loosely and newer releases break it):

```bash
uv pip install -e /path/to/clipsai \
  "torch==2.2.2" "torchaudio==2.2.2" "torchvision==0.17.2" \
  "transformers==4.44.2" "sentence-transformers==3.0.1" \
  "whisperx==3.3.1" "mediapipe==0.10.14" "numpy<2"
```

- facenet-pytorch only works with torch 2.2, so everything else is held to versions that work with it.
- whisperx 3.3.1 brings faster-whisper 1.1.0. Older whisperx releases either crash with newer faster-whisper or need faster-whisper builds that don't install on Python 3.12.
- mediapipe 1.x removed the `solutions` API ClipsAI uses.
- NLTK's `punkt` and `punkt_tab` data must be in `~/nltk_data/tokenizers` (`python -m nltk.downloader punkt punkt_tab`). ClipsAI also tries to download them on every run; if that is blocked it prints an "Error loading punkt" line and carries on.

## YouTube from a cloud server

YouTube answers servers in data centres with "Sign in to confirm you're not a bot". Export your browser's YouTube cookies to a `cookies.txt` file (see the [yt-dlp FAQ](https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp)) and pass it with `--cookies`. The video itself is served from `*.googlevideo.com` hosts, so a network allow-list needs that wildcard too. Running from your own computer needs neither.

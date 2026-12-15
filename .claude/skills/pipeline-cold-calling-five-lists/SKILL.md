---
name: pipeline-cold-calling-five-lists
description: Pipeline.tech play. Five lists (cold ICP accounts, newsletter subscribers, unbooked replies, identified website visitors, missed deals) pooled into one calling queue with a source tag, a fixed script and a parallel dialer, so the meeting is booked on the call instead of over a link. USE WHEN user says "/pipeline-cold-calling-five-lists" OR "cold calling" OR "calling queue" OR "warm calling" OR "dialer play" OR "call the replies" OR "five lists".
author: Pipeline.tech (https://pipeline.tech/plays/cold-calling-five-lists)
version: 0.1.0
requires: pipeline-outbound-core
trigger: Five lists pooled into one calling queue
outcome: Meetings booked on the call
category: send-reply
channels: call, email
tools: Attio, HubSpot, Beehiiv, EmailBison, RB2B, BlitzAPI, LeadMagic, Prospeo, MillionVerifier, BounceBan, Claude, ReadyMode, Nooks, Salesfinity, Dialer, Phone, Slack, Calendly, Google Sheets
---

# Cold Calling on Five Lists

Calling works when three things are true at once: the list is warm or at least qualified, the script is fixed, and the dialer runs lines in parallel so the caller spends the hour talking instead of listening to ringtones. Most teams get one of the three right and write the channel off. This play pools five lists into one queue, tags every row with its source, and books the meeting while the person is still on the line.

Load `pipeline-outbound-core` first. Where a step says "apply core", follow that section of the core skill.

## Inputs

Ask for these before step 1, and save them to `./pipeline-plays.config.json`:

1. Stack answers from core section 1, plus the dialer, caller, calling hours and time zone.
2. The ICP in one paragraph and the Full-TAM Map export, or the sheet that stands in for it.
3. The offer in one sentence, one proof point and the booking calendar.
4. Which of the five sources exist today. A missing source is skipped, never faked.

## Steps

### 1. Define the five lists and their sources
Tools: Attio, HubSpot (option), Beehiiv, EmailBison, RB2B, Google Sheets
Flow:
- Cold ICP accounts | Full-TAM Map, owner or function head by size band | with: Attio, Google Sheets | tag: list 1
- Subscribers | Repeat clickers and new signups matched to a company, never opens | with: Beehiiv | tag: list 2
- Unbooked replies and visitors | Positive, neutral, question and cost replies that never booked, plus identified visitors to pricing or demo pages | with: EmailBison, RB2B | tag: lists 3 and 4
= Missed deals | No-shows, stalled and closed-lost inside the revival window | with: Attio, HubSpot | tag: list 5

- List 1, cold ICP: Full-TAM Map accounts that passed the written ICP. Apply core: enrichment for the decision maker by size band.
- List 2, subscribers and lead-magnet downloads: two clicks in 30 days or a signup in the last 7 days, matched to a company by domain. Opens never make the list.
- List 3, unbooked replies: the handoff from Reply Routing. Interested, question and cost replies that never became a booked time. The number found during routing travels with the reply.
- List 4, website visitors: identified visitors, plus repeat visits to pricing or demo inside 14 days.
- List 5, missed deals: no-shows, deals stalled 30 days, closed-lost inside the revival window (6 months by default).

### 2. Pool into one queue and enrich the numbers
Tools: Google Sheets, BlitzAPI, LeadMagic, Prospeo, MillionVerifier, BounceBan
Flow:
= One queue with a source tag | Dedupe by person, exclusions, then direct dials and mobiles through the waterfall | with: Google Sheets, BlitzAPI, LeadMagic, Prospeo, MillionVerifier, BounceBan | chips: source, time zone, number type, email status

- Merge the five lists into one queue. Every row keeps its `source` tag and the date it qualified. Dedupe by person; on two lists, keep the warmer tag (list 3 beats list 1) and note both.
- Apply core: exclusions. Also remove anyone on a do-not-call list or who asked not to be called.
- Numbers go through a waterfall, each vendor seeing only what the one before it missed. BlitzAPI first for owner-operators. LeadMagic then Prospeo for business mobiles and direct dials. Normalise every number to one format with the country code and record its time zone.
- Any email used alongside the call: apply core: verification. A number with no valid email is still called.

### 3. Tier and set the cadence
Tools: Claude, Attio, HubSpot (option)
Flow:
- Tier 1 | Replies, visitors, met in person, missed deals. Same day, then every 2 to 3 days for two weeks | with: Attio | tag: same day
- Tier 2 | Subscribers and ICP fit with a signal. Weekly | with: Attio | tag: weekly
- Tier 3 | Cold ICP in parallel-dial blocks | with: Attio | tag: blocks

- Apply core: tiering, with the source doing most of the work. Tier 1 is lists 3, 4 and 5 plus anyone met in person: called the same day they land, then every 2 to 3 days for two weeks.
- Tier 2 is list 2 plus any list 1 account with a dated signal: one attempt a week for four weeks.
- Tier 3 is the rest of list 1: parallel blocks by time zone, two attempts per quarter, then email only.
- Claude writes a one-line context note per Tier 1 row from the reply thread or visit history, so the caller knows the hook before the line connects.

### 4. Lock the script
Tools: Claude, Google Sheets
Flow:
= Approved script, memorized | Hook in twenty seconds tied to the source, one question, confirm the email, book live with two times | with: Claude, Google Sheets | chips: you downloaded X, you replied to Y, you were on our pricing page | tag: no ad-libs

- One script per list, approved by the owner and memorized by the caller. No ad-libbed positioning. Sentences may move, claims may not.
- The hook lands inside the first twenty seconds and names the source: "you downloaded X", "you replied to Y about Z", "you were on our pricing page on Tuesday". Cold ICP opens with the segment's pain, never a compliment.
- Then one question, and the caller listens.
- Close by confirming the email on file and booking live with two specific times inside 2 business days. Never "I'll send a link". The invite goes out on the line.
- A voicemail script under 15 seconds: name, company, the source hook, a call-back number. No pitch.

### 5. Run the dialer in parallel
Tools: ReadyMode, Nooks (option), Salesfinity (option), Dialer (option), Phone
Flow:
= 3 to 5 lines in parallel | 500 to 2K dials a day per caller depending on list quality, blocks by time zone | with: ReadyMode, Nooks, Salesfinity | chips: local presence, voicemail auto-skip, calling hours, consent | tag: parallel dial

- Load the queue with the source tag and context note. Dial 3 to 5 lines in parallel, voicemail auto-skip on, local presence on where it is lawful.
- Volume follows list quality: Tier 1 on 2 lines, 100 to 300 dials a day; Tier 3 cold blocks at 1K to 2K dials a day per caller.
- A 90-minute block per time zone, late morning and mid afternoon local time, inside the calling hours and consent rules of the recipient's country and state. A small team runs the same blocks from a plain dialer or the phone.

### 6. Log and route every call
Tools: Attio, HubSpot (option), Calendly, Slack, EmailBison
Flow:
- Every call to the CRM | Recording, disposition, source, duration, next step date | with: Attio, HubSpot | chips: booked, callback, no answer, wrong number, not interested
- Booked meetings | Into the pre-call reminder cadence from Reply Routing | with: Calendly, EmailBison | tag: show rate
= Callbacks and wrong numbers | Callbacks dated as tasks, wrong numbers flagged back to enrichment | with: Attio, Slack

- Apply core: CRM and alerts. Every call writes the recording link, disposition, source tag, duration and next step date. A booked call opens a deal; no-shows stay deals in a lost stage.
- Booked meetings enter the pre-call reminder cadence from Reply Routing: confirmation now, reminders at 24 hours, 4 hours, 1 hour and 10 minutes. Nothing booked past 2 days.
- A callback is a dated task at the time the prospect gave, never a note. A wrong number goes back to step 2 for a second pass; still none, the row stays on the list with a flag.
- "Do not call" removes the number from the dialer and the CRM the same day.

### 7. Read the week by list
Tools: Google Sheets, Claude, Slack
Flow:
= Weekly read by list and by hour | Dials, connects, conversations, meetings, show rate | with: Google Sheets, Claude, Slack | chips: connect rate, conversation rate, meetings per 100 dials | tag: move dial time

- Weekly, per list: dials, connects, conversations over 2 minutes, meetings booked, meetings held, show rate. Connect rate by list and by hour in the prospect's zone.
- Move dial time toward the lists that convert. If list 3 books every 15 connects and list 1 every 80, list 3 is called first each morning.
- Two recordings per caller per week are checked against the script; drift is fixed before the next block.
- Apply core: credits and handoff.

## Guardrails

- Calling hours, consent and do-not-call rules of the recipient's country and state come first.
- The script is the script. A caller who cannot answer a question says so and books the call.
- Never "I'll send a link". Two times, booked live, invite sent before the call ends.
- Opens are not a signal. List 2 is clicks and signups only.
- A number found through Reply Routing is for the warm call about that reply. It never moves to a cold block.

## Example run

User: "/pipeline-cold-calling-five-lists for our payroll offer to 20 to 200 person companies, one caller, Eastern hours, we have the newsletter and visitor identification"

1. Confirmed the CRM, newsletter tool, visitor tool, reply routing and dialer. Loaded the ICP and offer.
2. Week one: 1,840 cold ICP, 212 subscribers, 38 unbooked replies, 61 visitors, 27 missed deals. After dedupe and exclusions 2,104 rows, 126 in Tier 1.
3. Numbers found for 1,537 rows (73 percent), 1,120 of them mobiles. 88 wrong numbers flagged back after the first blocks.
4. Five scripts approved, caller drilled for two days, voicemail under 15 seconds.
5. 4,210 dials across four blocks a day. 389 connects, 141 conversations over 2 minutes, 23 meetings booked on the call, 19 held.
6. By list: replies 9 meetings from 41 connects, missed deals 5 from 29, visitors 4 from 38, subscribers 3 from 67, cold 2 from 214. Cold blocks moved to the last hour; Tier 1 dialed first each morning.

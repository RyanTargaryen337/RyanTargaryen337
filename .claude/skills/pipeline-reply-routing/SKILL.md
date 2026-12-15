---
name: pipeline-reply-routing
description: Pipeline.tech play. One classifier for every email and LinkedIn reply: interested lands in Slack within 5 minutes with a drafted answer and a direct dial, every other reply gets a next step (CC, dated recall, re-queue). Auto-send is off by default behind a 7-day supervised window. USE WHEN user says "/pipeline-reply-routing" OR "reply routing" OR "route replies" OR "reply agent" OR "classify replies" OR "speed to lead".
author: Pipeline.tech (https://pipeline.tech/plays/reply-routing)
version: 0.1.0
requires: pipeline-outbound-core
trigger: Any reply to any campaign (email or LinkedIn)
outcome: Interested in Slack in 5 minutes, every other reply gets a next step
category: send-reply
channels: email, linkedin, call
tools: EmailBison, HeyReach, Claude, Slack, Attio, LeadMagic, Prospeo, MillionVerifier, BounceBan, Calendly
---

# Reply Routing

A reply is the most expensive thing a campaign produces, and most teams answer it hours later with a bare booking link. After 20 minutes the chance of a meeting drops by half or more, so this play runs on one clock. Every reply gets a bucket, a value score and a next step, and the rep only touches the ones that need a human.

Load `pipeline-outbound-core` first. Where a step says "apply core", follow that section of the core skill.

## Inputs

Ask for these before step 1, and save them to `./pipeline-plays.config.json`:

1. Stack answers from core section 1, plus the Slack channel and its owner.
2. The ICP in one paragraph, used by the value score.
3. The offer in one sentence, one proof point and the booking link.
4. Rep hours and time zone, and whether a newsletter exists.

## Steps

### 1. Collect every reply in one place
Tools: EmailBison, Instantly (option), HeyReach
Flow:
- Email replies | Webhook or 2-minute polling; the sequence stops for that contact on any reply | with: EmailBison, Instantly
- LinkedIn replies | Same pipe, same clock | with: HeyReach
= One queue, deduped by thread | Receive time starts the 5-minute clock | chips: thread, campaign, step, lead record, received at

- Turn on the sender's reply webhook, or poll the replies endpoint every 2 minutes. LinkedIn replies come in the same way.
- Attach the thread, campaign, step, lead record and receive time, which starts the 5 minute clock. Dedupe by thread.
- Stop the sequence for that contact the moment any reply lands. Apply core: send rules.

### 2. Classify intent and score value
Tools: Claude
Flow:
= Six buckets plus a separate value score | One LLM pass; value from ICP fit, company size and urgency | with: Claude | chips: interested, question, objection or cost, wrong person, not now, out of office | tag: one pass

- One pass, two outputs. First the intent bucket, exactly one of six: interested, question or more info, objection or cost, wrong person or referral, not now or long-term, out of office or auto-reply.
- Second a value score from 1 to 5 from ICP fit, company size and urgency in their words. Keep it separate from intent.
- Return a one-line reason and a confidence. Below 0.7 the rep picks the bucket in Slack, and the choice is kept as a labelled example for step 7.
- "Not interested", "unsubscribe" or "stop" is not a bucket and gets no reply. Mark do-not-contact in the sender and the CRM, log it, done.

### 3. Alert on interested within 5 minutes
Tools: Slack, LeadMagic, Prospeo
Flow:
= Slack card within 5 minutes | The reply, the profile, the direct dial if found, and a drafted answer | with: Slack, LeadMagic, Prospeo | chips: Tier 1 warm call, Tier 2 email, Tier 3 template | tag: speed to lead

- Interested and question replies post to Slack inside 5 minutes of receive time. The card carries the reply, profile, value score with reason, direct dial if found, and the draft from step 4.
- Apply core: tiering. Score 4 or 5 is Tier 1: the owner calls the direct dial first, then sends the written answer. Score 3 adds a LinkedIn connection. Score 1 or 2 gets the written answer only.
- Measure receive time to first human action. The median is the play's KPI.

### 4. Draft the answer, rep sends
Tools: Claude, EmailBison, HeyReach
Flow:
= Rep sends, two or three specific times | Never a bare booking link; cost replies get the 7 to 9 minute frame | with: Claude, EmailBison, HeyReach | chips: interested, more info, cost, book a call

- Every draft: under 100 words, in the thread, from the inbox that got the reply, no greeting line, no re-pitch, no repeat of a hook from the cold email. The rep edits and sends.
- Interested: thank them in one line, share the proof point, propose two or three specific afternoon slots in the next 2 to 4 business days, computed from today. The booking link rides along with the times, never alone.
- More info: a short neutral breakdown, the proof point, a soft time proposal. Agreed to a call then went quiet: place a slot and say it is on the calendar.
- Cost: the pricing model in two sentences, it depends on scope, ask for 7 to 9 minutes. The odd number reads as specific and low commitment.
- Objection: acknowledge in one line without defending, then a lower-commitment ask (a 15 minute walk-through).

### 5. Route everything else
Tools: LeadMagic, Prospeo, MillionVerifier, BounceBan, EmailBison, Beehiiv (optional)
Flow:
- Wrong person | CC the right one, or find and verify a new lead | with: LeadMagic, Prospeo, MillionVerifier, BounceBan
- Not now | A dated recall, 90 days when no date is given; long-term to the newsletter | with: Beehiiv
- Out of office | Re-queued 7 to 14 days out | with: EmailBison

- Wrong person with a name: reply in the thread, CC that person, reference the conversation, restate the offer in one line. Without a name: ask for the right title, then find the contact. Apply core: enrichment. Apply core: verification. The new lead enters a fresh sequence with `source: referral`.
- Not now: one line accepting the timing, a dated recall in the CRM (their date, default 6 months), a newsletter add if one exists.
- Out of office: no reply. Re-queue the same step 7 to 14 days out, or the day after a stated return date.

### 6. Log to the CRM
Tools: Attio, HubSpot (option)
Flow:
= Every reply on the CRM record | with: Attio, HubSpot | chips: bucket, value score, owner, next step date

- Apply core: CRM and alerts. Every reply writes bucket, score, reason, action, owner, minutes to first action and the thread link. Recalls and re-queues are dated tasks, not notes.
- Interested with a proposed time opens a deal. No-shows and disqualified calls stay deals, in a lost stage, so the funnel counts every booked call.

### 7. Supervise for 7 days before any auto-send
Tools: Slack, Attio
Flow:
= 7-day supervised window | Auto-send stays off until a bucket agrees with the rep 95% of the time, then only for that bucket | with: Slack, Attio | tag: auto-send off

- For the first 7 days the rep approves or edits every draft in every bucket. Record approved, edited or wrong bucket, then compute agreement per bucket at day 7.
- Auto-sending is off by default. The user may turn it on per bucket at 95 percent agreement with at least 20 examples, and only for out of office re-queues, not-now acknowledgements and named-referral CCs. Interested, more info, cost and objection are always sent by a human.

### 8. Pre-call reminders and report
Tools: Calendly, EmailBison, HeyReach, Phone
Flow:
= Confirmation, reminders, warm call | with: Calendly, EmailBison, HeyReach, Phone | chips: now, 24 h, 4 h, 1 h, 10 min, no bookings past 2 days

- Never book more than 2 days out. On booking: confirmation email with a 60 second video. Reminders at 24 hours, 4 hours, 1 hour, and 10 minutes before with a reschedule option. Tier 1 also gets a LinkedIn connection and a call a few hours before.
- Weekly: replies, bucket mix, median minutes to first action, meetings, show rate, agreement per bucket.
- Apply core: credits and handoff.

## Guardrails

- The 5 minute clock runs in rep hours only; outside them the action is due 5 minutes into the next working hour. Never auto-send to beat it.
- Never a bare booking link. Times first, link second, same message.
- A direct dial found for a reply is for the warm call about that reply. It never moves into a cold calling block; cold dialing has its own play and its own consent rules.

## Example run

User: "/pipeline-reply-routing for our outsourced SDR offer, Slack channel #replies, I work 9 to 5 Eastern"

1. Confirmed the webhook, LinkedIn tool, CRM and channel. Loaded the ICP and proof point.
2. Week one: 148 replies. 41 interested or more info, 12 cost, 9 objection, 17 wrong person, 23 not now, 46 out of office. 6 bucketed by hand.
3. 53 Slack cards, median 2 minutes 40 seconds to card. 11 Tier 1, 7 with a direct dial, 4 calls connected.
4. 53 drafts sent after rep edits, 19 meetings booked inside 2 days, 15 showed.
5. 17 wrong-person replies became 13 CCs and 4 new verified leads. 23 recalls dated, 46 re-queued 10 days out.
6. Day 7 agreement: out of office 100 percent, not now 96 percent, referral CC 88 percent. Auto-send on for the first two only.

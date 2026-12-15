---
name: pipeline-full-tam-map
description: Pipeline.tech play. Map every company that fits the ICP and get a count you can trust. Pulls each segment from at least two sources (account databases with generated title keywords, lookalike tools from seed customers, Google Maps and directories, public registries and ATS feeds), merges and dedupes by domain then name plus state then phone, qualifies every company from its own website before any paid people lookup, detects tech stack where the ICP needs it, sizes the result, and writes the TAM to the CRM with a source column and a 60-day refresh. USE WHEN user says "/pipeline-full-tam-map" OR "full TAM map" OR "map the TAM" OR "how big is our market" OR "build the full account list" OR "size the ICP".
author: Pipeline.tech (https://pipeline.tech/plays/full-tam-map)
version: 0.1.0
requires: pipeline-outbound-core
trigger: An ICP file and at least two data sources
outcome: Every company that fits, with a count you can trust
category: foundation
channels: email
tools: Apollo, Ocean.io, AI Ark (option), DiscoLike (option), Crunchbase (option), BuiltWith (option), Google Maps, Serper, Apify, Firecrawl, Claude, Attio, HubSpot (option), Google Sheets, CSV
---

# Full-TAM Map

Every outbound number you read later sits on top of this list, so it has to be the whole market and not one vendor's slice of it. No single database sees every company, and vendor industry labels are wrong often enough that you cannot filter on them alone. Pull from at least two sources per segment, merge, read every website before you spend a credit, and you get a count to plan a year of campaigns on.

Load `pipeline-outbound-core` first. Where a step says "apply core", follow that section of the core skill.

## Inputs

Ask for these before step 1, and save them to `./pipeline-plays.config.json`:

1. The ICP. Read `./icp.md` if it exists (from ICP from Won Deals). Otherwise ask for one paragraph: sub-verticals, headcount band, geography, the problem you solve, who owns it, any must-have technology.
2. Five to ten seed customers as domains, best accounts first.
3. Stack answers from core section 1, plus which account databases and lookalike tools the user can access.
4. Where the TAM should live: the CRM or a sheet.

## Steps

### 1. Split the ICP into segments
Tools: Claude
Flow:
= One row per segment | Sub-vertical, headcount band, geography, buyer title, must-have tech, and the sources that can see it | with: Claude | chips: segment, filters, sources, seeds

- Read the ICP and write one row per segment: sub-vertical, headcount band, geography, buyer title, required or excluded technology.
- For each segment, name the two or more sources that can see it. SaaS lives in Apollo and a lookalike tool; a local or licensed segment lives in Google Maps or a registry, where a database under-counts.
- Assign the seeds to segments; a segment with none gets its lookalike pull later, from the first companies that qualify.

### 2. Pull the account databases
Tools: Apollo, Apify, Crunchbase (option), BuiltWith (option)
Flow:
- Firmographic pull | Industry, headcount and location filters per segment, exported with every company field the database offers | with: Apollo, Apify | chips: name, domain, headcount, industry, location | tag: volume
- Title keyword pass | 20 to 30 generated title variations run as a people search on the same filters, to catch mislabelled companies and count buyers | with: Apollo, Claude | chips: titles, buyer count
- Niche databases | Funding and investors, tech stack, ecommerce or agency directories, where the segment lives there | with: Crunchbase, BuiltWith | tag: option

- Apollo is the volume source. Pull each segment on industry, headcount and location filters; when the list is large, export through an Apollo scraper on Apify (about 0.20 USD per 1K rows) rather than credits.
- Have Claude generate 20 to 30 title keyword variations for the buyer, informal and legacy titles included, and run them as a people search on the same company filters. This surfaces companies the industry label hid and gives a buyer count per company for step 7. Do not buy the contacts yet.
- Pull niche databases where the segment lives: Crunchbase for funding stage and investors, BuiltWith for a required technology, StoreLeads for ecommerce brands, Clutch for agencies.
- Every row gets a `source` column with the database name and the pull date.

### 3. Expand from seed customers
Tools: Ocean.io, AI Ark (option), DiscoLike (option)
Flow:
- Lookalikes from seeds | 5 to 10 seed domains at standard similarity, headcount and country matching the segment, paginated to the end | with: Ocean.io, AI Ark | chips: similarity 0.79, headcount, country
- Google-sourced check | Indexed from the open web rather than LinkedIn, so its count is a better gauge of the true market | with: DiscoLike | tag: market gauge

- Run Ocean.io first with 5 to 10 seed domains per segment at standard similarity (about 0.79), headcount and country set to the segment. Paginate to the end; the first page is not the market. Drop to 0.70 only when results are thin.
- AI Ark is an alternative when the user has it. DiscoLike sources from Google rather than LinkedIn, so when its count sits far above the database count, the database is under-reporting that segment.
- Keep the similarity score as a column for tiering later.

### 4. Pull where databases cannot see
Tools: Google Maps, Serper, Apify, Firecrawl
Flow:
- Google Maps and directories | Exact category by city for local or owner-operated segments, counted before anything is paid for | with: Google Maps, Apify | chips: category, city, phone, website
- Registries and ATS feeds | Licensing registries, association member lists and public job feeds, pulled broad and filtered later | with: Serper, Firecrawl | tag: free source

- If a segment is local or owner-operated, query Google Maps by exact category and city and scrape the results. Zip code beats city where categories are dense. The Local TAM from Google Maps play has the full method.
- Where the ICP is defined by a licence, a membership or a hiring pattern, go to the record itself: state licensing registries, association member lists, public ATS job feeds (Greenhouse, Lever and Ashby publish JSON). Serper finds the pages, Firecrawl or Apify fetch them. Pull broad, filter in step 6.
- Rows that arrive without a domain get one in a separate pass (company name plus city into Serper, first non-directory result), since asking inline costs recall.

### 5. Merge and dedupe
Tools: CSV, Google Sheets, Claude
Flow:
= One company, one row | Dedupe by domain, then company name plus state, then phone; keep every source that saw the company | with: CSV, Claude | chips: domain, name plus state, phone, source count | tag: floor not ceiling

- Normalize domains (strip protocol, www and paths) and merge on domain first. Match the remaining rows on normalized company name plus state, then on phone.
- When sources disagree on headcount or industry, keep both values in their own columns.
- Write a `sources` column listing every source that saw the company, and a `source_count`.
- Keep the raw pull from every source as its own file; the merged table is derived. Apply core: lists.
- Read the overlap. Under 30 percent means a third source is worth the pull. Any single source's count is a floor.

### 6. Qualify on the website, detect the stack
Tools: Firecrawl, Claude, BuiltWith (option)
Flow:
- Website read | Homepage plus about page, a yes or no ICP verdict with one reason from a cheap model, before any paid people lookup | with: Firecrawl, Claude | chips: verdict, reason, confidence | tag: cheap model
- Tech detect | Saved homepage HTML searched for the vendors the ICP requires or excludes | with: Claude, BuiltWith | chips: tech found, competitor present | tag: when ICP needs it

- Fetch the homepage and about page of every merged company. Have a cheap model answer: does this company match the ICP, yes or no, one reason, and a confidence. This routinely removes 25 to 40 percent of a raw pull.
- Keep the no's in the file with their verdict, out of the TAM count. A later ICP revision may want them.
- If the ICP names a technology (an ecommerce platform, a CRM, a competitor), search the saved homepage HTML for its script and link patterns; BuiltWith is the paid option when the pattern is not visible.
- Retry blocked and timed-out sites through a headless fetcher before marking them unknown; unknown stays in the TAM, flagged.
- Apply core: exclusions, so customers, open deals and competitors leave before anything is sized.

### 7. Size, write and schedule the refresh
Tools: Claude, Attio, HubSpot (option), Google Sheets (option)
Flow:
- Size the market | Qualified companies times buyers per company; over 100K contacts test broadly, under 30K go surgical | with: Claude | chips: companies, contacts, 60 to 80 pct reachable
= Write the TAM | Every company to the CRM or sheet with segment, source, verdict and tech columns; raw pulls kept; refresh in 60 days | with: Attio, HubSpot, Google Sheets | chips: segment, sources, verdict, pulled_at | tag: refresh 60 days

- Multiply qualified companies by the buyer count from step 2 for a contact estimate per segment. Above 100K contacts, be aggressive and test broadly. Below 30K, be surgical: every email matters.
- Expect to reach 60 to 80 percent of companies after enrichment. Plan campaign volume on that number, not on the TAM.
- Write every company to the CRM (or a sheet) with columns: segment, sources, source_count, icp_verdict, reason, tech_detected, similarity, pulled_at.
- Refresh in 60 days: re-run steps 2 to 4, merge new companies in, and flag those that no longer appear in any source.
- Print the count per segment with the sources that fed it. Apply core: credits and handoff.

## Guardrails

- Never report one source's count as the market. Say "at least" until a second source has been merged.
- Never spend a people-lookup credit on a company that has not passed the website read.
- Never let a vendor industry label include or exclude a company on its own. The website decides.
- A company without a domain is one to resolve, not one to drop.
- This play ends at a company list. Contacts, enrichment and sending belong to the plays built on it.
- A TAM older than 60 days is an estimate, not a map.

## Example run

User: "/pipeline-full-tam-map, ICP is in ./icp.md: payroll and compliance software for US staffing agencies, 20 to 500 people"

1. Read icp.md and split into two segments (light industrial staffing, healthcare staffing). Took 8 seed domains, confirmed Apollo, Ocean.io, DiscoLike and Attio.
2. Apollo returned 6,400 companies on industry filters; the 24-title people pass added 1,900 more and a buyer count averaging 2.8 per company.
3. Ocean.io returned 3,100 lookalikes at 0.79 across both segments. DiscoLike returned 4,700, which marked the database pull as a floor.
4. Two association member lists added 900 rows, 740 after domain resolution.
5. Merged to 12,300 unique domains, 11,800 after the name plus state and phone passes. Source overlap was 41 percent.
6. 7,900 passed the website read (67 percent). 212 removed as customers, open deals or competitors. Tech detect not needed for this ICP.
7. 7,688 companies, about 21,500 contacts, under 30K so surgical. Written to Attio with source columns, raw pulls kept, refresh set for 60 days.

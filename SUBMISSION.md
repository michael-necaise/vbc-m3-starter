# Module 3 Playbook Submission — Service Request Portal

**Name:** Michael Necaise
**Live URL:** https://morrowlane-service-requests-mn.netlify.app/
**Repo:** https://github.com/michael-necaise/vbc-m3-starter

## What I built

I built a working online Service Request Portal for Morrowlane Workplace Solutions' regional operations team across Minneapolis, Chicago, Denver, and Austin. Staff can submit new workplace service requests, search and filter existing requests, update each request's status as work progresses, and export the full list to a spreadsheet file. Three summary tiles at the top automatically track open requests, urgent open requests, and requests completed in the most recent month. Every submission is checked for required details and saved to a hosted database so new requests stay saved after refreshing or closing the browser.

## Debug Log

**Symptom:** Every feature worked locally on my Mac—submitting a valid request saved it, updated the summary tiles, and kept the row after a refresh. After deploying to Netlify, the page and all 22 starter requests loaded normally, but submitting a new request failed with an HTTP 500 error on `POST /api/requests` and displayed "Could not save the request." on screen.

**What I asked Claude:**

> I submitted a valid service request on the deployed site at https://morrowlane-service-requests-mn.netlify.app/. I expected it to save the new row, show up at the top of the table, and stay after a refresh like it did locally. Instead, the form returned a 500 error on POST /api/requests and showed "Could not save the request." What's going on? Explain the root cause without fixing it yet.

**Root cause:** The local back end saved new requests by writing to a CSV file (`data/requests.csv`) next to the app's code. That works on a laptop running a single persistent server, but Netlify runs Next.js API routes inside short-lived serverless functions whose code folder is read-only. Reading the starter CSV succeeded, while writing to it failed—and even writing to a temporary folder would lose saved rows between runs or deploys.

**Fix:** I created a free Supabase project, ran SQL to create a `public.requests` table matching the app's columns (without Row Level Security for this course exercise), and imported the 22 seed rows from `data/seed-requests.csv`. I added `SUPABASE_URL` and `SUPABASE_ANON_KEY` to Netlify's environment variables (keeping secrets out of the repo), had Claude Code switch all `/api/*` routes from local CSV files to Supabase, and pushed to redeploy.

**Verification:** After setting Netlify visitor access to public, I verified the live site logged-out (`200` on `/`, `/api/requests`, `/api/summary`, and `/api/export`), submitted a valid request (`id 24`, Denver, Medium, 8:31 AM MT), confirmed it appeared in Supabase, and refreshed the live page to confirm it remained at the top of the table with updated tiles (`10 / 2 / 0`).

## Test pass results

| # | Check | What I did | Result | Fix made |
|---|---|---|---|---|
| 1 | Valid entry | Submitted a valid Denver / Medium request (`id 24`) on the live Netlify URL, checked Supabase, and refreshed the page | Pass — saved with HTTP 201, appeared in Supabase, and persisted at the top of the table after refresh (23 rows; tiles 10 / 2 / 0) | Fixed via Supabase migration (Steps 8–9) |
| 2 | Empty form | Sent `POST /api/requests` with all four fields blank | Pass — rejected with HTTP 400 (`"Requester name is required."`) and nothing saved | None needed |
| 3 | Duplicate-ish | Submitted the identical `Step10 DupTest` request twice in a row | Pass (expected behavior) — both saved with HTTP 201 (`id 25` and `id 26`), showing there is no duplicate check | None needed (noted in Known limitations) |
| 4 | Absurd values | Tested a 501-character description, invalid location (`"Mars"`), invalid priority (`"SuperMegaUrgent"`), and whitespace-only requester name | Pass — all four rejected with HTTP 400 and clear field-naming error messages; nothing saved | None needed |
| 5 | Hand-checked tile math | Counted open, urgent open, and newest-month completed rows by hand across all 25 live rows (newest month `2026-12`) and downloaded `/api/export` | Pass — hand math (`12 / 2 / 0`) matched `GET /api/summary` exactly; `/api/export` returned HTTP 200 (`morrowlane-requests.csv`) with all 25 rows | None needed |

## Known limitations

- **No authentication or access control:** Anyone with the live URL can view requests, submit new ones, change statuses, and export the CSV, so only fictional data should be used.
- **No duplicate detection:** Submitting the same request twice creates two separate entries.
- **No edit or delete controls in the UI:** Users can update a request's status, but fixing a typo or removing a test entry requires editing the table directly in Supabase.
- **No rate limiting or audit history:** The portal does not throttle rapid submissions or log who changed a request's status and when.

## Assessment

Claude Code moved fastest once I gave it a clear contract and let it work in structured steps. It built all five API routes (`GET/POST /api/requests`, `PATCH /api/requests/[id]`, `GET /api/summary`, and `GET /api/export`), added server-side validation, upgraded the front-end design with search and filters, and later migrated the storage layer from local CSV files to Supabase in just a few minutes per step.

My biggest "almost-right" moment happened right at deployment. Locally, every single test passed—saving, validation, hand-checked tile math, status updates, and CSV export—so the app looked finished. When I first deployed to Netlify, all three API routes returned 404 because my local commits had not been pushed to GitHub yet. Once pushed, the table loaded cleanly, which made the site look healthy until I actually tried to save a row and hit an HTTP 500 because Netlify's serverless filesystem is read-only. Catching that required testing the real save path on the live URL instead of trusting a green build. I also double-checked why "Completed this month" dropped from 5 to 0 after adding a December 2026 request and verified by hand that it matched the README's newest-month rule.

Next time, I would tell AI up front where the app will be hosted so we design for a hosted database from the start, ask it to confirm `git push` before testing a deploy, and always verify public logged-out access before sharing a link.
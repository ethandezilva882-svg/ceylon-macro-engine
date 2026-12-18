# Security

This is a student project and is **not deployed** yet. This file records how it is secured today, what is known to be missing, and what went wrong earlier and how it was fixed.

## Reporting a problem

Contact the developer through GitHub (https://github.com/ethandezilva882-svg). Please do not put exploit details in a public issue, ask for a private way to share them first.

## What is in place

- Passwords are hashed with bcrypt. Registration enforces 8 to 72 bytes (the bcrypt limit). Emails are validated.
- Login is limited to 5 attempts per minute per IP, and registration to 3 per hour per IP. Too many attempts return HTTP 429 with a Retry-After header.
- `ALLOW_REGISTRATION=false` closes public sign-up while existing users can still log in.
- Only CBSL data is used. The current code has no committed secrets, `.env` files or raw data files.
- The frontend sets no cookies and loads no third-party scripts or fonts.

## Known limits

- The rate limiter keeps counts in memory, so it only works with a single worker. Behind a reverse proxy it needs the proxy headers configured, or all users share one bucket.
- There is no per-account lockout yet.
- Some development dependencies have known advisories (`npm audit` reports none in production code). Python packages still to review: starlette, urllib3, python-jose, pyasn1, soupsieve.
- An old database password exists in Git history. Treat it as exposed: it must be changed everywhere it was ever used, and any real deployment will use fresh credentials.

## Lessons learned

### Check a data source's terms before writing code against it

In June 2026 I wrote a prototype that queried the Colombo Stock Exchange (CSE) website's API and stored the results in a local database. The prototype sent browser-style request headers so the requests looked like normal page visits. I only read CSE's website terms afterwards. They allow personal, non-commercial viewing and do not allow copying or storing their content without written permission.

What I did about it:

- Removed the scraper and the related database tables in July 2026 and rescoped the project to CBSL data only.
- Confirmed in December 2026 that the current code, database and data folder hold no CSE data. The old code is still visible in Git history, and I chose not to rewrite public history to hide it.
- Rule going forward: read a source's terms first. Never disguise requests to get around a block. CBSL's site blocks scripts, so its files are downloaded by hand and imported with `python -m Scrapers.refresh`.

What I would do differently: read a source's terms before I write any code against it, not after, and check whether they allow storing data before I build a database around it. I would also never make a script look like a normal visitor to get past a block, because that works around a control instead of respecting it. The gap was in my process, since I had no step that said "check the terms first", so that step now comes before any new data source.

# SEO Discover Tool — v0.1

Multilingual English, Spanish, German, French, Italian and Portuguese website and account-based SEO research beta. PHP 8.3 backend and dependency-free HTML/CSS/JS. Python 3 generates 90 indexable HTML pages, canonical/hreflang tags, robots.txt and sitemap.xml.

## Features
- Keyword Explorer (DataForSEO Keyword Ideas, source filters; 10 ideas for guests, 20 for registered Free, 50 or 100 for Pro/admin per search).
- Keyword Volume Checker: 12-month trend, peak month, available-month average and history CSV.
- Keyword Difficulty Checker: KD distribution, local filters and prioritized low-KD keywords. Both use Keyword Overview, up to 10 exact terms.
- Domain Overview: global authority, backlinks and referring domains, plus country/language organic and paid visibility, rankings and competitors. Five-link previews for backlinks and referring domains, with direct links to the detailed report. Seven bounded requests including monthly historical organic traffic (3 completed months for Guest/Free and 12 for Pro/admin), $0.35 conservative reserve before cache hits; individual sections can be unavailable. Competitors default to descending estimated monthly traffic, and the analyzed domain alone is labeled above its bubble. Actual provider charges are settled against the reserve.
- Local SEO Lead Finder: one DataForSEO live Maps SERP (depth 100, displays up to 50 businesses), public business phone, website and ratings. $0.01 conservative reservation; exact charge settled from provider response. No extra rank or traffic calls. Public contact lookup is triggered explicitly, with signed per-result URLs, rate limits, bounded same-site HTTP fetching and public-IP validation. It does not use paid APIs or consume search quota. Email and social links are not guaranteed; WhatsApp links are manual and unverified. CSV download and copy include only the currently visible business rows and public contacts already found. No additional API requests or persistent contact lists, CRM, or mass messaging.
- CPC, intent, ads competition, historical monthly mini charts, sort and CSV export.
- Backlink & Referring Domains Checker: worldwide links and authority, 50 rows per page, separate link and referring-domain reports with CSV download for the displayed page. Initial estimate $0.05; subsequent pages $0.026. Shared beta budget and optional cache.
- Five free browser tools: SERP preview, meta tags, keyword density, robots.txt and XML sitemap.
- No credit card or signup for browser tools. Live data includes a limited three-search guest trial and account-based Free/Pro quotas; automated payments are not yet available.

## Local visual preview (no paid API)
Run `python3 build.py` and then `python3 -m http.server 8080 --directory public`. Open http://localhost:8080. Static preview does not execute PHP; free browser tools work. The dashboard on the home and English-only example rows on each tool page (ten rows, except a compact saved Heiwork domain report with up to four rows per table) are explicitly illustrative; they are generated from static fixtures, perform no provider calls, consume no quota, and are hidden when actual results appear. The language selector remembers the last chosen interface language in localStorage; direct default-English routes respect it, while explicitly localized URLs remain independently indexable. Live report charts use the bundled dependency-free Canvas renderer, with HTML fallbacks and hover/keyboard values.

## Ubuntu deployment
Existing Apache document root: `/var/www/seodiscovertool`; keep the Git checkout outside the document root. Requires Python 3, rsync, OpenSSL, PHP 8.3 FPM with cURL and PDO SQLite, Apache rewrite and AllowOverride All.

```sh
cd /opt
git clone https://github.com/maumartti/seodiscovertool.git
cd seodiscovertool
sudo bash deploy.sh
```

For updates: `cd /opt/seodiscovertool && git pull --ff-only && sudo bash deploy.sh`.
The installer validates PHP syntax and runs backend fixtures before building and copying pages. It backs up the existing webroot and preserves DataForSEO credentials and daily usage balances. The beta code is no longer accepted by the API.

### Account setup before deployment
Install php8.3-sqlite3 (and php8.3-curl if needed). In Google Cloud Console, create an OAuth client of type Web application and configure the exact authorized redirect URI `https://seodiscovertool.com/account.php` and JavaScript origin `https://seodiscovertool.com`. During Google's testing stage, add your administrator Google account as a test user. Configure these files privately as root, with group www-data and mode 0640:
- `/etc/seodiscovertool/admin.email`: administrator's Google email address.
- `/etc/seodiscovertool/google.client-id`: OAuth client ID.
- `/etc/seodiscovertool/google.client-secret`: OAuth client secret.

The deployment stops before overwriting the website if any of these is missing. Google sign-in uses a server-side authorization-code exchange with state and PKCE. Admin access is assigned only to the configured verified Google identity, never to self-registered email/password users. Manual registrations verify their email via PHP mail (configure and test outgoing mail on the server). Google-authenticated and email-verified users are activated automatically while there are fewer than 50 approved unblocked Free accounts. The administrator can manage blocked and waitlisted users and manually assign Pro. Live payments are not implemented. Do not expose or commit provider credentials, OAuth secrets or the account database.

Accounts and usage totals use MySQL/MariaDB after the one-time migration described below. Before migration, the legacy SQLite database remains at `/var/lib/seodiscovertool/accounts.sqlite`. Neither credentials nor the legacy database belong in the webroot. Back up both MySQL and the private state directory safely. Users can opt into marketing emails; no mailing automation is enabled. Free/Pro limits: 10/200 tool queries (including cache hits and billed provider attempts) per UTC day and $0.50/$10 provider allowance per calendar month UTC, including conservative reservations. Cache hits count toward query limits but not budget. Free users and guests share a $1 daily live-data cap. Guest trials have a separate $0.50 daily reservation cap inside that shared cap and the existing global daily cap. Guests get three queries per 90-day first-party cookie, and a three-query daily network limit to reduce cookie-reset abuse. No raw network addresses are kept in guest quota rows; an independent server-generated guest.hash-key produces HMAC identifiers. Verified registered users get ten daily searches separately from guest use. Customer accounts display query counts and the percentage of remaining monthly new-data allowance, not internal provider spend or dollar caps. Only admin API responses retain provider cost; the owner account shows its internal monthly spend. Marketing pages disclose the monthly allowance without revealing provider costs. The owner is exempt from per-account usage limits but remains subject to the existing global budget. Pro assignment is manual for testing only. Free live reports are server-limited to 20 keyword ideas, 5 ranked keywords, 3 competitors, 5 backlinks/referring domains per list and 10 local businesses. Exact volume and difficulty checks still support up to 10 keywords per request. The upgrade dialog and plan page offer a Pro interest request (US$17.99 proposed monthly price); no charges are collected. The administrator can see the interest flag in My Account.

The app serializes paid reports and reserves at least $0.05 per call, with a default $0.50 global daily budget (UTC). The total daily budget (0–50 USD) is configured in `/etc/seodiscovertool/beta.daily-budget` (root:www-data, 0640). Confirmed successful responses release unused reservations; errors or uncertain responses retain them. This is a conservative application-side limiter, not a provider billing guarantee. MySQL setup activates the private shared SEO report cache via `/etc/seodiscovertool/cache.enabled`. Cache hits do not incur new DataForSEO calls. DataForSEO’s published FAQ permits retaining client copies and using processed results inside analytics reports; review upstream restrictions for your own use. Maps listings and per-website contact lookups are not archived.

API documentation: https://docs.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live/ and https://docs.dataforseo.com/v3/dataforseo_labs/google/keyword_overview/live/.
Organic KD is separate from Ads competition. Null metrics are never converted to zero.
Before public release, validate Google login, manual email delivery, all tools, bot protection, payment integration, monitoring, privacy/legal requirements and actual margins. Do not enable public promotion before testing.

## Validation
Browser smoke tests can run against a static HTTP server. PHP end-to-end testing requires PHP 8.3 + cURL and the user's live DataForSEO account. Deployment runs PHP syntax checks and backend fixture tests before copying files. Live calls require available guest trials or an approved authenticated account, and available budget.

## Countries and search languages

The deployment script downloads the official DataForSEO Labs country/language catalogue (locations_and_languages), retaining only country entries and Google-supported languages. The endpoint documents a zero-cost response, unlike keyword research calls. The catalogue is refreshed every seven days, including Uruguay (2858, Spanish), and an existing valid catalogue is retained if a refresh fails. If the first refresh fails, deployment stops before copying files. The local static preview uses a small sample catalogue. Production validation checks the same generated catalogue. To force refresh as root:
```sh
cd /opt/seodiscovertool
python3 sync_locations.py --force
bash deploy.sh
```
Hover over the result-table column headings for descriptions of SEO metrics; the info button also works by keyboard or touch without changing sorting.

For a country/language combination unavailable in DataForSEO Labs, Keyword Explorer and Keyword Volume Checker can use the Google Ads live API. The deployment also synchronizes the free Google Ads locations and languages catalogues, so only supported options are offered. The preferred local language is selected when a country changes. A cross-language Ads request shows a data-availability notice (internal estimate $0.09 per task, reserve $0.10); KD and intent are unavailable and organic difficulty filtering is disabled. The difficulty, domain and local lead tools do not send a paid request for an unsupported Labs combination. Google Ads suggestions are filtered by minimum volume and sliced to the user's requested row limit on the server. Source is identified in results; provider cost is not displayed to customers. Live Ads pricing: https://dataforseo.com/pricing/keywords-data/google-ads.


### Visual analytics

The results use inline, accessible score gauges, metric icons and a competitive bubble plot. Bubble positions use logarithmic axes (log(1 + value)) so both small and large domains remain visible; bubble area represents shared keyword count, with a small minimum marker for visibility. The map uses only the same rows visible in the table for the current plan.

Country flags use [flag-icons](https://github.com/lipis/flag-icons) v7.3.2 (MIT). Common flags are bundled in `src/flags` with the original license. Deployment optionally downloads and caches the complete pinned SVG collection with `sync_flags.py`. No third-party request is made from the user's browser; missing flags fall back to emoji. Download failure does not interrupt deployment.

## Saved Heiwork demonstration
The bundled screenshot snapshot contains recorded Heiwork metrics and visible competitor/backlink previews; unavailable fields are blank rather than invented. To capture the complete real example on the production server once, run `sudo -u www-data php8.3 capture_heiwork_demo.php --capture` from the checkout (after deployment prerequisites exist), then `bash deploy.sh`. This reuses the normal optional report cache and shared daily budget; missing sections may incur one-time DataForSEO charges. The script saves only the four display rows per table and selected metric fields to `/var/lib/seodiscovertool/heiwork-demo.json`, outside the document root. Re-running `--capture` does not fetch again; `--refresh` is explicit. All visits and subsequent builds use saved data, never query the provider for the demo. All example URLs are non-clickable. Ensure the provider's data license allows this public saved demo.

### Private owner analytics
The verified Google owner sees a dashboard in My Account. No normal user can request the dashboard or user list. Activity is recorded only after trusted pointer, keyboard, wheel or touch input on a visible page, throttled to one event per minute. Page entry, tab focus, scripted events and idle tabs do not count. Known crawler user agents and official Google crawler-only IP ranges (cached during deployments) are filtered for analytics, not blocked from crawling the site. Browser automation detection is heuristic, not absolute verification of a human. Traffic and online graphs show only newly interaction-qualified sessions; earlier unqualified traffic is retained privately until normal retention expires, not counted. Registered accounts, registration charts and query totals are unchanged. Online represents qualifying browser sessions active in the last five minutes, not a count of unique people. Registered-user query totals use the existing usage database. Country information comes from a local DB-IP Country Lite lookup, updated on deployments when stale; no visitor IP is sent to a geolocation service. Analytics uses the same MySQL database after migration; the legacy analytics SQLite file remains in the private state directory as a backup. Recent session IP records are pruned after 30 days of inactivity on the next analytics operation, pseudonymous daily visitor totals after 90 days; customer last activity and online status are derived from retained interaction-qualified sessions. Visitor tracking begins after deployment, while existing registrations and query totals are available immediately.

### API budget and abuse protection
The owner dashboard (My Account) shows application-accounted daily/monthly expense, guest/Free expense and monthly cost by registered user, with a daily spend chart. The owner can lower the daily and monthly caps and pause new paid data. The root-managed ceiling in `/etc/seodiscovertool/beta.daily-budget` remains authoritative; the maximum monthly cap defaults to 31 times that ceiling. Settings are atomically persisted in the private state directory. A corrupt ledger or policy blocks new paid work. All paid tools and the owner CLI demo use the same lock and budget ledger; concurrent requests wait no more than about 2.5 seconds for the lock. Cached results still count toward account queries when caching is enabled; browser-only tools are unaffected. Reservations are conservative estimates (Maps has a smaller reserve); confirmed costs replace them, uncertain costs remain reserved. The application ledger is not an absolute provider billing cap. Set the additional daily expense cap in the DataForSEO Dashboard (API Settings) and review its usage independently: https://dataforseo.com/help-center/limit-my-payments. The app does not change provider billing settings.

Attempt limits apply before API lookup (including failed requests), by authenticated account or guest session and network; IPv6 is grouped by /64 and forwarded headers are not trusted. Registration attempts share limits across Google and email signup, 5 per hour and 12 per 24 hours per network; existing accounts are unaffected. Contact crawling has its own bounded limits and signed Maps-issued contact tokens. Guest, Free and Pro query limits remain 3 one-time, 10/day, and 200/day, respectively, subject to their additional budget and approval limits. Backlink paging is bounded to the first 10,000 rows. This is defense in depth, not immunity against distributed bot traffic.

Owner exclusion: the dashboard's customer counts, signup charts, visitor sessions, countries, and account-query totals exclude the configured verified Google administrator. Future administrator interactions are not recorded in the visitor analytics database. Previously identified owner sessions and their daily records are removed; an unidentified anonymous visit cannot reliably be attributed to the owner. The account itself and all API-spend records are preserved, so global budgets still reflect the true costs.

## MySQL/MariaDB migration

Create the database `seodiscovertool` on the server first. Install PHP PDO MySQL and keep PDO SQLite for migration and the local country lookup. As root on the deployment server, run:

```sh
cd /opt/seodiscovertool
git pull origin main
bash deploy.sh
bash setup_mysql.sh
```

The setup script prompts for the MySQL root password without showing it, imports `database/mysql.sql`, creates a dedicated application account with SELECT/INSERT/UPDATE/DELETE permissions only on this database, and migrates the existing accounts, account quotas, guest quotas and analytics. It verifies the records and activates MySQL using private configuration at `/etc/seodiscovertool/database.json`. Do not commit that file. Retain the original SQLite files as backups; they are not deleted and should not receive new account writes after cutover. The provider budget ledger and offline country lookup remain in their existing private on-disk storage. The SEO research cache now uses MySQL, adopting matching valid legacy JSON files lazily. If setup fails, inspect the error before retrying; do not manually delete records or force a rollback to stale SQLite data.

The schema file can also be imported manually into the empty database; running setup is still necessary to configure credentials and migrate existing data.

### Private SEO cache

`database/mysql.sql` includes the `search_cache` table. If MySQL is already active, rerun `bash deploy.sh && bash setup_mysql.sh` after pulling the update: setup reapplies the idempotent `database/mysql.sql` without migrating accounts again and verifies actual compressed BLOB read/write permissions before enabling caching. The check runs as www-data against the published webroot, with the CLI test passed over stdin by root; the private Git checkout does not need to be readable by Apache. The administrator is recognized from the configured owner email and verified Google subject; do not manually fabricate the Google identity or insert a password.

All cache keys include provider, endpoint, location/language, query and applicable filters/page size. Keyword and most domain data is reusable for seven days, backlinks/referrers/authority summary for three days, completed-month history for thirty days. A matching larger paid result can satisfy a smaller preview after applying current role limits. Only normalized SEO report data is compressed, with no credentials, user identity, tokens or provider cost stored. Valid legacy matching cache files are copied without changing their collection date or calling the provider. Expired entries are never reused as current results. Maintenance runs on cache writes (at most hourly), retains at most ninety days and targets 512 MiB of compressed payloads; database indexes and storage overhead are additional. The application returns the collection date for reused results. Maps and email/social contact extraction are excluded from persistence pending upstream usage review. No prefetch or cache-warming provider requests run automatically.

Inspect cache storage and avoided provider requests:
```sql
SELECT cache_type, COUNT(*) AS reports,
       ROUND(SUM(stored_bytes)/1048576,2) AS compressed_mib,
       SUM(hits) AS reused
FROM search_cache GROUP BY cache_type;
```

### Tool popularity and provider requests

The private owner dashboard includes per-tool daily analytics, broken down by guests/no plan, Free and Pro, with today, last 7 days, last 30 days and all-time periods. A tool request means a returned tool result or a real attempted provider request, not navigation, demo results, rejected input or quota denials. The owner is excluded (the global spend ledger still includes all actual billed requests). A domain report may make multiple provider requests; provider calls are counted when dispatched, even on provider failures. Fully cached reports and reused provider sections are separate counters. Website contact lookups are counted separately from Maps searches. Browser-only tools send just the whitelisted tool identifier on successful trusted submissions, subject to bot heuristics and a network rate limit; the text, URLs and outputs stay in the browser. Only daily aggregate counts, not visitor identities or searched terms, are stored in `tool_usage_daily`. Earlier usage cannot be attributed to individual tools, so tracking starts with this update.

### Support mailbox and transactional emails

The contact form and account emails use authenticated, TLS-verified SMTP from the
public support address. The password belongs only in the server's private
`/etc/seodiscovertool/smtp.json` (root:www-data, 0640). Do not put credentials in
the repository, deployment command line, or document root. Configure it
interactively:

```bash
cd /opt/seodiscovertool
sudo python3 setup_mail.py
sudo bash deploy.sh
sudo -u www-data php8.3 test_mail.php YOUR_TEST_EMAIL es
```

The default provider is GoDaddy Professional Email using SMTP over TLS, port
465. For a Microsoft 365 mailbox with authenticated SMTP permitted, configure
`setup_mail.py --provider m365` instead. SMTP acceptance is not a guarantee of
inbox delivery; check the recipient mailbox and spam folder. The form delivers
only to the support mailbox. Email registrations receive a verification link
and, on first verification, a welcome message. New Google accounts receive a
welcome message after successful registration. Emails follow the localized page or
saved language choice; otherwise the browser’s Accept-Language preferences
choose a supported language, with English as fallback. Messages are best-effort;
verification can be requested again. The test sends a welcome email without
creating a user or using SEO credits.

New account creation also queues a Spanish notification to the private
administrator address in `/etc/seodiscovertool/admin.email`, for Google and
email signups only. Manual accounts are marked pending until verified. It
includes account name, email, signup method, verification and
access status, language, timestamp and optional approximate country code
(only with analytics consent). Logins, resends, first email verification and
the owner's signup do not generate duplicate notices. The notification is
best effort with separate abuse limits (50/hour, 150/day); it never blocks
registration or takes away verification/welcome mail quota. FPM finishes the
web response first. To test only the administrator notice with fictitious
account data, run:

```bash
php8.3 test_mail.php YOUR_ADMIN_EMAIL es registration
```

### Paddle Billing — sandbox first

The public plan price is USD 17.99 per month, inclusive of applicable tax. The
sandbox integration does not enable real Pro access or collect real money. It
is available only to the verified test email chosen during setup. All real
card entry takes place in the Paddle.js iframe.

1. In Paddle, switch to **Sandbox**. Create an active product **SEO Discover
   Pro** (SaaS) and a recurring price: USD 17.99, every month, tax inclusive
   (internal), no free trial, no country-specific price overrides. Disable
   automatic currency localization for this fixed-USD plan, if configured.
2. Set the default payment link to https://seodiscovertool.com/checkout/.
3. In Developer Tools > Authentication create a sandbox API key (read prices,
   transactions, subscriptions and adjustments, write transactions and create
   customer portal sessions) and a sandbox client-side token.
4. Create a notification destination for
   https://seodiscovertool.com/paddle-webhook.php. Select transaction.completed,
   transaction.canceled, subscription.created, subscription.updated,
   subscription.canceled, subscription.past_due, subscription.paused,
   subscription.resumed, adjustment.created, adjustment.updated.
   Copy the notification destination's endpoint secret.
5. Run on the server:
   ```sh
   cd /opt/seodiscovertool
   git pull origin main
   bash deploy.sh
   bash setup_mysql.sh
   python3 setup_paddle.py
   ```
   The interactive setup stores credentials under /etc/seodiscovertool, not in
   Git or the public webroot. Enter only sandbox credentials. Sign in using
   the chosen verified account and open /checkout/. Use Paddle's documented
   test cards, never a real card in sandbox.
6. Verify successful and declined test payments, confirmation, duplicate
   webhook deliveries, cancellation and refund events. The customer portal
   should open from the checkout screen after confirmed payment. An uncertain
   transaction creation intentionally blocks another attempt until reviewed.
   Do not reset such a reservation until Paddle confirms the external
   transaction was not created or has been canceled.

Live payment is not enabled by this setup; Paddle seller and domain
verification, production price and credentials, legal purchase/refund
conditions, and end-to-end tests must be completed before a live activation.
Never copy sandbox identifiers or notification secrets into a live setup.

### Paddle Billing — production

After confirming seller identity, domain and payout configuration in Live,
create the same SaaS product and price **in Live**, with USD 17.99 monthly,
tax inclusive, no trials or localized price overrides, and quantity 1–1.
Keep the public recurring price and purchase/refund conditions consistent.
Set the Live default payment link to https://seodiscovertool.com/checkout/.
Create a separate Live client-side token and API key with the permissions
listed for Sandbox above plus read access to checkout settings. Create a
Live webhook destination at
https://seodiscovertool.com/paddle-webhook.php?environment=live
with the same platform events as Sandbox.

On the server, as root:

```sh
cd /opt/seodiscovertool
git pull origin main && bash deploy.sh
php8.3 verify_paddle.php
python3 setup_paddle.py --live
```

The verification command checks existing sandbox transactions without
charging or creating another transaction. Live setup requires a confirmed
sandbox payment, validates the Live price and default checkout URL, and
tests the signed webhook before enabling production. Enter only the Live
credentials into its private prompts. Sandbox and Live orders and secrets
stay separate. Access requires verified billing data; sandbox never grants
Live Pro. Use the Paddle customer portal to manage or cancel subscriptions.

To stop new purchases temporarily without disrupting existing subscription
management or webhook processing, run
`touch /etc/seodiscovertool/paddle-purchases.paused`.
To resume purchases, remove that pause file. Monitor Paddle notification
delivery and payment state; do not remove the Live marker to pause purchases.

# SEO Discover Tool — v0.1

Multilingual English, Spanish, German, French, Italian and Portuguese website and private SEO research beta. PHP 8.3 backend and dependency-free HTML/CSS/JS. Python 3 generates 90 indexable HTML pages, canonical/hreflang tags, robots.txt and sitemap.xml.

## Features
- Keyword Explorer (DataForSEO Keyword Ideas, source filters, up to 100 results).
- Keyword Volume Checker: 12-month trend, peak month, available-month average and history CSV.
- Keyword Difficulty Checker: KD distribution, local filters and prioritized low-KD keywords. Both use Keyword Overview, up to 10 exact terms.
- Domain Overview: global authority, backlinks and referring domains, plus country/language organic and paid visibility, rankings and competitors. Five-link previews for backlinks and referring domains, with direct links to the detailed report. Six bounded requests, estimated $0.114, $0.30 conservative reserve; individual sections can be unavailable.
- Local SEO Lead Finder: up to 50 Maps listings, public business phone, website, ratings, batch rank and organic traffic estimates. Up to three calls, estimated $0.046, $0.15 budget reserve. Score is a heuristic; external social profiles are not analyzed as business domains. No CRM, mass messaging, or contact-list export. Uses the same DataForSEO credentials.
- CPC, intent, ads competition, historical monthly mini charts, sort and CSV export.
- Backlink & Referring Domains Checker: worldwide links and authority, 50 rows per page, separate link and referring-domain reports with CSV download for the displayed page. Initial estimate $0.05; subsequent pages $0.026. Explicit confirmation, shared beta budget and optional cache.
- Five free browser tools: SERP preview, meta tags, keyword density, robots.txt and XML sitemap.
- No credit card / signup for browser tools. Live data is **private beta only**. No public free API allowance, subscriptions or user accounts yet.

## Local visual preview (no paid API)
Run `python3 build.py` and then `python3 -m http.server 8080 --directory public`. Open http://localhost:8080. Static preview does not execute PHP; free browser tools work. The dashboard on the home is explicitly illustrative, not a live dataset.

## Ubuntu deployment
Existing Apache document root: `/var/www/seodiscovertool`; keep the Git checkout outside the document root. Requires Python 3, rsync, OpenSSL, PHP 8.3 FPM with cURL, Apache rewrite and AllowOverride All.

```sh
cd /opt
git clone https://github.com/maumartti/seodiscovertool.git
cd seodiscovertool
sudo bash deploy.sh
```

For updates: `cd /opt/seodiscovertool && git pull --ff-only && sudo bash deploy.sh`.
The installer builds pages, backs up the existing webroot (no deletion) and copies public files. It preserves existing DataForSEO credentials and generates a random beta code once. If you already configured the credential file as root, the installer grants the PHP worker group read access. Do not share the beta code or API credentials.

The API requires the beta code for each request. Keys live at /etc/seodiscovertool/dataforseo.credentials (login:password), beta code at /etc/seodiscovertool/beta.secret; both outside the document root. To rotate the beta code: `openssl rand -hex 24 > /etc/seodiscovertool/beta.secret` as root, then verify mode 640 root:www-data. Rotate previously disclosed DataForSEO password in its dashboard and replace credential file securely.

The app serializes paid reports and reserves at least $0.05 per call, with a default $0.50 daily budget (UTC). You can set a different total daily budget (0–50 USD) in /etc/seodiscovertool/beta.daily-budget, readable by www-data (root:www-data, mode 0640). Successful responses with a confirmed cost release the unused reservation; failed or uncertain responses retain it. Existing daily ledger balances are preserved. It is an application-side conservative limiter, **not an absolute provider billing guarantee**. Also configure provider-side spend limits when available and disable auto recharge. For caching, confirm licensing, then set /etc/seodiscovertool/cache.enabled to yes; off by default. Cache TTL is 24h, stored outside public root. Remove expired cache files periodically if enabled. Domain sections can be cached separately by country/language or globally for links. Local lead contact details are not retained. No database needed yet.

API documentation: https://docs.dataforseo.com/v3/dataforseo_labs/google/keyword_ideas/live/ and https://docs.dataforseo.com/v3/dataforseo_labs/google/keyword_overview/live/.
Organic KD is separate from Ads competition. Null metrics are never converted to zero.
Before public release, add account authentication, per-user quotas, bot protection, billing, monitoring, legal/privacy review and verified margins. No public paid requests can be made without the high-entropy beta code.

## Validation
Browser smoke tests can run against a static HTTP server. PHP end-to-end testing requires PHP 8.3 + cURL and the user's live DataForSEO account. Deployment runs PHP syntax checks and backend fixture tests before copying files. Do not make paid test calls without a configured beta code.

## Countries and search languages

The deployment script downloads the official DataForSEO Labs country/language catalogue (locations_and_languages), retaining only country entries and Google-supported languages. The endpoint documents a zero-cost response, unlike keyword research calls. The catalogue is refreshed every seven days, including Uruguay (2858, Spanish), and an existing valid catalogue is retained if a refresh fails. If the first refresh fails, deployment stops before copying files. The local static preview uses a small sample catalogue. Production validation checks the same generated catalogue. To force refresh as root:
```sh
cd /opt/seodiscovertool
python3 sync_locations.py --force
bash deploy.sh
```
Hover over the result-table column headings for descriptions of SEO metrics; the info button also works by keyboard or touch without changing sorting.

For a country/language combination unavailable in DataForSEO Labs, Keyword Explorer and Keyword Volume Checker can use the Google Ads live API. The deployment also synchronizes the free Google Ads locations and languages catalogues, so only supported options are offered. The preferred local language is selected when a country changes. A cross-language Ads request requires a confirmation (published estimate $0.09 per task, reserve $0.10); KD and intent are unavailable and organic difficulty filtering is disabled. The difficulty, domain and local lead tools do not send a paid request for an unsupported Labs combination. Google Ads suggestions are filtered by minimum volume and sliced to the user's requested row limit on the server. Source is identified in results; actual provider cost is displayed. Live Ads pricing: https://dataforseo.com/pricing/keywords-data/google-ads.

#!/usr/bin/env bash
set -euo pipefail
# Public web assets must remain readable even after private credential setup.
umask 022
cd "$(dirname "$0")"
if [ "$(id -u)" -ne 0 ]; then echo "Run as root (sudo bash deploy.sh)"; exit 1; fi
for cmd in python3 rsync openssl; do command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }; done
PHP_BIN=$(command -v php8.3 || command -v php || true)
if [ -n "$PHP_BIN" ]; then
  for f in src/api.php src/database.php src/search-cache.php src/tool-usage.php src/budget.php src/domain-report.php src/local-leads.php src/local-contacts.php src/auth.php src/analytics.php src/privacy.php src/privacy-preferences.php src/account.php src/mailer.php src/contact.php src/paddle-core.php src/paddle.php src/paddle-webhook.php verify_paddle.php tests/test_paddle.php test_mail.php tests/test_mailer.php capture_heiwork_demo.php migrate_mysql.php; do "$PHP_BIN" -l "$f"; done
  "$PHP_BIN" tests/test_reports.php
  "$PHP_BIN" tests/test_budget.php
  "$PHP_BIN" -r 'if(!extension_loaded("pdo_sqlite")||!extension_loaded("curl")){fwrite(STDERR,"Install PHP SQLite and cURL extensions first.\n");exit(1);}'
  "$PHP_BIN" tests/test_database.php
  "$PHP_BIN" tests/test_search_cache.php
  "$PHP_BIN" tests/test_tool_usage.php
  "$PHP_BIN" tests/test_auth.php
  "$PHP_BIN" tests/test_analytics.php
  "$PHP_BIN" tests/test_privacy.php
  "$PHP_BIN" tests/test_mailer.php
  "$PHP_BIN" tests/test_paddle.php
else
  echo "PHP CLI unavailable: cannot verify backend syntax"; exit 1
fi
WEBROOT=/var/www/seodiscovertool
CONFIG=/etc/seodiscovertool
STATE=/var/lib/seodiscovertool
if [ -f "$STATE/mysql.enabled" ] && [ ! -f "$CONFIG/database.json" ]; then echo "MySQL was migrated but database.json is missing. Deployment stopped."; exit 1; fi
if [ -f "$CONFIG/database.json" ]; then
  "$PHP_BIN" -r 'if(!extension_loaded("pdo_mysql")){fwrite(STDERR,"Install the PHP MySQL extension first.\n");exit(1);}'
  (cd / && runuser -u www-data -- "$PHP_BIN" -r 'try{require $argv[1]."/database.php";$config=databaseConfig();if(!$config||!databaseMysql($config)->query("SELECT 1 FROM users LIMIT 1"))exit(1);}catch(Throwable $e){fwrite(STDERR,"MySQL database unavailable; deployment stopped.\n");exit(1);}' "$WEBROOT")
fi
if [ ! -s "$CONFIG/dataforseo.credentials" ]; then echo "Missing API credentials at $CONFIG/dataforseo.credentials"; exit 1; fi
install -d -m 0750 -o root -g www-data "$CONFIG"
for config in admin.email google.client-id google.client-secret; do
  if [ ! -s "$CONFIG/$config" ]; then echo "Missing $CONFIG/$config. Configure Google sign-in before switching off beta-key access."; exit 1; fi
done
chown root:www-data "$CONFIG/dataforseo.credentials"
chmod 0640 "$CONFIG/dataforseo.credentials"
# Install an independent secret for pseudonymous guest quota identifiers, never commit it.
if [ ! -s "$CONFIG/guest.hash-key" ]; then
  (umask 077; openssl rand -hex 32 > "$CONFIG/guest.hash-key")
fi
chown root:www-data "$CONFIG/guest.hash-key"
chmod 0640 "$CONFIG/guest.hash-key"
# Refresh the no-cost location catalogue at most once every seven days.
# If first sync fails, stop before copying public files.
python3 sync_locations.py --credentials "$CONFIG/dataforseo.credentials" --output "$CONFIG/locations.json"
chown root:www-data "$CONFIG/locations.json"
chmod 0640 "$CONFIG/locations.json"
FLAGS_CACHE=/var/cache/seodiscovertool/flag-icons-7.3.2
install -d -m 0755 -o root -g root "$FLAGS_CACHE"
python3 sync_flags.py --output "$FLAGS_CACHE"
# Filter crawler-only Google IP ranges locally, without contacting Google for each visitor.
CRAWLER_CACHE="$CONFIG/crawler-ranges.json"
python3 sync_crawlers.py --output "$CRAWLER_CACHE" || echo "Crawler filter will use cached ranges and browser/agent checks."
if [ -f "$CRAWLER_CACHE" ]; then chown root:www-data "$CRAWLER_CACHE"; chmod 0640 "$CRAWLER_CACHE"; fi
# Country lookup is offline. Failure to download never blocks the website.
GEO_DB=/var/cache/seodiscovertool/ip-country.sqlite
python3 sync_geoip.py --output "$GEO_DB" || echo "Country lookup unavailable; visits will show unknown country."
if [ -f "$GEO_DB" ]; then chown root:www-data "$GEO_DB"; chmod 0640 "$GEO_DB"; fi
SEO_FLAGS_DIR="$FLAGS_CACHE" SEO_LOCATIONS_FILE="$CONFIG/locations.json" SEO_HEIWORK_DEMO_FILE="$STATE/heiwork-demo.json" python3 build.py
SEO_FLAGS_DIR="$FLAGS_CACHE" SEO_LOCATIONS_FILE="$CONFIG/locations.json" SEO_HEIWORK_DEMO_FILE="$STATE/heiwork-demo.json" python3 tests/test_legal.py
SEO_FLAGS_DIR="$FLAGS_CACHE" SEO_LOCATIONS_FILE="$CONFIG/locations.json" SEO_HEIWORK_DEMO_FILE="$STATE/heiwork-demo.json" python3 tests/test_cookie_banner.py
python3 tests/test_checkout.py
python3 tests/test_setup_paddle.py
install -d -m 0750 -o www-data -g www-data "$STATE"
install -d -m 0700 -o www-data -g www-data "$STATE/sessions"
touch "$STATE/database-migration.lock"
chown www-data:www-data "$STATE/database-migration.lock"
chmod 0660 "$STATE/database-migration.lock"
for config in admin.email google.client-id google.client-secret; do
  if [ -f "$CONFIG/$config" ]; then chown root:www-data "$CONFIG/$config"; chmod 0640 "$CONFIG/$config"; fi
done
install -d -m 0755 "$WEBROOT"
# Preserve existing files. Back up webroot before overlaying generated pages.
install -d -m 0700 /var/backups/seodiscovertool
(umask 077; tar --exclude='./.git' -czf "/var/backups/seodiscovertool/site-$(date +%Y%m%d-%H%M%S).tar.gz" -C "$WEBROOT" .)
rsync -rtp --chown=root:www-data --chmod=D755,F644 public/ "$WEBROOT/"
# Credentials and account database remain outside the document root.
if command -v apache2ctl >/dev/null; then apache2ctl configtest; systemctl reload apache2; fi
echo "Deployed: https://seodiscovertool.com/"
if [ ! -s "$CONFIG/admin.email" ] || [ ! -s "$CONFIG/google.client-id" ] || [ ! -s "$CONFIG/google.client-secret" ]; then
  echo "Google sign-in requires admin.email, google.client-id and google.client-secret in $CONFIG."
fi

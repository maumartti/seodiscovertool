#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [ "$(id -u)" -ne 0 ]; then echo "Run as root (sudo bash deploy.sh)"; exit 1; fi
for cmd in python3 rsync openssl; do command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }; done
PHP_BIN=$(command -v php8.3 || command -v php || true)
if [ -n "$PHP_BIN" ]; then
  for f in src/api.php src/budget.php src/domain-report.php src/local-leads.php; do "$PHP_BIN" -l "$f"; done
  "$PHP_BIN" tests/test_reports.php
  "$PHP_BIN" tests/test_budget.php
else
  echo "PHP CLI unavailable: cannot verify backend syntax"; exit 1
fi
WEBROOT=/var/www/seodiscovertool
CONFIG=/etc/seodiscovertool
STATE=/var/lib/seodiscovertool
if [ ! -s "$CONFIG/dataforseo.credentials" ]; then echo "Missing API credentials at $CONFIG/dataforseo.credentials"; exit 1; fi
install -d -m 0750 -o root -g www-data "$CONFIG"
chown root:www-data "$CONFIG/dataforseo.credentials"
chmod 0640 "$CONFIG/dataforseo.credentials"
# Refresh the no-cost location catalogue at most once every seven days.
# If first sync fails, stop before copying public files.
python3 sync_locations.py --credentials "$CONFIG/dataforseo.credentials" --output "$CONFIG/locations.json"
chown root:www-data "$CONFIG/locations.json"
chmod 0640 "$CONFIG/locations.json"
SEO_LOCATIONS_FILE="$CONFIG/locations.json" python3 build.py
if [ ! -s "$CONFIG/beta.secret" ]; then
  umask 027
  openssl rand -hex 24 > "$CONFIG/beta.secret"
fi
chown root:www-data "$CONFIG/beta.secret"
chmod 0640 "$CONFIG/beta.secret"
install -d -m 0750 -o www-data -g www-data "$STATE"
install -d -m 0755 "$WEBROOT"
# Preserve existing files. Back up webroot before overlaying generated pages.
install -d -m 0700 /var/backups/seodiscovertool
tar --exclude='./.git' -czf "/var/backups/seodiscovertool/site-$(date +%Y%m%d-%H%M%S).tar.gz" -C "$WEBROOT" .
rsync -r --chown=root:www-data --chmod=D755,F644 public/ "$WEBROOT/"
# Do not make API credentials public; only the random beta code is used in the browser.
if command -v apache2ctl >/dev/null; then apache2ctl configtest; systemctl reload apache2; fi
echo "Deployed: https://seodiscovertool.com/"
echo "Private beta access code (keep private):"
cat "$CONFIG/beta.secret"

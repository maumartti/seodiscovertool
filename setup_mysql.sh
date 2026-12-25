#!/usr/bin/env bash
# Install the supplied SQL schema and migrate existing data without exposing DB passwords.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
[[ $(id -u) -eq 0 ]] || { echo "Ejecuta como root: sudo bash setup_mysql.sh"; exit 1; }
CONFIG=/etc/seodiscovertool
STATE=/var/lib/seodiscovertool
WEBROOT=/var/www/seodiscovertool
PHP_BIN=$(command -v php8.3 || command -v php || true)
MYSQL_BIN=$(command -v mariadb || command -v mysql || true)
[[ -n "$PHP_BIN" && -n "$MYSQL_BIN" ]] || { echo "Falta PHP CLI o el cliente MySQL/MariaDB."; exit 1; }
"$PHP_BIN" -r 'if(!extension_loaded("pdo_mysql")||!extension_loaded("pdo_sqlite")||!function_exists("gzencode")){fwrite(STDERR,"Instala las extensiones PDO MySQL, SQLite y zlib para PHP.\n");exit(1);}'
for f in database.php search-cache.php tool-usage.php auth.php analytics.php account.php api.php; do
  cmp -s "src/$f" "$WEBROOT/$f" || { echo "Primero ejecuta bash deploy.sh para publicar esta versión, luego vuelve a ejecutar setup_mysql.sh."; exit 1; }
done
install -d -m 0750 -o root -g www-data "$CONFIG"
install -d -m 0750 -o www-data -g www-data "$STATE"
touch "$STATE/database-migration.lock"
chown www-data:www-data "$STATE/database-migration.lock"
chmod 0660 "$STATE/database-migration.lock"
# Serialize separate setup invocations, without blocking ordinary site traffic during schema import.
exec 8>"$CONFIG/mysql-setup.lock"
flock -n 8 || { echo "Ya se está ejecutando la configuración MySQL."; exit 1; }
# Root opens the test file before switching to the web user. Includes are loaded
# from the published webroot, not the intentionally private Git checkout.
verify_mysql() {
  (cd / && runuser -u www-data -- env SDT_CHECK_WEBROOT="$WEBROOT" "$PHP_BIN") < "$PWD/tests/check_mysql.php"
}
enable_cache() {
  local cache_config
  cache_config=$(mktemp "$CONFIG/.cache-enabled.XXXXXX")
  printf 'yes\n' > "$cache_config"
  chown root:www-data "$cache_config"
  chmod 0640 "$cache_config"
  mv -f "$cache_config" "$CONFIG/cache.enabled"
}
if [[ -e "$CONFIG/database.json" ]]; then
  echo "MySQL ya está activo. Actualizando las tablas sin modificar cuentas ni registros."
  "$MYSQL_BIN" --protocol=TCP --host=127.0.0.1 --port=3306 --user=root --password seodiscovertool < database/mysql.sql
  verify_mysql
  enable_cache
  echo "Listo: caché SEO y estadísticas de herramientas MySQL activados, sin borrar datos ni volver a migrar cuentas."
  exit 0
fi
PENDING="$CONFIG/database.pending.json"
if [[ ! -e "$PENDING" ]]; then
  python3 - "$PENDING" <<'PY'
import json, secrets, sys
from pathlib import Path
p=Path(sys.argv[1])
config=dict(driver='mysql',host='127.0.0.1',port=3306,database='seodiscovertool',
            username='sdt_app_'+secrets.token_hex(4),password=secrets.token_hex(32))
with p.open('x') as f: json.dump(config,f)
PY
fi
chown root:www-data "$PENDING"
chmod 0640 "$PENDING"
INIT_SQL=$(mktemp "$CONFIG/.mysql-setup.XXXXXX")
trap 'rm -f "$INIT_SQL"' EXIT
cat database/mysql.sql > "$INIT_SQL"
# Generated restricted credentials are never placed in a command-line argument or committed.
python3 - "$PENDING" >> "$INIT_SQL" <<'PY'
import json,re,sys
with open(sys.argv[1]) as f: c=json.load(f)
assert c['driver']=='mysql' and c['host']=='127.0.0.1' and c['port']==3306 and c['database']=='seodiscovertool'
assert re.fullmatch(r'sdt_app_[0-9a-f]{8}',c['username'])
assert re.fullmatch(r'[0-9a-f]{64}',c['password'])
user=c['username']; pwd=c['password']
print(f"CREATE USER IF NOT EXISTS '{user}'@'127.0.0.1' IDENTIFIED BY '{pwd}';")
print(f"GRANT SELECT, INSERT, UPDATE, DELETE ON `seodiscovertool`.* TO '{user}'@'127.0.0.1';")
PY
echo "Introduce la contraseña root de MySQL (no se muestra). El usuario web tendrá permisos solo sobre seodiscovertool."
"$MYSQL_BIN" --protocol=TCP --host=127.0.0.1 --port=3306 --user=root --password seodiscovertool < "$INIT_SQL"
rm -f "$INIT_SQL"
echo "Migrando registros existentes. Durante unos segundos se bloquean nuevas escrituras solo de SEO Discover Tool."
"$PHP_BIN" migrate_mysql.php
# The published configuration must be readable by PHP-FPM's www-data user.
chown root:www-data "$CONFIG/database.json"
chmod 0640 "$CONFIG/database.json"
chmod 0644 "$STATE/mysql.enabled"
# Verify the app can connect with its own limited account, rather than root.
verify_mysql
enable_cache
echo "Listo: SEO Discover Tool usa MySQL/MariaDB en 127.0.0.1:3306, base seodiscovertool."

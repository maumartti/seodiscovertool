import gzip
import sqlite3
import sys
import tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sync_geoip import import_csv
with tempfile.TemporaryDirectory() as folder:
    base = Path(folder)
    archive = base / 'country.csv.gz'
    with gzip.open(archive,'wt') as f:
        f.write('8.8.8.0,8.8.8.255,US\n9.9.9.0,9.9.9.255,DE\n2001:4860::,2001:4860:ffff:ffff:ffff:ffff:ffff:ffff,US\n')
    dbpath = base / 'geo.sqlite'
    assert import_csv(archive,dbpath) == 3
    with sqlite3.connect(dbpath) as db:
        assert db.execute('SELECT country FROM ranges WHERE family=4 AND lo<=? AND hi>=? ORDER BY lo DESC LIMIT 1',('08080808','08080808')).fetchone() == ('US',)
        assert db.execute('SELECT country FROM ranges WHERE family=6').fetchone() == ('US',)
        assert db.execute('SELECT country FROM ranges WHERE family=4 AND lo<=? AND hi>=?',('08080900','08080900')).fetchone() is None
print('PASS: offline GeoIP IPv4 and IPv6 import')

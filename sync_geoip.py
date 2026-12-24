#!/usr/bin/env python3
"""Build a local country-only SQLite lookup from DB-IP Country Lite (CC BY 4.0)."""
import argparse
import csv
import datetime
import gzip
import ipaddress
import os
from pathlib import Path
import re
import sqlite3
import tempfile
import time
import urllib.request

BASE = 'https://download.db-ip.com/free/dbip-country-lite-'

def import_csv(source, destination):
    db = sqlite3.connect(destination)
    try:
        db.execute('PRAGMA journal_mode=OFF')
        db.execute('PRAGMA synchronous=OFF')
        db.execute('CREATE TABLE ranges (family INTEGER NOT NULL, lo TEXT NOT NULL, hi TEXT NOT NULL, country TEXT NOT NULL, PRIMARY KEY(family, lo)) WITHOUT ROWID')
        count = 0
        batch = []
        with gzip.open(source, 'rt', encoding='utf-8', newline='') as stream:
            for row in csv.reader(stream):
                if len(row) != 3:
                    raise ValueError('Unexpected DB-IP CSV format')
                lo, hi = ipaddress.ip_address(row[0]), ipaddress.ip_address(row[1])
                code = row[2].upper()
                if lo.version != hi.version or lo > hi or not re.fullmatch('[A-Z]{2}', code):
                    raise ValueError('Invalid country range')
                batch.append((lo.version, lo.packed.hex(), hi.packed.hex(), code))
                count += 1
                if len(batch) >= 5000:
                    db.executemany('INSERT INTO ranges VALUES (?,?,?,?)', batch)
                    batch.clear()
            if batch:
                db.executemany('INSERT INTO ranges VALUES (?,?,?,?)', batch)
        db.commit()
        return count
    finally:
        db.close()

def sync(output):
    # A previously working database stays in place if the download is unavailable.
    if output.is_file() and time.time() - output.stat().st_mtime < 27 * 86400:
        print('Using cached DB-IP Country Lite')
        return
    today = datetime.date.today()
    months = [today.strftime('%Y-%m'), (today.replace(day=1)-datetime.timedelta(days=1)).strftime('%Y-%m')]
    output.parent.mkdir(parents=True, exist_ok=True)
    errors = []
    for month in months:
        try:
            with tempfile.TemporaryDirectory(dir=output.parent) as folder:
                archive = Path(folder) / 'country.csv.gz'
                dbfile = Path(folder) / 'geo.sqlite'
                req = urllib.request.Request(BASE + month + '.csv.gz', headers={'User-Agent':'SEO Discover Tool country database sync'})
                with urllib.request.urlopen(req, timeout=35) as response, archive.open('wb') as file:
                    size = 0
                    while True:
                        chunk = response.read(1024*1024)
                        if not chunk: break
                        size += len(chunk)
                        if size > 120*1024*1024: raise ValueError('Country download exceeds size limit')
                        file.write(chunk)
                count = import_csv(archive, dbfile)
                if count < 10000: raise ValueError('Incomplete country database')
                os.chmod(dbfile, 0o640)
                os.replace(dbfile, output)
                print(f'Updated DB-IP Country Lite {month}: {count:,} ranges')
                return
        except (OSError, ValueError, sqlite3.Error) as error:
            errors.append(str(error))
    print('Country database refresh unavailable; '+('retaining previous database.' if output.is_file() else 'countries will be unknown until a successful sync.'))
    if not output.is_file():
        raise SystemExit(1)

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    sync(args.output)

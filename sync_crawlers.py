#!/usr/bin/env python3
"""Refresh official Google crawler-only IP ranges; no visitor data leaves the server."""
import argparse
import ipaddress
import json
import os
from pathlib import Path
import tempfile
import time
import urllib.request

BASE = 'https://developers.google.com/static/crawling/ipranges/'
FILES = ('common-crawlers.json', 'special-crawlers.json')

def parse_ranges(data):
    ranges = []
    for prefix in data['prefixes']:
        value = prefix.get('ipv4Prefix') or prefix.get('ipv6Prefix')
        network = ipaddress.ip_network(value, strict=True)
        if network.prefixlen == 0:
            raise ValueError('Invalid catch-all crawler network')
        ranges.append(str(network))
    if not ranges:
        raise ValueError('Empty crawler list')
    return ranges

def sync(output):
    if output.is_file() and time.time() - output.stat().st_mtime < 86400:
        print('Using cached official Google crawler IP ranges')
        return
    ranges = set()
    for filename in FILES:
        request = urllib.request.Request(BASE + filename, headers={'User-Agent':'SEO Discover Tool crawler list sync'})
        with urllib.request.urlopen(request, timeout=12) as response:
            data = response.read(2_000_001)
            if len(data) > 2_000_000:
                raise ValueError('Crawler list exceeds size limit')
            ranges.update(parse_ranges(json.loads(data)))
    output.parent.mkdir(parents=True, exist_ok=True)
    # Replace the cache only after both lists checked successfully.
    with tempfile.NamedTemporaryFile(mode='w', dir=output.parent, delete=False) as f:
        temporary = Path(f.name)
        json.dump(sorted(ranges), f)
    try:
        os.replace(temporary, output)
    finally:
        temporary.unlink(missing_ok=True)
    print(f'Cached {len(ranges)} Google crawler-only IP ranges')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    try:
        sync(args.output)
    except Exception:
        print('Google crawler list refresh unavailable; existing cache preserved.')
        raise SystemExit(1)

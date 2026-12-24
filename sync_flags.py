#!/usr/bin/env python3
"""Cache the pinned flag-icons SVG collection (MIT) without a runtime CDN dependency."""
import argparse
import io
import re
import tarfile
import urllib.request
from pathlib import Path

VERSION = '7.3.2'
COMMIT = 'fe15c16e7463d0c66d6c5730e9d0e832438d98e1'
ARCHIVE = f'https://codeload.github.com/lipis/flag-icons/tar.gz/{COMMIT}'
MAX_BYTES = 25 * 1024 * 1024

def extract_flags(data):
    flags = {}
    license_text = None
    with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as archive:
        for entry in archive:
            if not entry.isfile() or entry.size > 1024 * 1024:
                continue
            name = entry.name
            match = re.fullmatch(r'[^/]+/flags/4x3/([a-z]{2}\.svg)', name)
            if match:
                svg = archive.extractfile(entry).read()
                if svg.lstrip().startswith(b'<svg'):
                    flags[match.group(1)] = svg
            elif re.fullmatch(r'[^/]+/LICENSE', name):
                license_text = archive.extractfile(entry).read()
    if len(flags) < 240 or not license_text or 'uy.svg' not in flags:
        raise ValueError('Flag catalogue incomplete')
    return flags, license_text

def sync(output):
    output = Path(output)
    if len(list(output.glob('??.svg'))) >= 240 and (output/'LICENSE').is_file():
        print(f'Using cached flag-icons {VERSION}')
        return
    request = urllib.request.Request(ARCHIVE, headers={'User-Agent':'SEO-Discover-Tool/1.0'})
    with urllib.request.urlopen(request, timeout=15) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError('Flag catalogue too large')
    flags, license_text = extract_flags(data)
    output.mkdir(parents=True, exist_ok=True)
    for name, svg in flags.items():
        (output/name).write_bytes(svg)
    (output/'LICENSE').write_bytes(license_text)
    print(f'Cached flag-icons {VERSION}: {len(flags)} SVG flags')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    try:
        sync(args.output)
    except Exception as error:
        print(f'Flag catalogue download unavailable: {error}. Using bundled SVG flags and emoji fallback.')

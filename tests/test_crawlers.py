import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sync_crawlers import parse_ranges
assert parse_ranges({'prefixes':[{'ipv4Prefix':'192.178.4.192/27'},{'ipv6Prefix':'2001:4860:4801:10::/64'}]}) == ['192.178.4.192/27','2001:4860:4801:10::/64']
for bad in ({'prefixes':[]},{'prefixes':[{'ipv4Prefix':'0.0.0.0/0'}]},{'prefixes':[{'ipv4Prefix':'192.178.4.196/27'}]}):
    try: parse_ranges(bad)
    except ValueError: pass
    else: raise AssertionError('invalid list accepted')
print('PASS: validated crawler-only IPv4 and IPv6 lists')

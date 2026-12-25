#!/usr/bin/env python3
"""Install sandbox credentials outside the document root, without logging secrets."""
import getpass, grp, json, os, re, subprocess, tempfile, urllib.request
from pathlib import Path

CONFIG=Path('/etc/seodiscovertool')
WEBROOT=Path('/var/www/seodiscovertool')
def prompt(label, pattern, secret=False):
    value=(getpass.getpass(label+': ') if secret else input(label+': ')).strip()
    if not re.fullmatch(pattern,value):
        raise SystemExit(f'Invalid {label}. Nothing was saved.')
    return value

def main():
    if os.geteuid()!=0: raise SystemExit('Run as root: sudo python3 setup_paddle.py')
    if not (WEBROOT/'paddle.php').exists(): raise SystemExit('Run deploy.sh first.')
    if (CONFIG/'paddle-live.enabled').exists(): raise SystemExit('Live billing already exists. Sandbox cannot overwrite production.')
    print('SANDBOX ONLY: no real charges, and test payments do not enable live Pro.')
    c={'environment':'sandbox'}
    c['price_id']=prompt('Sandbox price ID',r'pri_[a-z0-9]{26}')
    c['client_token']=prompt('Sandbox client-side token',r'test_[A-Za-z0-9_\-]+',True)
    c['api_key']=prompt('Sandbox API key',r'pdl_sdbx_apikey_[A-Za-z0-9_\-]+',True)
    c['webhook_secret']=prompt('Sandbox webhook endpoint secret',r'[^\s]{16,}',True)
    c['tester_email']=prompt('Verified SEO Discover Tool test account email',r'[^\s@]+@[^\s@]+\.[^\s@]+').lower()
    req=urllib.request.Request('https://sandbox-api.paddle.com/prices/'+c['price_id'],headers={'Authorization':'Bearer '+c['api_key'],'Paddle-Version':'1'})
    try:
        with urllib.request.urlopen(req,timeout=15) as r: p=json.load(r)['data']
    except Exception:
        raise SystemExit('Could not verify the Paddle price. Check the sandbox API key and its read permission.')
    if not (p.get('id')==c['price_id'] and p.get('status')=='active' and p.get('unit_price')=={'amount':'1799','currency_code':'USD'} and p.get('billing_cycle')=={'interval':'month','frequency':1} and p.get('tax_mode')=='internal' and not p.get('trial_period') and not p.get('unit_price_overrides')):
        raise SystemExit('Price must be active, recurring monthly, 17.99 USD, tax inclusive, with no trial or country overrides.')
    php=next((p for p in ['/usr/bin/php8.3','/usr/bin/php'] if Path(p).exists()),None)
    if php is None: raise SystemExit('PHP CLI is missing.')
    check="require '/var/www/seodiscovertool/auth.php'; $d=accountDb(); if(!databaseIsMysql($d))exit(1); foreach(['paddle_orders','paddle_receipts','paddle_revocations'] as $t)$d->query('SELECT 1 FROM '.$t.' LIMIT 1')->closeCursor();"
    if subprocess.run(['runuser','-u','www-data','--',php,'-r',check],cwd='/').returncode: raise SystemExit('Run setup_mysql.sh to install the billing tables.')
    CONFIG.mkdir(mode=0o750,exist_ok=True)
    fd,path=tempfile.mkstemp(prefix='.paddle-',dir=CONFIG)
    try:
        with os.fdopen(fd,'w') as f:
            os.fchmod(f.fileno(),0o640)
            os.fchown(f.fileno(),0,grp.getgrnam('www-data').gr_gid)
            json.dump(c,f)
            f.write('\n')
        os.replace(path,CONFIG/'paddle.json')
    finally:
        if os.path.exists(path):os.unlink(path)
    print('Sandbox configured privately. Sign in as the test account and open /checkout/.')
if __name__=='__main__':main()

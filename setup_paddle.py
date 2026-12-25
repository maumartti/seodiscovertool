#!/usr/bin/env python3
"""Install separate Paddle credentials privately. Live requires a confirmed sandbox payment."""
import argparse, getpass, grp, hashlib, hmac, json, os, re, subprocess, tempfile, time, urllib.request
from pathlib import Path

CONFIG=Path('/etc/seodiscovertool')
WEBROOT=Path('/var/www/seodiscovertool')
DEFAULT_URL='https://seodiscovertool.com/checkout/'
LIVE_WEBHOOK='https://seodiscovertool.com/paddle-webhook.php?environment=live'

def prompt(label, pattern=None, secret=False):
    value=(getpass.getpass(label+': ') if secret else input(label+': ')).strip()
    if pattern and not re.fullmatch(pattern,value):
        raise SystemExit(f'Invalid {label}. Nothing was changed.')
    return value

def api_get(base,key,path):
    req=urllib.request.Request(base+path,headers={'Authorization':'Bearer '+key,'Paddle-Version':'1'})
    try:
        with urllib.request.urlopen(req,timeout=15) as r: return json.load(r)['data']
    except Exception:
        raise SystemExit(f'Could not verify Paddle {path.split("/")[1]}. Check API key and its read permission; no new purchases enabled.')

def private_write(name,value):
    CONFIG.mkdir(mode=0o750,exist_ok=True)
    fd,path=tempfile.mkstemp(prefix='.paddle-',dir=CONFIG)
    try:
        with os.fdopen(fd,'w') as f:
            os.fchmod(f.fileno(),0o640)
            os.fchown(f.fileno(),0,grp.getgrnam('www-data').gr_gid)
            f.write(value)
            f.write('\n')
        os.replace(path,CONFIG/name)
    finally:
        if os.path.exists(path):os.unlink(path)

def php_check(code):
    php=next((p for p in ['/usr/bin/php8.3','/usr/bin/php'] if Path(p).exists()),None)
    if php is None: raise SystemExit('PHP CLI is missing.')
    return subprocess.run(['runuser','-u','www-data','--',php,'-r',code],cwd='/').returncode==0

def price_valid(p,price_id,live):
    valid=(p.get('id')==price_id and p.get('status')=='active'
        and p.get('unit_price')=={'amount':'1799','currency_code':'USD'}
        and p.get('billing_cycle')=={'interval':'month','frequency':1}
        and p.get('tax_mode')=='internal' and not p.get('trial_period')
        and not p.get('unit_price_overrides'))
    return valid and (not live or p.get('quantity')=={'minimum':1,'maximum':1})

def checkout_url_valid(settings):
    url=settings.get('default_url') if isinstance(settings,dict) else None
    return isinstance(url,str) and url.rstrip('/')==DEFAULT_URL.rstrip('/')

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--live',action='store_true',help='Configure and explicitly enable real monthly payments.')
    args=ap.parse_args()
    if os.geteuid()!=0: raise SystemExit('Run as root: sudo python3 setup_paddle.py')
    if not (WEBROOT/'paddle.php').exists(): raise SystemExit('Run deploy.sh first.')
    marker=CONFIG/'paddle-live.enabled'
    if marker.exists():
        raise SystemExit('Live billing is already configured. Do not overwrite existing credentials with this initial-setup script.')
    dbcheck="require '/var/www/seodiscovertool/auth.php'; $d=accountDb(); if(!databaseIsMysql($d))exit(1); foreach(['paddle_orders','paddle_receipts','paddle_revocations'] as $t)$d->query('SELECT 1 FROM '.$t.' LIMIT 1')->closeCursor();"
    if not php_check(dbcheck): raise SystemExit('Run setup_mysql.sh to install the billing tables.')
    live=args.live
    if live:
        confirmed=dbcheck+"""$q=$d->prepare("SELECT COUNT(*) FROM paddle_orders o JOIN paddle_receipts r ON r.order_reference=o.reference AND r.environment='sandbox' WHERE o.environment='sandbox' AND o.status='completed' AND o.subscription_id IS NOT NULL AND o.paid_until>?");$q->execute([time()]);exit((int)$q->fetchColumn()>0?0:1);"""
        if not php_check(confirmed):
            raise SystemExit('A confirmed sandbox payment is required. Run php8.3 verify_paddle.php and check webhook delivery first.')
        print('LIVE: this will enable real USD 17.99 monthly charges for verified users.')
        if prompt('Confirm Paddle seller/domain approval, payout setup and reviewed purchase terms (type APPROVED)')!='APPROVED':
            raise SystemExit('Live billing not enabled.')
    else: print('SANDBOX ONLY: no real charges, and test payments do not enable live Pro.')
    name='Live' if live else 'Sandbox'
    c={'environment':'live' if live else 'sandbox'}
    c['price_id']=prompt(name+' price ID',r'pri_[a-z0-9]{26}')
    c['client_token']=prompt(name+' client-side token',(r'live_' if live else r'test_')+r'[A-Za-z0-9_\-]+',True)
    c['api_key']=prompt(name+' API key',(r'pdl_live_apikey_' if live else r'pdl_sdbx_apikey_')+r'[A-Za-z0-9_\-]+',True)
    c['webhook_secret']=prompt(name+' webhook endpoint secret',r'[^\s]{16,}',True)
    if not live: c['tester_email']=prompt('Verified SEO Discover Tool test account email',r'[^\s@]+@[^\s@]+\.[^\s@]+').lower()
    base='https://api.paddle.com' if live else 'https://sandbox-api.paddle.com'
    p=api_get(base,c['api_key'],'/prices/'+c['price_id'])
    if not price_valid(p,c['price_id'],live):
        raise SystemExit('Price must be active, recurring monthly, 17.99 USD, tax inclusive, with no trial or country overrides, and quantity 1 for Live.')
    if live:
        s=api_get(base,c['api_key'],'/settings/checkout-url')
        if not checkout_url_valid(s):
            raise SystemExit('Live default payment link is missing or different. In Paddle Live > Checkout > Checkout settings, save '+DEFAULT_URL+'. Real payments are NOT enabled.')
        # Stage the live config; the website remains sandbox-only until the final marker.
        private_write('paddle-live.json',json.dumps(c))
        # Check real HTTPS routing and HMAC validation without creating a transaction.
        raw=b'{"event_type":"setup.ping","data":{}}'
        ts=str(int(time.time()))
        sig=hmac.new(c['webhook_secret'].encode(),ts.encode()+b':'+raw,hashlib.sha256).hexdigest()
        req=urllib.request.Request(LIVE_WEBHOOK,data=raw,headers={'Content-Type':'application/json','Paddle-Signature':f'ts={ts};h1={sig}'})
        try:
            with urllib.request.urlopen(req,timeout=15) as r: ok=r.status==200 and r.read()==b'OK'
        except Exception: ok=False
        if not ok: raise SystemExit('Live webhook endpoint smoke test failed; real payments are NOT enabled.')
        if prompt('Type ENABLE LIVE to make real purchases available')!='ENABLE LIVE': raise SystemExit('Live credentials staged; real payments not enabled.')
        private_write('paddle-live.enabled','yes')
        print('LIVE ENABLED. Sandbox records remain separate. Real monthly price: USD 17.99.')
    else:
        private_write('paddle.json',json.dumps(c))
        print('Sandbox configured privately. Sign in as the test account and open /checkout/.')
if __name__=='__main__':main()

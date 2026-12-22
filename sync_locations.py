#!/usr/bin/env python3
"""Refresh the DataForSEO Labs Google country/language catalogue, with no paid keyword query."""
import argparse
import base64
import json
import os
from pathlib import Path
import re
import tempfile
import time
import urllib.request

ENDPOINT = 'https://api.dataforseo.com/v3/dataforseo_labs/locations_and_languages'
ADS_LANGUAGES = 'https://api.dataforseo.com/v3/keywords_data/google_ads/languages'
ADS_LOCATIONS = 'https://api.dataforseo.com/v3/keywords_data/google_ads/locations'

def records(payload):
    if payload.get('status_code') != 20000:
        raise ValueError('Provider catalogue failed')
    for task in payload.get('tasks', []):
        if task.get('status_code') != 20000:
            raise ValueError('Provider catalogue task failed')
        yield from task.get('result') or []

def merge_ads(rows, language_payload, location_payload):
    langs={}
    for lang in records(language_payload):
        code=lang.get('language_code','')
        name=lang.get('language_name','')
        if isinstance(code,str) and re.fullmatch('[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})?',code) and isinstance(name,str) and name:
            langs[code]=name
    countries={loc['location_code'] for loc in records(location_payload) if loc.get('location_type')=='Country' and isinstance(loc.get('location_code'),int)}
    if not {'en','es','de','fr','it','pt'}.issubset(langs) or 2858 not in countries:
        raise ValueError('Google Ads catalogue incomplete')
    return [dict(row,ads_languages=langs if row['code'] in countries else {}) for row in rows]

def validate_extended(rows):
    validate(rows)
    if not any(row.get('code')==2858 and 'en' in row.get('ads_languages',{}) for row in rows):
        raise ValueError('Extended language catalogue missing')
    return rows

LOCAL_LANGUAGE={
 'UY':'es','AR':'es','BO':'es','CL':'es','CO':'es','CR':'es','CU':'es','DO':'es','EC':'es','GT':'es','HN':'es','MX':'es','NI':'es','PA':'es','PE':'es','PR':'es','PY':'es','SV':'es','VE':'es',
 'BR':'pt','AO':'pt','MZ':'pt','US':'en','GB':'en','CA':'en','AU':'en','NZ':'en','IE':'en','ZA':'en','SG':'en','NG':'en','KE':'en',
 'AT':'de','CH':'de','BE':'nl','LU':'fr','MC':'fr','BF':'fr','SN':'fr','CI':'fr','MA':'ar','DZ':'ar','TN':'ar','EG':'ar','SA':'ar','AE':'ar','QA':'ar','KW':'ar','JO':'ar','OM':'ar',
 'JP':'ja','KR':'ko','CN':'zh','TW':'zh','HK':'zh','IN':'hi','PK':'ur','BD':'bn','LK':'si','NP':'ne','PH':'tl','ID':'id','MY':'ms','VN':'vi','TH':'th','IL':'he','UA':'uk',
 'CZ':'cs','GR':'el','SE':'sv','DK':'da','NO':'no','EE':'et','AL':'sq','RS':'sr','HR':'hr','BA':'bs','ME':'sr','SI':'sl','GE':'ka','AM':'hy','KZ':'kk','TR':'tr'
}
def primary_language(iso,languages):
    preferred=LOCAL_LANGUAGE.get(iso,iso.lower())
    return preferred if preferred in languages else next(iter(languages))

def normalize(payload):
    if payload.get('status_code') != 20000:
        raise ValueError('Provider returned status '+str(payload.get('status_code')))
    rows = {}
    for task in payload.get('tasks', []):
        if task.get('status_code') != 20000:
            raise ValueError('Location task failed: '+str(task.get('status_code')))
        for location in task.get('result') or []:
            if location.get('location_type') != 'Country':
                continue
            code = location.get('location_code')
            iso = location.get('country_iso_code', '')
            name = location.get('location_name', '')
            if not isinstance(code,int) or not isinstance(iso,str) or not re.fullmatch('[A-Z]{2}',iso) or not isinstance(name,str) or not name:
                continue
            languages = {}
            for lang in location.get('available_languages') or []:
                if 'google' not in (lang.get('available_sources') or []):
                    continue
                key = lang.get('language_code', '')
                label = lang.get('language_name', '')
                if isinstance(key,str) and re.fullmatch('[a-z]{2,3}(?:[-_][A-Za-z0-9]{2,8})?',key) and isinstance(label,str) and label:
                    languages[key] = label
            if languages:
                rows[code]={'code':code,'iso':iso,'name':name,'languages':languages,'primary_language':primary_language(iso,languages)}
    return sorted(rows.values(),key=lambda row:row['name'].casefold())

def validate(rows):
    # Reject truncated or unexpectedly empty responses and keep the previous catalogue.
    if not isinstance(rows,list) or len(rows)<20 or not any(r.get('code')==2858 and 'es' in r.get('languages',{}) for r in rows):
        raise ValueError('Catalogue incomplete or missing Uruguay/Spanish')
    return rows

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--credentials',default='/etc/seodiscovertool/dataforseo.credentials')
    parser.add_argument('--output',default='/etc/seodiscovertool/locations.json')
    parser.add_argument('--force',action='store_true')
    args=parser.parse_args()
    path=Path(args.output)
    existing=None
    if path.is_file():
        try:
            existing=validate_extended(json.loads(path.read_text(encoding='utf-8')))
        except (ValueError, OSError, TypeError, AttributeError):
            pass
    if existing and not args.force and time.time()-path.stat().st_mtime<7*86400:
        print(f'Using cached Google catalogue: {len(existing)} countries (includes Uruguay)')
        return
    try:
        credentials=Path(args.credentials).read_text(encoding='utf-8').strip()
        if ':' not in credentials:
            raise ValueError('Invalid credential file')
        def request(url):
            req=urllib.request.Request(url,headers={'Authorization':'Basic '+base64.b64encode(credentials.encode()).decode(),'Accept':'application/json'})
            with urllib.request.build_opener(NoRedirect()).open(req,timeout=60) as response:
                return json.load(response)
        payload=request(ENDPOINT)
        ads_lang=request(ADS_LANGUAGES)
        ads_geo=request(ADS_LOCATIONS)
        rows=validate_extended(merge_ads(validate(normalize(payload)),ads_lang,ads_geo))
        # API response explicitly reports dictionary endpoint cost; print it without exposing credentials.
        path.parent.mkdir(parents=True,exist_ok=True)
        fd,temp=tempfile.mkstemp(prefix='.locations-',dir=path.parent)
        try:
            with os.fdopen(fd,'w',encoding='utf-8') as file:
                json.dump(rows,file,ensure_ascii=False,indent=2)
            os.chmod(temp,0o640)
            os.replace(temp,path)
        finally:
            if os.path.exists(temp): os.unlink(temp)
        print(f'Synced {len(rows)} Google countries (includes Uruguay). Labs catalogue cost: {payload.get("cost","unknown")}; Ads languages: {ads_lang.get("cost","unknown")}; Ads locations: {ads_geo.get("cost","unknown")}')
    except Exception as exc:
        # Do not print HTTP headers or authorization contents.
        if existing:
            print(f'WARNING: catalogue refresh failed ({type(exc).__name__}); retaining {len(existing)} previously verified countries.')
        else:
            raise SystemExit(f'Country catalogue sync failed ({type(exc).__name__}): {str(exc)[:180]}. Deployment stopped; existing site is unchanged.')
if __name__=='__main__': main()

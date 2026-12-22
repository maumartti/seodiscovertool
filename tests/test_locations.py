"""Offline tests of the provider catalogue parser."""
import sys
from pathlib import Path
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from sync_locations import normalize, merge_ads, primary_language

class LocationsTest(unittest.TestCase):
    def test_google_country_only(self):
        def loc(code,iso,kind,langs):
            return {'location_code':code,'location_name':iso,'location_type':kind,'country_iso_code':iso,'available_languages':langs}
        def lang(code,sources):
            return {'language_code':code,'language_name':code,'available_sources':sources}
        response={'status_code':20000,'tasks':[{'status_code':20000,'result':[
            loc(2858,'UY','Country',[lang('es',['google']),lang('en',['bing'])]),
            loc(2840,'US','Country',[lang('en',['google','bing']),lang('es',['google'])]),
            loc(9999,'UY','City',[lang('es',['google'])]),
            loc(2000,'AA','Country',[lang('en',['bing'])])
        ]}]}
        got=normalize(response)
        self.assertEqual([r['code'] for r in got],[2840,2858])
        self.assertEqual(got[1]['languages'],{'es':'es'})
        self.assertEqual(got[0]['languages'],{'en':'en','es':'es'})
    def test_ads_cross_language(self):
        langs={'status_code':20000,'tasks':[{'status_code':20000,'result':[{'language_code':c,'language_name':c} for c in ['en','es','de','fr','it','pt']]}]}
        countries={'status_code':20000,'tasks':[{'status_code':20000,'result':[{'location_code':2858,'location_type':'Country'},{'location_code':12,'location_type':'City'}]}]}
        rows=[{'code':2858,'iso':'UY','languages':{'es':'Spanish'}},{'code':12,'iso':'ZZ','languages':{'en':'English'}}]
        merged=merge_ads(rows,langs,countries)
        self.assertIn('en',merged[0]['ads_languages'])
        self.assertEqual(merged[0]['languages'],{'es':'Spanish'})
        self.assertEqual(merged[1]['ads_languages'],{})
        self.assertEqual(primary_language('UY',{'en':'English','es':'Spanish'}),'es')
    def test_error(self):
        with self.assertRaises(ValueError): normalize({'status_code':40100})
if __name__=='__main__':unittest.main()

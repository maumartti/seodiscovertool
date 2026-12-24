"""Exercise all generated tool-page demo panels without using any live services."""
import sys, unittest, tempfile, json, os
from unittest.mock import patch
from pathlib import Path
from html.parser import HTMLParser
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from example_results import example_panel, load_heiwork_snapshot
from build import LANGUAGES, TOOLS, toolpage

class DemoParser(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows=0; self.in_body=False; self.sections=0; self.external=0
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=='section' and attrs.get('id')=='example-results':
            self.sections+=1
            assert attrs.get('lang')=='en'
        if tag=='tbody': self.in_body=True
        if tag=='tr' and self.in_body: self.rows+=1
        if tag=='button' and attrs.get('type')=='button' and (attrs.get('class')=='metric-info' or 'data-copy-block' in attrs): return
        if tag in ('script','iframe','a','form','button') or (tag=='img' and attrs.get('src') not in ('/assets/flags/uy.svg','/assets/flags/us.svg')): self.external+=1
    def handle_endtag(self,tag):
        if tag=='tbody': self.in_body=False

class ExamplesTest(unittest.TestCase):
    def test_all_tools(self):
        for tool in TOOLS:
            mode=tool[1]
            panel=example_panel(mode)
            parser=DemoParser();parser.feed(panel)
            self.assertEqual(parser.sections,1,mode)
            if mode=='domain':
                snapshot=load_heiwork_snapshot()
                expected=sum(min(4,len((snapshot['sections'].get(key) or {}).get('items',[]))) for key in ('keywords','competitors','backlinks','referrers'))
                self.assertEqual(parser.rows,expected)
                self.assertIn('Saved real-domain snapshot',panel)
                self.assertIn('heiwork.com',panel)
            else:
                self.assertEqual(parser.rows,0 if mode in ('serp','meta','robots','sitemap') else 10,mode)
                self.assertIn('Illustrative data only',panel)
            self.assertEqual(parser.external,0,mode)
            for lang in LANGUAGES:
                self.assertIn(panel,toolpage(lang,tool))

    def test_single_output_previews(self):
        for mode, count, expected in [('serp',3,'class="demo-serp"'),('meta',4,'&lt;title&gt;'),('robots',1,'Disallow: /admin/'),('sitemap',1,'&lt;urlset')]:
            panel=example_panel(mode)
            self.assertNotIn('<table',panel,mode)
            self.assertEqual(panel.count('data-copy-block'),count,mode)
            self.assertIn(expected,panel,mode)
        for key in ('volume','kd','cpc','ads','intent','trend'):
            self.assertIn(f'data-metric="{key}"',example_panel('ideas'))
        self.assertIn('data-metric="density"',example_panel('density'))
        self.assertNotIn('data-metric=',example_panel('leads'))

    def test_country_first_demo_metrics(self):
        for mode in ('ideas','volume','difficulty','leads','domain'):
            panel=example_panel(mode)
            first=panel.index('class="metric ')
            self.assertTrue(panel[first:].startswith('class="metric metric-country"'),mode)
            self.assertEqual(panel.count('class="metric metric-country"'),1,mode)
            self.assertEqual('class="metric-city">Sample City</span>' in panel,mode=='leads')
            expected='uy' if mode=='domain' else 'us'
            self.assertIn(f'/assets/flags/{expected}.svg',panel)
        for mode in ('links','serp','meta','density','robots','sitemap'):
            self.assertNotIn('class="metric metric-country"',example_panel(mode),mode)

    def test_local_demo_contact_design(self):
        panel=example_panel('leads')
        self.assertIn('<th scope="col">WhatsApp</th>',panel)
        self.assertNotIn('Rating / reviews',panel)
        self.assertEqual(panel.count('class="lead-map-link demo-contact"'),10)
        self.assertEqual(panel.count('class="whatsapp-link demo-contact"'),10)
        self.assertEqual(panel.count('class="lead-phone demo-contact"'),10)
        self.assertEqual(panel.count('class="whatsapp-icon"'),10)
        self.assertEqual(panel.count('Open in Maps'),10)
        self.assertIn('social-chip social-fb demo-contact',panel)
        self.assertIn('social-chip social-ig demo-contact',panel)
        self.assertNotIn('href=',panel)

    def test_complete_snapshot_is_read_only_and_capped(self):
        # Synthetic test-only rows; production values come from the provider snapshot.
        fixture={'domain':'heiwork.com','captured_at':'2026-12-24','source':'dataforseo','sections':{
            'overview':{'organic':{'etv':123,'count':99},'paid':{'etv':0}},'summary':{'rank':32,'backlinks':25,'referring_domains':10,'backlinks_spam_score':7},
            'keywords':{'items':[{'keyword':'fixture-keyword-'+str(i),'kd':15,'url':'https://heiwork.com/test?secret=not-public'} for i in range(6)]},
            'competitors':{'items':[{'domain':f'competitor-{i}.example','traffic':i*100} for i in range(6)]},
            'backlinks':{'items':[{'url_from':f'https://source-{i}.example/','anchor':'<script>test</script>'} for i in range(6)]},
            'referrers':{'items':[{'domain':f'refer-{i}.example'} for i in range(6)]}}}
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'snapshot.json';path.write_text(json.dumps(fixture))
            with patch.dict(os.environ,{'SEO_HEIWORK_DEMO_FILE':str(path)}):
                panel=example_panel('domain')
        parser=DemoParser();parser.feed(panel)
        self.assertEqual(parser.rows,16)
        self.assertEqual(parser.external,0)
        self.assertIn('fixture-keyword-3',panel);self.assertNotIn('fixture-keyword-4',panel)
        self.assertIn('competitor-5',panel);self.assertNotIn('competitor-1',panel)
        self.assertIn('source-3.example',panel);self.assertNotIn('source-4.example',panel)
        self.assertIn('refer-3.example',panel);self.assertNotIn('refer-4.example',panel)
        self.assertNotIn('not-public',panel)
        self.assertIn('&lt;script&gt;',panel)
        self.assertNotIn('href=',panel)

if __name__=='__main__': unittest.main()

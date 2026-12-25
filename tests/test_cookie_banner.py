"""All locales use the same non-blocking, default-hidden two-option privacy panel."""
import sys, unittest
from pathlib import Path
from html.parser import HTMLParser
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build import LANGUAGES, shell
from cookie_banner import COPY
from legal_pages import legal_document

class Parser(HTMLParser):
    def __init__(self):
        super().__init__();self.ids={};self.choices={};self.settings=0;self.scripts=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:self.ids[a['id']]=a
        if tag=='button' and 'data-cookie-choice' in a:self.choices[a['data-cookie-choice']]=a
        if tag=='button' and 'data-cookie-settings' in a:self.settings+=1
        if tag=='script':self.scripts.append(a.get('src',''))
class CookieBanner(unittest.TestCase):
    def test_every_locale(self):
        self.assertEqual(set(LANGUAGES),set(COPY))
        for lang in LANGUAGES:
            p=Parser();p.feed(shell(lang,'','title','description','<main></main>'))
            self.assertIn('hidden',p.ids['privacy-banner'])
            self.assertEqual(set(p.choices),{'accept','reject'})
            self.assertEqual(p.choices['accept']['class'],p.choices['reject']['class'])
            self.assertEqual(p.settings,1)
            paths=[src.split('?')[0] for src in p.scripts]
            for dep in ['app.js','activity.js']:
                self.assertLess(paths.index('/assets/privacy.js'),paths.index('/assets/'+dep))
            self.assertTrue(all(COPY[lang]))
            self.assertIn('>'+COPY[lang][3]+'</button>',shell(lang,'','title','description',''))
        self.assertEqual(COPY['en'][3:5],('Accept cookies','Reject cookies'))
        self.assertEqual(COPY['es'][3:5],('Aceptar cookies','Rechazar cookies'))
    def test_policy_control(self):
        from build import url
        for lang in LANGUAGES:
            p=Parser();p.feed(legal_document('privacy',lang,url)[2])
            self.assertEqual(p.settings,1)

if __name__=='__main__':unittest.main()

"""Validate legal notices, locale-specific navigation and account notices."""
import sys
import unittest
from pathlib import Path
from html.parser import HTMLParser
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build import LANGUAGES, accountpage, footer, url
from legal_pages import LEGAL, UPDATED_ISO, legal_document, legal_title

class LegalParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links, self.dates = set(), set(), set()
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.add(attrs['id'])
        if tag == 'a' and 'href' in attrs:
            self.links.add(attrs['href'])
        if tag == 'time' and 'datetime' in attrs:
            self.dates.add(attrs['datetime'])

class LegalTest(unittest.TestCase):
    def test_documents(self):
        self.assertEqual(set(LEGAL), set(LANGUAGES))
        for lang in LANGUAGES:
            for slug, other in [('terms', 'privacy'), ('privacy', 'terms')]:
                title, desc, html = legal_document(slug, lang, url)
                p = LegalParser()
                p.feed(html)
                self.assertEqual(title, legal_title(slug, lang))
                self.assertTrue(desc)
                self.assertEqual(p.dates, {UPDATED_ISO})
                self.assertEqual(p.ids, {f'section-{i}' for i in range(1, 9)})
                self.assertTrue({f'#section-{i}' for i in range(1, 9)} <= p.links)
                self.assertIn(url('contact', lang), p.links)
                self.assertIn(url(other, lang), p.links)
                self.assertIn("mailto:hello@seodiscovertool.com", p.links)
                self.assertNotIn('maumartti@gmail.com', html)
                self.assertNotIn('Beta terms', html)
                if slug == 'privacy':
                    for name in ['SEODISCOVERSESSID', 'SDT_TRIAL', 'SDT_VISIT', 'SDT_PRIVACY', '180', 'DataForSEO', 'DB-IP', '90', '30']:
                        self.assertIn(name, html)
    def test_navigation_and_account(self):
        for lang in LANGUAGES:
            for html in [footer(lang), accountpage(lang)]:
                p = LegalParser()
                p.feed(html)
                self.assertIn(url('terms', lang), p.links)
                self.assertIn(url('privacy', lang), p.links)
                self.assertIn(legal_title('terms', lang), html)
                self.assertIn(legal_title('privacy', lang), html)
                self.assertNotIn('Beta terms', html)

if __name__ == '__main__':
    unittest.main()

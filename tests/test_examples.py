"""Exercise all generated tool-page demo panels without using any live services."""
import sys, unittest
from pathlib import Path
from html.parser import HTMLParser
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from example_results import example_panel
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
        if tag in ('script','iframe','a','img','form','button'): self.external+=1
    def handle_endtag(self,tag):
        if tag=='tbody': self.in_body=False

class ExamplesTest(unittest.TestCase):
    def test_all_tools(self):
        for tool in TOOLS:
            mode=tool[1]
            panel=example_panel(mode)
            parser=DemoParser();parser.feed(panel)
            self.assertEqual(parser.sections,1,mode)
            self.assertEqual(parser.rows,10,mode)
            self.assertEqual(parser.external,0,mode)
            self.assertIn('Illustrative data only',panel)
            for lang in LANGUAGES:
                self.assertIn(panel,toolpage(lang,tool))

if __name__=='__main__': unittest.main()

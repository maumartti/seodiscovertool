from pathlib import Path
import sys, unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from build import LANGUAGES, shell, url, OUT
from checkout_page import checkout_page
from legal_pages import legal_title

class CheckoutTest(unittest.TestCase):
    def test_checkout_pages(self):
        for lang in LANGUAGES:
            title, desc, body=checkout_page(lang,url,legal_title)
            page=shell(lang,'checkout',title,desc,body)
            self.assertIn('noindex',page)
            self.assertIn('paddle-payment-frame',page)
            self.assertIn('checkout.js',page)
            self.assertIn('17',body)
            self.assertIn('checkout-breakdown',body)
            self.assertIn('14',body)
            self.assertRegex(body,r'3[.,]00')
            self.assertIn('checkout-total',body)
            self.assertIn(url('account',lang),body)
            self.assertIn(url('privacy',lang),body)
            self.assertNotIn('pdl_sdbx_apikey_',page)
        self.assertNotIn('/checkout/',(OUT/'sitemap.xml').read_text())
if __name__=='__main__':unittest.main()

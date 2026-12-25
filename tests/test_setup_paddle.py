"""Regression tests: setup cannot permit a different recurring price or quantity."""
import sys, unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from setup_paddle import price_valid, checkout_url_valid, DEFAULT_URL
class SetupPaddleTest(unittest.TestCase):
    def test_checkout_url(self):
        self.assertTrue(checkout_url_valid({'default_url':DEFAULT_URL}))
        self.assertTrue(checkout_url_valid({'default_url':DEFAULT_URL.rstrip('/')}))
        for settings in ({'default_url':None}, {}, {'default_url':''}, {'default_url':42}, {'default_url':'https://example.com/checkout/'}, None):
            self.assertFalse(checkout_url_valid(settings))
    def test_price(self):
        price={'id':'pri_test','status':'active','unit_price':{'amount':'1799','currency_code':'USD'},'billing_cycle':{'interval':'month','frequency':1},'tax_mode':'internal','trial_period':None,'unit_price_overrides':[],'quantity':{'minimum':1,'maximum':1}}
        self.assertTrue(price_valid(price,'pri_test',True))
        self.assertFalse(price_valid({**price,'quantity':{'minimum':1,'maximum':10}},'pri_test',True))
        self.assertFalse(price_valid({**price,'tax_mode':'external'},'pri_test',True))
        self.assertFalse(price_valid({**price,'unit_price':{'amount':'1499','currency_code':'USD'}},'pri_test',True))
        self.assertFalse(price_valid({**price,'unit_price':{'amount':'1799','currency_code':'MXN'}},'pri_test',True))
        self.assertFalse(price_valid(price,'pri_other',True))
if __name__=='__main__': unittest.main()

import hashlib, unittest
from prepare_approval_data import prepare,slice_utf16
from train_transformer import TRAIN_DOCS, VALID, TEST_DOCS, family, choose_threshold, prune
import numpy as np
class ResearchChecks(unittest.TestCase):
    def test_document_families(self):
        groups=[{family(d) for d in docs} for docs in [TRAIN_DOCS,VALID,set.union(*TEST_DOCS.values())]]
        self.assertFalse(any(a&b for i,a in enumerate(groups) for b in groups[i+1:]))
    def test_threshold_selection(self):
        m,t=choose_threshold(np.array([0,1]),np.array([.2,.9]));self.assertEqual(m['f1'],1)
    def test_duplicate_filter(self):
        a=[('The portal displays reports.',1,'a','the portal displays reports.')]
        b=[('The portal displays reports.',1,'b','the portal displays reports.'),('A new calendar lists holidays.',1,'b','a new calendar lists holidays.')]
        clean,stats=prune(a,b);self.assertEqual(stats['exact_removed'],1);self.assertEqual(len(clean),1)
    def test_utf16(self):
        self.assertEqual(slice_utf16('A😀B',[1,3]),'😀')
        with self.assertRaises(UnicodeDecodeError):slice_utf16('A😀B',[1,2])
    def fixture(self):
        cases=[]; entries=[]
        for i,s in enumerate(('train','validation','acceptance')):
            text=f'Review {i}: A B C'; a=text.index('A');b=text.index('B');c=text.index('C');cid=str(i)
            cases.append({'id':cid,'source':text,'reviewers':['r1','r2'],'adjudicator':'r3','adjudication':'synthetic test only','provenance':'synthetic test only','records':[{'status':'confirmed','span':[a,a+1],'evidence':'A'},{'status':'unclear','span':[b,b+1],'evidence':'B'}],'forbidden':[{'span':[c,c+1],'evidence':'C','reason':'synthetic'}]})
            entries.append({'id':cid,'sourceHash':hashlib.sha256(text.encode()).hexdigest(),'split':s,'family':s,'permissionCleared':True,'independentlyAuthored':True,'humanReviewed':True})
        return {'cases':cases},{'cases':entries}
    def test_prepare_only_synthetic_fixture(self):
        g,m=self.fixture();out=prepare(g,m,min_acceptance=1);self.assertEqual(out['brief_counts'],{'train':1,'validation':1,'acceptance':1})
    def test_insufficient_gold(self):
        g,m=self.fixture()
        with self.assertRaises(ValueError):prepare(g,m)
    def test_family_leakage(self):
        g,m=self.fixture();m['cases'][1]['family']='train'
        with self.assertRaises(ValueError):prepare(g,m,min_acceptance=1)
    def test_no_auto_approval_of_forbidden(self):
        g,m=self.fixture();g['cases'][0]['forbidden'][0].update(span=g['cases'][0]['records'][0]['span'],evidence='A')
        with self.assertRaises(ValueError):prepare(g,m,min_acceptance=1)
    def test_unverified_review(self):
        g,m=self.fixture();m['cases'][1]['humanReviewed']=False
        with self.assertRaises(ValueError):prepare(g,m,min_acceptance=1)
if __name__=='__main__':unittest.main()

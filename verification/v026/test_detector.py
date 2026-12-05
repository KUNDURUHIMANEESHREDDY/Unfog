import csv, tempfile, unittest
from pathlib import Path
from train_detector import load, family, metrics, norm, model
class TrainingChecks(unittest.TestCase):
    def test_family_grouping(self):
        self.assertEqual(family('inventory-2.0.pdf'), family('inventory 2.0.pdf'))
        self.assertEqual(family('2009 - library.doc'), family('library.pdf'))
    def test_normalization(self):
        self.assertEqual(norm('  Ｂuild  a  portal '), 'build a portal')
    def test_filtering_duplicates_and_conflicts(self):
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'example.csv'
            with p.open('w',encoding='utf-8',newline='') as f:
                w=csv.writer(f);w.writerow(['Name of Doc','Requirement','Req/Not Req']);w.writerows([
                    ['library.pdf','The portal shall export reports.','Req'],
                    ['library.pdf','  THE PORTAL SHALL EXPORT REPORTS. ','Req'],
                    ['library.pdf','The portal shall list books.','Req'],
                    ['library.pdf','The portal shall list books.','Not_Req'],
                    ['other.pdf','The portal must show totals.','Req']])
            rows, conflicts=load(p,{'library.pdf'});self.assertEqual(len(rows),1);self.assertEqual(conflicts,1)
    def test_metrics_empty_positive(self):
        m=metrics([1,0],[False,False]);self.assertIsNone(m['precision']);self.assertEqual(m['recall'],0)
    def test_models_train_and_predict(self):
        # Synthetic smoke data only, not acceptance evidence.
        x=[f'The portal shall export document {i} to storage for reporting.' for i in range(60)]+[f'The existing archive contains document {i} from the previous year.' for i in range(60)]
        y=[1]*60+[0]*60
        for k in ('lexical','latent_semantic','hybrid'):
            m=model(k).fit(x,y);p=m.predict_proba(x[:2]);self.assertEqual(p.shape,(2,2));self.assertTrue(((p>=0)&(p<=1)).all())
if __name__=='__main__':unittest.main()

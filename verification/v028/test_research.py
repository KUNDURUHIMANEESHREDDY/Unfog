import unittest
import numpy as np
from research import validate_splits, hard_weights, unique_rows
class ResearchTests(unittest.TestCase):
    def test_family_leak(self):
        with self.assertRaises(ValueError): validate_splits([('a',1,'inventory.pdf','a')],[('b',0,'inventory-2.0.pdf','b')],[('c',1,'test','c')])
    def test_text_leak(self):
        with self.assertRaises(ValueError): validate_splits([('a',1,'one','a')],[('a',0,'two','a')],[('c',1,'three','c')])
    def test_conflicting_duplicates(self):
        rows=[('a',1,'one','a'),('a',0,'one','a'),('b',0,'one','b'),('b',0,'two','b')]
        self.assertEqual(unique_rows(rows),[rows[2]])
    def test_weights(self):
        np.testing.assert_array_equal(hard_weights([0,0,1,1],[.1,.9,.1,.9]),[1,3,1,1])
    def test_invalid_scores(self):
        with self.assertRaises(ValueError): hard_weights([0,1],[float('nan'),.9])
if __name__=='__main__':unittest.main()

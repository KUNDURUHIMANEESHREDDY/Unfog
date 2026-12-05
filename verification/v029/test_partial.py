import unittest
from types import SimpleNamespace
from partial import TRAIN_DOCS, VALID, TEST_DOCS, RETIRED, configure
class Param:
 def __init__(self): self.requires_grad=True
 def requires_grad_(self,value): self.requires_grad=value; return self
class Layer:
 def __init__(self): self.p=Param()
 def parameters(self): return [self.p]
class Model:
 def __init__(self): self.encoder=SimpleNamespace(layer=[Layer() for _ in range(6)]); self.emb=Layer()
 def parameters(self): return [*self.emb.parameters(),*(p for l in self.encoder.layer for p in l.parameters())]
class Tests(unittest.TestCase):
 def test_holdouts_reserved(self):
  hold=set().union(*TEST_DOCS.values()); self.assertFalse(hold&(TRAIN_DOCS|VALID|RETIRED)); self.assertFalse(TRAIN_DOCS&VALID); self.assertFalse(TRAIN_DOCS&RETIRED); self.assertEqual(len(hold),2)
 def test_partial(self):
  m=Model(); configure(m,1); self.assertEqual([l.p.requires_grad for l in m.encoder.layer],[False]*5+[True]); self.assertFalse(m.emb.p.requires_grad)
 def test_frozen(self):
  m=Model(); configure(m,0); self.assertFalse(any(p.requires_grad for p in m.parameters()))
 def test_invalid(self):
  for n in (-1,7,True):
   with self.assertRaises(ValueError): configure(Model(),n)
 def test_unknown_layout(self):
  with self.assertRaises(ValueError): configure(SimpleNamespace(),1)
if __name__=='__main__': unittest.main()

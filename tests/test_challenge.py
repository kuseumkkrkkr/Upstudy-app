"""Check both sets against computations independent of their stored answers."""
import itertools as it
import json
import math
import subprocess
import tempfile
import unittest
from fractions import Fraction as F
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def probability(p):
    return p.numerator+p.denominator

def count_orbits(n):
    # Represent the white runs between successive black cells as positive parts.
    k = n//3
    necklaces = set()
    for cuts in it.combinations(range(1, n-k), k-1):
        a = (0,)+cuts+(n-k,)
        gaps = tuple(y-x for x,y in zip(a,a[1:]))
        rotations = {gaps[i:]+gaps[:i] for i in range(k)}
        if len(rotations)==k:
            necklaces.add(min(rotations))
    return len(necklaces)

def keys(v):
    b = 48+32*v
    z = 4*2**v
    angles = [i for i in range(24) if abs(abs(math.sin(i*math.pi/12)+(-1)**v*math.cos(i*math.pi/12))-math.sqrt(1.5))<1e-8]
    yield sum(a for a in range(1,101) if sum(x*(a-x)==2**(8+v) for x in range(1,a))==2)
    yield sum(i*i for i in angles)//4
    yield sum(a for a in range(50) if a*a>4*b and a-math.sqrt(a*a-4*b)>8)
    yield sum(m for m in range(1,32) if sum(2*(0<r<=25)+(r==0) for r in [m-z,m+z,m-1/z,m+1/z])==6)
    u,w = [(35,7),(45,15)][v]
    yield len({F(j,d) for d in ((u-w)//2,(u+w)//2) for j in range(1,d)})
    n=9+v
    yield sum(all(2**k*j%d not in (j,d-j) for k in range(1,n)) for d in [2**n+1] for j in range(1,d//2+1))
    a=min(range(-60,61), key=lambda a:sum(abs(a+3*i) for i in range(11+2*v)))
    yield sum(a+3*i for i in range(15+3*v))
    n=7+2*v
    yield int(min(sum(abs(16*2**(i-j)-16) for i in range(n)) for j in range(n)))
    def step(x):
        for _ in range(6):
            x=x//2 if x%2==0 else 3*x+1
        return x
    yield sum(i for i in range(1,64*(5+2*v)+1) if step(i)==5+2*v)
    seq=[3]
    for i in range(1,10+2*v):
        seq.append(F(4*sum(j*a for j,a in enumerate(seq,1)),i*(i+1)))
    yield sum(seq)
    yield next(i for i in range(1,200) if sum(math.isqrt(j) for j in range(1,i+1))>=500+300*v)
    a=[]
    for i in range(1,300):
        if i%2 or i//2 not in a:a.append(i)
    yield a[99+40*v]
    yield sum(range((2+v)**3))
    t=2+v
    yield 9*t**4
    a=4+v
    top=2*a*a-4*a/3+0.4
    yield sum(top-2*(a-1)**2<k<top for k in range(100))
    yield sum(3*b*b-4*b*(a+b)+6*a*b<0 for a,b in it.combinations(range(1,21+5*v),2))
    b,c=4+v,1+v
    yield round(sum((b-x)*x*(x-c)**2 for x in ((i+0.5)*b/10000 for i in range(10000)))*b/10000*(15-3*v))
    a=F(1,2+v)
    f=lambda x:x**3-3*x+a
    bounds=list(map(f,[a-2,-1,1,a+2]))
    yield sum(all(min(l,r)<F(k,(2+v)**3)<max(l,r) for l,r in zip(bounds,bounds[1:])) for k in range(-100,100))
    yield sum(range(3+v+1,math.ceil(math.exp(2+v))))
    t=5+2*v
    yield (t*t-1)//2+t-1
    m=3+v
    yield round((30+18*v)*math.e*sum(x**(m-1)*abs(1+m*math.log(x)) for x in ((j+0.5)/10000 for j in range(10000)))/10000)
    n=100000
    m=2+v
    yield round((40+50*v)*n*n*(1/(m*n+m+1)-1/(m*n+2*m+1)))
    yield 100+next(b for b in range(-100,50) if (6+2*v)**2-4*(4+2*v-b)==16)
    def root(sign):
        lo,hi=0,0.1
        for _ in range(60):
            x=(lo+hi)/2
            if math.expm1(sign*x)-sign*x>1e-6:hi=x
            else:lo=x
        return sign*x
    yield round((-30-15*v)*(root(-1)+root(1))*1e6)
    dice=[a for a in it.product(range(1,7),repeat=3) if sum(a)==9+v]
    yield probability(F(sum(len(set(a))==3 for a in dice),len(dice)))
    yield sum(sum(a)%2==0 and min(y-x for x,y in zip(a,a[1:]))>1 for a in it.combinations(range(1,13+2*v),4))
    n=10+2*v
    yield probability(F(sum(sum((x+1)%n in a for x in a)==1 for a in it.combinations(range(n),4)),math.comb(n,4)))
    num=den=0
    for bag in ['RRRBB','R'*(1+v)+'B'*(5-v)]:
        for a,b,c in it.permutations(bag,3):
            if a!=b:
                den+=F(1,math.perm(len(bag),3))
                if c=='R':num+=F(1,math.perm(len(bag),3))
    yield probability(num/den)
    yield sum(all((a<b)==(i%2==0) for i,(a,b) in enumerate(zip(t,t[1:]))) for t in it.permutations(range(6+v)))
    words=[''.join(t) for t in it.product('01',repeat=11+v)]
    hits=[s for s in words if s.endswith(('101','110')) and '101' not in s[:-1] and '110' not in s[:-1]]
    yield probability(F(sum(s.endswith('101') for s in hits),len(hits)))
    yield 16*(16-6+3*v-F(25*(1+v)**2,16))
    yield (3+2*v)*(4+8*v)
    yield (6-3*v)**2+(7+3*v)**2
    yield (3*(4-v)+3+v)**2+(3+v)**2
    yield 432-27*(1+v)**2
    d=3*(5+v)-1
    yield d*d-144+4*(2*d-9)+16
    n=3**(4+v)
    yield len({F(i,j) for j in [(n-3)//2,(n+3)//2] for i in range(1,j)}-{F(1,2)})
    yield sum(k.bit_count()**2 for k in range(2**(8+v)) if not k&(k>>1))
    yield sum(math.isqrt(2*i*i) for i in range(1,31+5*v))
    yield count_orbits(18+6*v)
    yield (2+v)**4
    yield 2*(3**(2+v)+4**(2+v))

class Challenges(unittest.TestCase):
    def test_practice_and_assessment(self):
        with tempfile.TemporaryDirectory() as tmp:
            file=Path(tmp)/'bank.json'
            subprocess.run(['node','lab/pack.mjs','seed',file],cwd=ROOT,check=True)
            data=json.loads(file.read_text())
            exercises=[q for b in data['books'][-7:] for q in b['items']]
            assessments=[q['payload']['data'] for q in data['problems'][-42:]]
            self.assertEqual([q['value'] for q in exercises],list(keys(0)))
            self.assertEqual([int(q['quest_options'][q['choice_answer_index']]) for q in assessments],list(keys(1)))
            self.assertEqual(len(set([q['text'] for q in exercises]+[q['quest_title']['blocks'][0]['content'] for q in assessments])),84)
            sql=subprocess.check_output(['python3','lab/seed.py',file,'--challenge'],cwd=ROOT,text=True)
            self.assertEqual(len(sql.splitlines()),49)
            self.assertTrue(all(s.startswith('INSERT INTO ') and 'lab-v1-final-' in s for s in sql.splitlines()))

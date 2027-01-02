#!/usr/bin/env python3
"""ratings.py: the median, lowest and highest points of the three reviewers, and the places that do not exist"""
import json,os,re,statistics as st
Q=os.path.expanduser('~/experiments/quality/'); L=json.load(open(Q+'letters.json'))
K=dict(change=25,robustness=20,readability=20,separation=15,types=10,workarounds=10); R=[json.load(open(f'{Q}reviews/{i}/app/ratings.json')) for i in (1,2,3)]
out={}; far=[]
for l,v in sorted(L.items(),key=lambda x:x[1]):
    p={k:[r[l][k]['points'] for r in R] for k in K}; out[v]=dict(points=p,median={k:st.median(x) for k,x in p.items()},sum=round(sum(st.median(x)*K[k] for k,x in p.items())/100,2),each=[round(sum(r[l][k]['points']*K[k] for k in K)/100,2) for r in R])
    far+=[(v,l,k,x) for k,x in p.items() if max(x)-min(x)>1]
    print(f"{v:14}",' '.join(f"{k[:6]} {int(st.median(x))} {x}" for k,x in p.items()),'| sum',out[v]['sum'],out[v]['each'])
json.dump(out,open(Q+'ratings.json','w'),indent=1)
print('\nmore than one point apart:')
for v,l,k,x in far:
    print('##',v,k,x)
    for r in R: print('    ',r[l][k]['points'],'+',r[l][k]['for'][:230],' - ',r[l][k]['against'][:330])
bad=0
for i,r in enumerate(R,1):
    for l in r:
        for k in K:
            for s in ('for','against'):
                for f,n in re.findall(r'([\w./-]+\.(?:ts|tsx|vue|svelte)):(\d+)',r[l][k][s]):
                    import glob
                    c=glob.glob(f'{Q}reviews/{i}/app/versions/{l}/**/{f}',recursive=True)
                    if not c or all(len(open(x).read().split(chr(10)))<int(n) for x in c): bad+=1
print('places that do not exist',bad)
for i in (1,2,3):
    d=json.load(open(f'{Q}reviews/{i}/result.json')); d=d[-1] if isinstance(d,list) else d; print('\n== reviewer',i,d['result'][:2500])

#!/usr/bin/env python3
"""tally.py: what each change session touched, what it cost, and how the hidden tests went"""
import json,os,re,subprocess,sys,statistics as st
Q=os.path.expanduser('~/experiments/quality/'); sys.path.insert(0,Q+'../tools'); import tokens,glob
known={v:{re.sub(r' :: .*','',f) for f in json.load(open(f'{Q}check/before-{v}.json'))['regress']} for v in ('react','vue','angular','solid','svelte') if os.path.exists(f'{Q}check/before-{v}.json')}
R={}
for l in open(Q+'tasks.txt'):
    v,t,n,_=l.split(); r=f'{v}-{t}-{n}'; A=f'{Q}runs/{r}'
    if not os.path.exists(A+'/exit'): continue
    ns=[x.split('\t') for x in subprocess.run(['git','diff','--numstat','HEAD'],cwd=A+'/app',capture_output=True,text=True).stdout.splitlines()]
    src=[x for x in ns if x[2].startswith('src/')]; code=[x for x in src if not x[2].endswith('.css')]
    new=[x for x in subprocess.run(['git','diff','--name-only','--diff-filter=A','HEAD'],cwd=A+'/app',capture_output=True,text=True).stdout.split() if x.startswith('src/')]
    fs=glob.glob(A+'/projects/**/*.jsonl',recursive=True); k=[tokens.log(f) for f in fs]
    c=json.load(open(f'{Q}check/{r}.json')) if os.path.exists(f'{Q}check/{r}.json') else None
    R[r]=dict(v=v,t=t,n=n,files=len(src),new=len(new),lines=sum(int(x[0])+int(x[1]) for x in code if x[0]!='-'),css=sum(int(x[0])+int(x[1]) for x in src if x[2].endswith('.css')),names=[x[2] for x in src],cost=sum(x['cost'] for x in k),out=sum(x['tok']['out'] for x in k),calls=sum(x['calls'] for x in k),min=(int(open(A+'/end').read())-int(open(A+'/start').read()))/60,
      hidden=c and c['hidden'],regress=c and [f for f in c['regress'] if re.sub(r' :: .*','',f) not in known.get(v,())],unit=c and c['unit'],types=c and c['types'],lint=c and c['lint'])
json.dump(R,open(Q+'tally.json','w'),indent=1,ensure_ascii=False)
for r,x in sorted(R.items()): print(f"{r:20} files {x['files']} ({x['new']} new) code {x['lines']:3} css {x['css']:2} ${x['cost']:.2f} out {x['out']:6} calls {x['calls']:3} {x['min']:.0f} min | hidden {x['hidden'] and len(x['hidden'])} regress {x['regress'] and len(x['regress'])} unit {x['unit']} types {x['types']} lint {x['lint']}")
for v in ('main','react','vue','angular','solid','svelte'):
    y=[x for x in R.values() if x['v']==v]
    if y: print(f"{v:8} n {len(y)} files {st.mean(x['files'] for x in y):.1f} code {st.mean(x['lines'] for x in y):.0f} cost ${sum(x['cost'] for x in y):.2f} mean ${st.mean(x['cost'] for x in y):.2f} failed sessions {sum(bool(x['hidden'] or x['regress']) for x in y)}")

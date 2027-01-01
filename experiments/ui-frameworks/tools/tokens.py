#!/usr/bin/env python3
"""Tokens, cost, calls and times from the logs of a run: tokens.py <folder or log>..."""
import json,sys,glob,os,collections,datetime
P=dict(inp=4,w5=5,w1=8,read=.2,out=20)
def ts(s): return datetime.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
def log(f):
    msgs={}; tools={}; err={}; times=[]; first=None; out_chars=0
    for l in open(f):
        d=json.loads(l)
        if d.get('timestamp'): times.append(ts(d['timestamp']))
        m=d.get('message') or {}
        c=m.get('content') if isinstance(m.get('content'),list) else []
        if d['type']=='assistant' and m.get('model')!='<synthetic>':
            u=m['usage']; cc=u.get('cache_creation') or {}
            w1=cc.get('ephemeral_1h_input_tokens',0); w5=u.get('cache_creation_input_tokens',0)-w1
            # A message fills several lines, and its last line has the full output
            msgs[m['id']]=dict(inp=u['input_tokens'],w5=w5,w1=w1,read=u.get('cache_read_input_tokens',0),out=max(u['output_tokens'],msgs.get(m['id'],{}).get('out',0)))
            for b in c:
                if b['type']=='tool_use': tools[b['id']]=(b['name'],b['input'])
        for b in c:
            if b.get('type')=='tool_result' and b.get('is_error'):
                err[b['tool_use_id']]=(tools.get(b['tool_use_id'],('?',{})),str(b['content'])[:300])
    t={k:sum(m[k] for m in msgs.values()) for k in P}
    f0=next(iter(msgs.values()),None)
    return dict(tok=t,cost=sum(t[k]*P[k] for k in P)/1e6,calls=len(msgs),tools=collections.Counter(n for n,_ in tools.values()),err=list(err.values()),first=f0 and f0['inp']+f0['w5']+f0['w1']+f0['read'],min=(max(times)-min(times))/60 if times else 0)
if __name__=='__main__':
    for a in sys.argv[1:]:
        fs=[a] if a.endswith('.jsonl') else sorted(glob.glob(a+'/projects/**/*.jsonl',recursive=True),key=lambda f:'subagents' in f)
        rs=[(f,log(f)) for f in fs]; print('###',os.path.basename(a))
        for f,r in rs:
            t=r['tok']; print(f"  {os.path.basename(f)[:16]:16} in {t['inp']:>6,} write {t['w5']+t['w1']:>9,} read {t['read']:>11,} out {t['out']:>8,} ${r['cost']:.2f} calls {r['calls']} tools {sum(r['tools'].values())} {dict(r['tools'])} errors {len(r['err'])} first {r['first']:,} {r['min']:.0f} min")
        print(f"  SUM ${sum(r['cost'] for _,r in rs):.4f}",end='')
        j=a+'/result.json'
        if os.path.exists(j) and os.path.getsize(j):
            d=json.load(open(j)); d=d[-1] if isinstance(d,list) else d
            print(f"  JSON ${d['total_cost_usd']:.4f}  wall {(int(open(a+'/end').read())-int(open(a+'/start').read()))/60:.0f} min",end='')
        print()
        if os.environ.get('ERR'):
            for f,r in rs:
                for (n,i),e in r['err']: print('   -',n,str(i.get('command') or i)[:160].replace('\n',' | '),'=>',e[:220].replace('\n',' | '))

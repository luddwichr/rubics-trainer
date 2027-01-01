#!/usr/bin/env python3
"""Where the time of the runs went. Each moment counts once: model first, then tools, hooks, and waiting for agents."""
import json,sys,glob,os,re,datetime
ts=lambda s: datetime.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
E2E=re.compile(r'playwright test|test:all|test:e2e|test:coverage|npm run screenshots|scripts/coverage')
OWN=re.compile(r'(node|bash|bun) [^\n;|&]*(/tmp|scratch)\S*\.(ts|mts|mjs|js|sh)\b|bash run\.sh|cmp\.sh|monkey\.ts|chromium|playwright cli|node [^\n;|&]*\.m[jt]s|newPage|page\.goto')
CHK=re.compile(r'npm run (check|build|typecheck|lint|format|test:unit)|\btsc\b|vite build|oxlint|oxfmt|node --test|npm (ci|i|install)\b')
def kind(n,i):
    if n in('Agent','Task'): return 'agent'
    if n!='Bash': return 'files'
    c=i.get('command','')
    if E2E.search(c) or re.search(r'(until|for i in).*(covall|coverage\.log)',c): return 'e2e'
    if OWN.search(c): return 'own'
    if CHK.search(c): return 'check'
    if re.search(r'\bsleep [0-9]{2,}',c): return 'own'
    return 'files'
WRITE=re.compile(r"(>\s*\S*(src|app|views|components|composables)/\S+\.(vue|tsx|ts|svelte|jsx)|\.write_text|open\([^)]*['\"]w)")
def load(f):
    D=[json.loads(l) for l in open(f)]; req=[]; last={}; think=0; tools={}; hooks=[]; order=[]; seen=set()
    cur=None; cost=None
    for d in D:
        t=ts(d['timestamp']) if d.get('timestamp') else None; m=d.get('message') or {}
        if d['type']=='cost-state': cost=d
        if d['type']=='api-request': req.append([t,t]); cur=req[-1]
        if d['type']=='assistant' and m.get('model')!='<synthetic>':
            if cur: cur[1]=max(cur[1],t)
            if d.get('uuid') not in seen: seen.add(d.get('uuid')); think+=d.get('thinkingDurationMs',0)/1000
            for b in m['content']:
                if b['type']=='tool_use' and b['id'] not in tools: tools[b['id']]=[t,None,b['name'],b['input'],cur[0] if cur else t]
        c=m.get('content')
        if d['type']=='user' and isinstance(c,list):
            for b in c:
                if b.get('type')=='tool_result' and b['tool_use_id'] in tools and tools[b['tool_use_id']][1] is None: tools[b['tool_use_id']][1]=t
        a=d.get('attachment') or {}
        if a.get('durationMs',0)>1000: hooks.append((t-a['durationMs']/1000,t))
    return dict(req=req,think=think,tools=tools,hooks=hooks,cost=cost)
def analyse(f,sub):
    L=load(f); t0=L['req'][0][0]; end=max([r[1] for r in L['req']]+[h[1] for h in L['hooks']])
    subs=[load(s) for s in sub]; si=[(s['req'][0][0],s['req'][-1][1]) for s in subs if s['req']]
    tl=[(a,b or end,kind(n,i)) for a,b,n,i,_ in L['tools'].values()]
    pts=sorted({t0,end,*[x for r in L['req'] for x in r],*[x for a,b,_ in tl for x in(a,b)],*[x for h in L['hooks'] for x in h],*[x for s in si for x in s]})
    R=dict.fromkeys(('model','e2e','own','check','files','agent','hook','waitagent','other'),0)
    for a,b in zip(pts,pts[1:]):
        if a<t0 or b>end: continue
        mid=(a+b)/2; inn=lambda x: x[0]<=mid<x[1]
        if any(map(inn,L['req'])): R['model']+=b-a; continue
        if any(map(inn,L['hooks'])): R['hook']+=b-a; continue
        k=[x[2] for x in tl if inn(x)]
        if k:
            for x in k: R[x]+=(b-a)/len(k)
            continue
        R['waitagent' if any(map(inn,si)) else 'other']+=b-a
    # Steps: reading and planning until the first component is written, building until the first browser run
    w=[x for x in L['tools'].values()]
    first=next((x[4] for x in w if (x[2]=='Write' and '/src/' in str(x[3].get('file_path'))) or (x[2]=='Bash' and len(x[3].get('command',''))>1500 and WRITE.search(x[3]['command']))),end)
    br=next((x[0] for x in w if x[0]>first and x[2]=='Bash' and kind(x[2],x[3]) in('e2e','own')),end)
    st=(first-t0,br-first,end-br)
    big=sorted(((b-a) for a,b in L['req']),reverse=True)[:1]
    slow=sorted(((b or end)-a,kind(n,i),str(i.get('command') or i)[-90:].replace('\n',' | ')) for a,b,n,i,_ in L['tools'].values())[-2:]
    return end-t0,R,L['think'],st,big[0],slow,L['cost'],sum((x[1] or end)-x[0] for x in w)
H=os.path.expanduser('~/experiments/'); S=H+'source/53a51a6b-013a-4264-920a-808aa334de9b/subagents/agent-'
runs=[(n,[S+i+'.jsonl'],[]) for n,i in(('React','a64d92a7e44b4a55e'),('Vue','a5a3dae3d05008e37'),('Angular','ad653c7705c9930ea'),('Solid','a3290c07a839e31f9'),('Svelte','a3ffecbe12b1bd605'))]
for r in ('control-1','control-2','no-tests-1','no-tests-2','no-tests-3','no-setup-1','no-setup-2','neither-1','neither-2'):
    if not os.path.exists(H+f'runs/{r}/exit'): continue
    fs=glob.glob(H+f'runs/{r}/projects/**/*.jsonl',recursive=True)
    runs.append((r,[f for f in fs if 'subagents' not in f],[f for f in fs if 'subagents' in f]))
m=lambda s:f'{s/60:5.1f}'
print(f"{'min':11}total model (think) e2e   own  check files hook  agent other | plan build verify | longest request")
out={}
for n,f,s in runs:
    tot,R,th,st,big,slow,cost,_=analyse(f[0],s); out[n]=dict(total=tot,think=th,steps=st,**R)
    print(f"{n:11}{m(tot)} {m(R['model'])} {m(th)} {m(R['e2e'])} {m(R['own'])} {m(R['check'])} {m(R['files'])} {m(R['hook'])} {m(R['waitagent']+R['agent'])} {m(R['other'])} | {m(st[0])} {m(st[1])} {m(st[2])} | {m(big)}", f"  Claude Code: api {m(cost['totalAPIDuration']/1000)} tool {m(cost['totalToolDuration']/1000)} total {m(cost['totalDuration']/1000)}" if cost else '')
    if os.environ.get('SLOW'): print('      ',[(round(a),k,c) for a,k,c in slow])
json.dump(out,open(H+'times.json','w'),indent=1)

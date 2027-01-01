import json,glob,datetime,re,collections
ts=lambda s: datetime.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()
R=['control-1','control-2','no-tests-1','no-tests-2','no-tests-3','no-setup-1','no-setup-2','neither-1','neither-2']
keys=collections.Counter(); qs=collections.Counter(); slow=[]
for r in R:
    W=[];B=0;known=0;allc=0
    for f in glob.glob(f'runs/{r}/projects/**/*.jsonl',recursive=True):
        use={};st={};end={};req=[]
        for l in open(f):
            d=json.loads(l); t=ts(d['timestamp']) if d.get('timestamp') else None
            for k in d:
                if re.search('classif|permission|autoMode|decision',k,re.I): keys[(d['type'],k)]+=1
            if d['type'] in('api-request','api-request-route'): qs[(d['type'],str(d.get('querySource')))]+=1
            if d['type']=='call-started': st.setdefault(d.get('toolUseId'),t)
            if d['type']=='api-request' and t: req.append([t,t])
            m=d.get('message') or {}; c=m.get('content')
            if d['type']=='assistant' and t and req and m.get('model')!='<synthetic>': req[-1][1]=t
            for b in c if isinstance(c,list) else []:
                if b.get('type')=='tool_use' and t: use.setdefault(b['id'],(t,b['name'],str(b['input'].get('command',''))))
                if b.get('type')=='tool_result' and t: end.setdefault(b['tool_use_id'],t)
        iv=[]
        for i,(a,n,c) in use.items():
            allc+=1
            if st.get(i):
                known+=1; W.append((st[i]-a,n,c)); iv.append((a,st[i]))
        # waiting that nothing else covered: the model was done, and no other tool ran
        busy=req+[(st[i],end[i]) for i in use if st.get(i) and end.get(i)]
        pts=sorted({x for a,b in iv for x in(a,b)}|{x for a,b in busy for x in(a,b)})
        for a,b in zip(pts,pts[1:]):
            m=(a+b)/2
            if any(x<=m<y for x,y in iv) and not any(x<=m<y for x,y in busy): B+=b-a
    b=sorted(w[0] for w in W if w[1]=='Bash')
    print(f"{r:11} calls {allc} start known {known} | Bash median {b[len(b)//2]:.2f}s sum {sum(b):.0f}s max {b[-1]:.1f}s, >1s: {sum(x>1 for x in b)} | only waiting for the start: {B:.0f}s")
    slow+=[(w,r,c[:110].replace('\n',' | '),c[-60:].replace('\n',' | ')) for w,n,c in W]
print(keys,qs)
for x in sorted(slow,reverse=True)[:14]: print(f'{x[0]:.1f}s',*x[1:])

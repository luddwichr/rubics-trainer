import json,glob,re,os,collections,sys
sys.path.insert(0,'tools'); import tokens
E2E=re.compile(r'playwright test|test:all|test:e2e|test:coverage|scripts/coverage')
CHK=re.compile(r'npm run (check|build|typecheck|lint|format|test:unit)|node --test|\btsc\b')
for r in ['control-1','control-2','no-tests-1','no-tests-2','no-tests-3','no-setup-1','no-setup-2','neither-1','neither-2']:
    out=collections.Counter(); n=collections.Counter(); fails=[]; skills=collections.Counter(); hooks=0; reads=collections.Counter()
    print('#####',r)
    for f in sorted(glob.glob(f'runs/{r}/projects/**/*.jsonl',recursive=True),key=lambda f:'subagents' in f):
        sub='subagents' in f; use={}; L=[json.loads(l) for l in open(f)]
        for d in L:
            a=d.get('attachment') or {}
            if 'hook' in str(a.get('type','')): hooks+=len(json.dumps(a))
            c=(d.get('message') or {}).get('content')
            for b in c if isinstance(c,list) else []:
                if b.get('type')=='tool_use' and b['id'] not in use:
                    use[b['id']]=(b['name'],b['input'])
                    if b['name']=='Skill': skills[b['input'].get('skill')]+=1
                    for m in re.findall(r'docs/testing\.md|AGENTS\.md|skills/[\w-]+',json.dumps(b['input'])): reads[m]+=1
                if b.get('type')=='tool_result':
                    nm,i=use.get(b['tool_use_id'],('?',{})); t=b['content'] if isinstance(b['content'],str) else ''.join(x.get('text','') for x in b['content'])
                    cmd=i.get('command','') if nm=='Bash' else ''
                    k='e2e' if E2E.search(cmd) else 'check' if CHK.search(cmd) else 'other Bash' if nm=='Bash' else nm
                    out[k]+=len(t); n[k]+=1
                    if k=='e2e':
                        x=re.findall(r'(\d+) failed',t); ti=sorted(set(re.findall(r'(e2e/[\w-]+\.spec\.ts:\d+)[:\d]* › ([^\n─]{5,110})',t)))
                        if x or ti: fails.append((sub,x[:1],[q[1].strip()[:90] for q in ti][:12]))
        if sub:
            print(' SUB',json.loads(open(f).readline()).get('agentId'),'$%.2f'%tokens.log(f)['cost'])
            last=[b for d in L if d['type']=='assistant' for b in d['message']['content'] if (b['type']=='text' and len(b['text'])>400) or (b['type']=='tool_use' and len(str(b['input'].get('message','')))>400)]
            if last: print('  REPORT',(last[-1].get('text') or last[-1]['input']['message'])[:3500])
    print(' output chars',dict(out.most_common()),'calls',dict(n)); print(' hooks chars',hooks,'skills',dict(skills),'mentions',dict(reads))
    for x in fails: print(' FAIL',x)

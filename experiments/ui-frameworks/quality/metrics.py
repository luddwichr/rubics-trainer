#!/usr/bin/env python3
"""metrics.py: size, large units, type escapes, manual work and unit-tested lines, in the files of src/app that are not the same in all versions"""
import csv,glob,io,json,os,re,subprocess
from concurrent.futures import ThreadPoolExecutor
H=os.path.expanduser('~/experiments/'); E=H+'eval/'; V=sorted(os.listdir(E))
app=lambda v: E+v+'/app' if os.path.exists(E+v+'/app') else H+f'runs/{v}/app'
def files(v):
    r=app(v)+'/src/app/'; return {os.path.relpath(f,r):open(f).read() for f in glob.glob(r+'**/*.*',recursive=True) if f.endswith(('.ts','.tsx','.vue','.svelte')) and not f.endswith(('clips.ts','env.d.ts'))}
def strip(s): return re.sub(r'/\*.*?\*/|<!--.*?-->','',s,flags=re.S)
def code(s): return [l for l in strip(s).split('\n') if l.strip() and not l.strip().startswith('//')]
F={v:files(v) for v in V}; same={k for k in F['main'] if all(k in F[v] and code(F[v][k])==code(F['main'][k]) for v in V)} # comments do not count
PAGE=r'\b(?:querySelector(?:All)?|getElementById|classList|scrollTop|scrollIntoView|scrollTo|replaceChildren|createElement|innerHTML|append|contains|closest|setAttribute|activeElement)\b|\.focus\('
WAIT=r'\b(?:flushSync|nextTick|tick|settled|afterNextRender|afterRenderEffect|flush|setTimeout|requestAnimationFrame|queueMicrotask|untrack|untracked)\b(?=[(:])'
EFF=r'\b(?:useEffect|useLayoutEffect|useEffectEvent|watch|watchEffect|watchPostEffect|watchSyncEffect|createEffect|createRenderEffect|effect|\$effect(?:\.pre)?)\('
def one(v):
    d={k:s for k,s in F[v].items() if k not in same}; n={k:len(code(s)) for k,s in d.items()}; tot=sum(n.values()); r=app(v)+'/src/app/'
    rows=list(csv.reader(io.StringIO(subprocess.run(['uvx','lizard','-Ecognitive','--csv',*[r+k for k in d]],capture_output=True,text=True).stdout)))
    big=[];mark=[]
    for x in rows:
        nloc,ccn,name,a,b,cog=int(x[0]),int(x[1]),x[7],int(x[9]),int(x[10]),int(x[11])
        if name=='(component)' or not(nloc>30 or cog>10 or ccn>10): continue
        k=os.path.relpath(x[6],r); body='\n'.join(F[v][k].split('\n')[a-1:b])
        (mark if k.endswith('.tsx') and re.search(r'<[A-Za-z>]',body) and re.search(r'</|/>',body) else big).append(f'{k}:{a} {name} {nloc}/{ccn}/{cog}')
    lint=subprocess.run(['npx','oxlint','-A','all','-D','typescript/no-explicit-any','-D','typescript/consistent-type-assertions','-D','typescript/no-non-null-assertion','--format','json','-c','/dev/stdin',*[r+k for k in d]],cwd=E+'main/project',input='{"rules":{"typescript/consistent-type-assertions":["error",{"assertionStyle":"never"}]}}',capture_output=True,text=True)
    t='\n'.join('\n'.join(code(s)) for s in d.values()); noimp='\n'.join(l for l in t.split('\n') if not re.match(r'\s*(import|export) .* from ',l) and not re.match(r'\s*import\b',l))
    esc=dict(any=len(re.findall(r':\s*any\b|<any>|as any\b',noimp)),casts=len(re.findall(r'\bas (?!const\b|name\b|item\b)(?=[A-Z{(]|unknown|typeof|string|number)',noimp)),bang=len(re.findall(r'(?<=[\w)\]])!(?=[.\[,;)\]\s}]|$)(?!=)',noimp)))
    T=app(v)+'/tests'; cwd=app(v) if os.path.exists(T) else E+v+'/project'
    cov=subprocess.run('node --test --experimental-test-coverage --test-coverage-include="src/app/**" --test-reporter=lcov tests/',shell=True,cwd=cwd,capture_output=True,text=True).stdout
    hit={}
    for rec in cov.split('end_of_record'):
        m=re.search(r'SF:.*?src/app/(\S+)',rec)
        if m: hit[m[1]]={int(a) for a,b in re.findall(r'^DA:(\d+),(\d+)',rec,re.M) if b!='0'}
    def reached(k):
        ls=F[v][k].split('\n'); return sum(1 for i,l in enumerate(ls,1) if l.strip() and not l.strip().startswith(('//','*','/*')) and i in hit.get(k,()))
    own=sum(reached(k) for k in d if k.endswith('.ts'))
    return v,dict(lines=tot,files=len(n),per_file=round(tot/len(n)),files200=[k for k,x in n.items() if x>200],big=big,big_markup=mark,escapes={k:round(x*1000/tot,1) for k,x in esc.items()},lint_err=lint.stderr[:100],page=len(re.findall(PAGE,noimp)),waits=len(re.findall(WAIT,noimp)),effects=len(re.findall(EFF,noimp)),unit_tested=f'{own} of {tot} = {100*own/tot:.0f} %',tests='own' if os.path.exists(T) else 'hidden')
R=dict(ThreadPoolExecutor(5).map(one,V)); json.dump(R,open('metrics.json','w'),indent=1)
print('same in all:',len(same))
for v,x in R.items(): print(f"{v:14} {x['lines']} lines {x['files']} files {x['per_file']}/file >200 {x['files200']} big {len(x['big'])}+{len(x['big_markup'])} esc {x['escapes']} page {x['page']} wait {x['waits']} eff {x['effects']} unit {x['unit_tested']} ({x['tests']})")

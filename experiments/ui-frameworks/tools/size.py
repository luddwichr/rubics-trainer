"""Lines without comments and blanks in src/app files that differ from main, and in all of src/app"""
import os,re,glob,hashlib,gzip
H=os.path.expanduser('~/experiments/')
V={'main':H+'eval/main/app','vue-first':H+'eval/vue-first/app',**{r:H+f'runs/{r}/app' for r in('control-1','control-2','no-tests-1','no-tests-2','no-tests-3','no-setup-1','no-setup-2','neither-1','neither-2')}}
def files(p): return {os.path.relpath(f,p+'/src/app'):open(f).read() for f in glob.glob(p+'/src/app/**/*.*',recursive=True) if not f.endswith('solver.ts') and f.endswith(('.ts','.vue')) and not f.endswith('clips.ts')}
def n(s):
    s=re.sub(r'/\*.*?\*/|<!--.*?-->','',s,flags=re.S); return sum(1 for l in s.split('\n') if l.strip() and not l.strip().startswith('//'))
F={v:files(p) for v,p in V.items()}
same={k for k in F['main'] if all(F[v].get(k)==F['main'][k] for v in F)}
for v,f in F.items():
    c={k:n(s) for k,s in f.items() if k not in same}; t='\n'.join(f.values())
    print(f"{v:11} lines {sum(c.values())} files {len(c)} per file {sum(c.values())/len(c):.0f} >200: {[k for k,x in c.items() if x>200]} watch/effects {len(re.findall(r'\b(?:watch|watchEffect|watchPostEffect|watchSyncEffect)\(',t))} nextTick {len(re.findall(r'\bnextTick\(',t))} casts {len(re.findall(r'\bas (?!const\b)[A-Z][A-Za-z<>\[\]]*',t))}")

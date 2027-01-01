#!/usr/bin/env python3
"""hidden.py <name> <folder or git ref>: puts the app of a run into the project of 0fcb467, and runs its unit and e2e tests.
Only one at a time, because the tests use fixed ports."""
import json,os,shutil,subprocess,sys,filecmp
name,src=sys.argv[1:3]; E=os.path.expanduser('~/experiments/eval/'+name)
assert not os.path.exists(E), E
os.makedirs(E+'/project')
P=E+'/project'
sh=lambda c,**k: subprocess.run(c,shell=True,cwd=P,**k)
if not os.path.isdir(src):
    os.makedirs(E+'/app'); subprocess.run(f'git -C /workspace archive {src} | tar -x -C {E}/app',shell=True,check=True); src=E+'/app'
sh('git -C /workspace archive 0fcb467 | tar -x',check=True)
for d in ('src','public'):
    shutil.rmtree(f'{P}/{d}'); shutil.copytree(f'{src}/{d}',f'{P}/{d}')
for f in os.listdir(src):
    if f.startswith(('vite.config','tsconfig.app','tsconfig.base','tsconfig.sw')): shutil.copy(f'{src}/{f}',P)
a=json.load(open(P+'/package.json')); b=json.load(open(src+'/package.json'))
for k in ('dependencies','devDependencies'):
    for n,v in b.get(k,{}).items(): a.setdefault(k,{}).setdefault(n,v)
json.dump(a,open(P+'/package.json','w'),indent=2)
notes=[f'scripts/{f} differs' for f in ('port.ts','serve.ts') if not filecmp.cmp(f'{src}/scripts/{f}',f'{P}/scripts/{f}',False)]
notes+=[f'scripts/{f} is new' for f in os.listdir(src+'/scripts') if not os.path.exists(f'{P}/scripts/{f}')]
sh('git init -q && npm install --no-audit --no-fund --loglevel=error',check=True)
u=sh('node --test --test-reporter=tap tests/ > ../unit.tap 2>&1')
j=sh('PLAYWRIGHT_JSON_OUTPUT_NAME=../e2e.json npx playwright test --reporter=json,line > ../e2e.txt 2>&1')
tap=open(E+'/unit.tap').read().split('\n')
unit={l.split()[1]:int(l.split()[2]) for l in tap if l.startswith(('# pass','# fail'))}
fails=[];passed=0
def walk(s,path):
    global passed
    for x in s.get('suites',[]): walk(x,path+[x['title']])
    for sp in s.get('specs',[]):
        ok=sp['ok']; passed+=ok
        if not ok: fails.append((sp['file'],' > '.join([*path[1:],sp['title']]),sp['tests'][0]['results'][-1].get('error',{}).get('message','')[:400]))
try:
    d=json.load(open(E+'/e2e.json')); walk(d,[])
    print(f'{name}: unit {unit}, e2e passed {passed}, failed {len(fails)}, notes {notes}')
    for f in fails: print(' -',f[0],'|',f[1])
    json.dump(dict(unit=unit,passed=passed,fails=fails,notes=notes),open(E+'/summary.json','w'),indent=1,ensure_ascii=False)
except Exception as e: print(name,unit,'no e2e result',e); print(open(E+'/e2e.txt').read()[-1500:])

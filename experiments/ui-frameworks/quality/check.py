#!/usr/bin/env python3
"""check.py <name> <app folder> <task or none>: runs the e2e tests of 0fcb467 and the hidden ones of a task against an app.
Every check needs its own port, and the lock lets only one of them run at a time."""
import json,os,re,shutil,subprocess,sys
name,src,task=sys.argv[1:4]; Q=os.path.expanduser('~/experiments/quality/'); P=Q+'check/'+name
assert not os.path.exists(P),P
shutil.copytree(src,P,ignore=shutil.ignore_patterns('node_modules','.git','dist','test-results','coverage'))
base=os.path.expanduser('~/experiments/eval/main/project')
def put(d):
    shutil.rmtree(f'{P}/{d}',ignore_errors=True); shutil.copytree(f'{base}/{d}',f'{P}/{d}')
put('e2e'); put('test-data')
shutil.copy(base+'/playwright.config.ts',P); shutil.copy(Q+'../eval/main/app/docs/wide.png',P+'/docs/')
def ed(f,*ps):
    s=open(P+'/'+f).read()
    for a,b in ps:
        assert a in s,(f,a); s=s.replace(a,b)
    open(P+'/'+f,'w').write(s)
ed('e2e/support/deployment.ts',("id.endsWith('/src/app/main.ts') ?","/\\/src\\/app\\/.*\\.(ts|tsx|vue|svelte)/.test(id) && code.includes('Die Würfelmaus') ?"))
ed('e2e/play.spec.ts',("toEqual({\n    state: apply(SOLVED, 'R'),","toMatchObject({\n    state: apply(SOLVED, 'R'),"))
if task=='arrows':
    # The arrows cover these places
    ed('e2e/pages/cube.ts',('farRight: [0.4, 0]','farRight: [0.4, 0.13]'),('middle: [-0.535, 0.001]','middle: [-0.535, -0.127]'),('closer: [-0.481, 0.001]','closer: [-0.481, -0.127]'))
os.remove(P+'/e2e/screenshots.spec.ts')
if task!='none': shutil.copy(Q+f'hidden/{task}.spec.ts',P+'/e2e/hidden.spec.ts')
sh=lambda c: subprocess.run(c,shell=True,cwd=P,capture_output=True,text=True)
i=sh('git init -q; npm ci --no-audit --no-fund --loglevel=error'); assert i.returncode==0,i.stderr[-800:]
unit=sh('node --test --test-reporter=tap tests/ 2>&1').stdout
chk=sh('npm run typecheck 2>&1'); lint=sh('npm run lint 2>&1')
e=sh('PLAYWRIGHT_JSON_OUTPUT_NAME=e2e.json npx playwright test --reporter=json > e2e.txt 2>&1')
fails=[];passed=0
def walk(s,path):
    global passed
    for x in s.get('suites',[]): walk(x,path+[x['title']])
    for sp in s.get('specs',[]):
        passed+=sp['ok']
        if not sp['ok']: fails.append(' > '.join([sp['file'],*path[2:],sp['title']])+' :: '+re.sub(r'\x1b\[\d+m','',sp['tests'][0]['results'][-1].get('error',{}).get('message',''))[:260].replace('\n',' '))
try: walk(json.load(open(P+'/e2e.json')),[])
except Exception as x: print(name,'NO RESULT',x,open(P+'/e2e.txt').read()[-800:]); sys.exit(1)
u=re.findall(r'^# fail (\d+)',unit,re.M)
r=dict(name=name,task=task,passed=passed,hidden=[f for f in fails if 'HIDDEN' in f],regress=[f for f in fails if 'HIDDEN' not in f],unit=u,types=chk.returncode,lint=lint.returncode)
json.dump(r,open(Q+f'check/{name}.json','w'),indent=1,ensure_ascii=False)
print(name,'passed',passed,'hidden failed',len(r['hidden']),'others failed',len(r['regress']),'unit',u,'types',chk.returncode,'lint',lint.returncode)
for f in fails: print('   -',f)

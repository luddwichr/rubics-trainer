"""cross.py <name in eval/>...: runs the e2e tests that the agents added in their versions against other versions"""
import os,re,shutil,subprocess,sys,glob
H=os.path.expanduser('~/experiments/'); E=H+'eval/'
title=re.compile(r"^\s*test\(\s*(['\"`])((?:\\.|(?!\1).)+)\1",re.M)
known={m[1] for f in glob.glob(E+'main/project/e2e/*.spec.ts') for m in title.findall(open(f).read())}
known|={m[1] for f in glob.glob(E+'main/app/e2e/*.spec.ts') for m in title.findall(open(f).read())}
donors={'control-1':H+'runs/control-1/app','control-2':H+'runs/control-2/app','no-setup-1':H+'runs/no-setup-1/app','no-setup-2':H+'runs/no-setup-2/app','vue-first':E+'vue-first/app'}
new={}
for d,p in donors.items():
    for f in glob.glob(p+'/e2e/*.spec.ts'):
        for m in title.findall(open(f).read()):
            if m[1] not in known: new.setdefault(d,[]).append((os.path.basename(f),m[1]))
for d,t in new.items(): print(d,*t,sep='\n   ',flush=True)
for v in sys.argv[1:]:
    P=E+v+'/project'
    if not os.path.exists(P+'/e2e.own'): shutil.move(P+'/e2e',P+'/e2e.own')
    res=[]
    for d,t in new.items():
        shutil.rmtree(P+'/e2e',ignore_errors=True); shutil.copytree(donors[d]+'/e2e',P+'/e2e')
        g='|'.join(re.escape(x[1].replace("\\'","'")).replace('\\ ',' ')+'$' for x in t)
        o=subprocess.run(['npx','playwright','test',*sorted({'e2e/'+x[0] for x in t}),'-g',g,'--reporter=line'],cwd=P,capture_output=True,text=True).stdout
        res.append(f"{d}: {' '.join(re.findall(r'[0-9]+ (?:passed|failed)',o)) or o[-300:]} "+' '.join(sorted(set(re.findall(r'› (e2e/[^\n]*?) ─*\n',o)))))
    shutil.rmtree(P+'/e2e'); shutil.move(P+'/e2e.own',P+'/e2e')
    print('##',v,*res,sep='\n   ',flush=True)

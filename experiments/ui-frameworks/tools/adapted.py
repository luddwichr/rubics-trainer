"""Removes only the reliance on internals from the tests in a copy, and runs the affected ones again"""
import os,re,subprocess,sys
r=sys.argv[1]; P=os.path.expanduser(f'~/experiments/eval/{r}/project')
def ed(f,*ps):
    s=open(P+'/'+f).read()
    for o,n in ps:
        if n in s: continue
        assert o in s,(f,o); s=s.replace(o,n)
    open(P+'/'+f,'w').write(s)
# The title may be in any module of the app
ed('e2e/support/deployment.ts',("id.endsWith('/src/app/main.ts') ?","/\\/src\\/app\\/.*\\.(ts|vue)/.test(id) && code.includes('Die Würfelmaus') ?"))
# What the user reads in the list, not the value of the option
ed('e2e/settings.spec.ts',("expect(settings.centers).toHaveValue(","expect(settings.centers.locator('option:checked')).toHaveText("))
ed('tests/update.test.ts',("document: page,","document: Object.assign(page, { createElement: () => ({}) }),"))
s=open(P+'/e2e/support/movement.ts').read()
s2=re.sub(r'(\w+(?:\.\w+|!|\?)*\.textContent)(?!\s*\.trim|\?)(!?)',r"(\1 ?? '').trim()",s); open(P+'/e2e/support/movement.ts','w').write(s2)
u=subprocess.run('node --test --test-reporter=tap tests/ | grep -E "^# (pass|fail)"',shell=True,cwd=P,capture_output=True,text=True).stdout.split()
o=subprocess.run('npx playwright test e2e/offline.spec.ts e2e/settings.spec.ts e2e/my-cube.spec.ts --reporter=line',shell=True,cwd=P,capture_output=True,text=True).stdout
print(r,'unit',' '.join(u),'|',re.findall(r'\d+ (?:passed|failed)',o),re.findall(r'\n\s+\d+\) .*',o), re.findall(r'(?:Expected|Received).*',o)[:6],flush=True)

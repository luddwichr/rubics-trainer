#!/usr/bin/env python3
"""base.py <version> <target>: the app of a version without the setup for agents. Versions: main, react, vue, angular, solid, svelte"""
import os,re,shutil,subprocess,sys
v,t=sys.argv[1:3]; assert not os.path.exists(t),t
src=os.path.expanduser(f"~/experiments/eval/{v if v=='main' else v+'-first'}/app")
shutil.copytree(src,t,ignore=shutil.ignore_patterns('node_modules','.git','dist','test-results','coverage'))
os.chdir(t)
for p in ('AGENTS.md','.claude','.playwright','scripts/verify-hook.ts','scripts/notify.sh','tests/verify-hook.test.ts'):
    shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
def edit(p,f):
    s=open(p).read(); n=f(s); assert n!=s,p; open(p,'w').write(n)
edit('tsconfig.node.json',lambda s:s.replace(', ".claude/*.ts"',''))
edit('.gitignore',lambda s:s.replace('.claude/worktrees/\n','').replace('.playwright-cli/\n',''))
edit('README.md',lambda s:re.sub(r'(It brings all tools, also for the voice), and Claude Code\.\n(?:.*\n)*?The rules for coding agents are in `AGENTS\.md`\.\n',r'\1.\n',s))
# Several copies share the lock, so that only one of them runs e2e tests at a time
edit('scripts/e2e-lock.ts',lambda s:s.replace('const LONGEST_WAIT = 180_000','const LONGEST_WAIT = 1_500_000'))
subprocess.run('git init -q -b main && git add -A && git commit -qm "initial commit"',shell=True,check=True)
print(subprocess.run(['grep','-rnIE',r'AGENTS\.md|\.claude|verify-hook','.','--exclude-dir=.git','--exclude=package-lock.json'],capture_output=True,text=True).stdout)

#!/usr/bin/env python3
"""review.py: writes the folder of each reviewer: all versions under letters, the measurements, and an order of its own"""
import glob,json,os,random,shutil
H=os.path.expanduser('~/experiments/'); Q=H+'quality/'; E=H+'eval/'
V=sorted(os.listdir(E)); random.seed(42); mixed=V[:]; random.shuffle(mixed); L=dict(zip('ABCDEFGHIJKLMNO',mixed))
json.dump(L,open(Q+'letters.json','w'),indent=1)
M=json.load(open(Q+'metrics.json')); F=json.load(open(Q+'faults.json')); T=json.load(open(Q+'types.json'))
D={l.split()[0]:l.split()[4] for l in open(Q+'deps.txt')}
copy='A screen reader does not announce "Daten kopieren" again when the user copies twice'
turn='In "Spielen", the cube can stop in the wrong position after a swipe to the side, because its arrow is updated too late'
known={v:[] for v in V}
for v in ('no-tests-2','no-setup-1','neither-2','react-first','vue-first','angular-first','solid-first','svelte-first'): known[v].append(copy)
for v in ('no-setup-1','no-setup-2','vue-first','svelte-first'): known[v].append(turn)
known['no-setup-1'].append('On a small phone, a kept cube opens with its pictures out of sight')
known['react-first'].append('Loses the keyboard focus after the last move of a lesson or an example on the "Merkzettel"')
def sheet(l,v):
    m=M[v]; dead=[f for f,r in F[v].items() if 'DEAD' in r]
    return f"""## {l}

- Lines {m['lines']}, files {m['files']}, files above 200 lines: {', '.join(m['files200']) or 'none'}
- Average share of modules that a module needs: {D[v]}
- Functions above 30 lines or complexity 10: {len(m['big'])} without markup, {len(m['big_markup'])} with markup
- Faults survived: {5-len(dead)} of 5{' (an error while a view is drawn leaves the app unusable until a reload)' if dead else ''}
- Known defects: {'; '.join(known[v]) or 'none'}
- Planted type mistakes found: {T[v]} of 5
- Per 1000 lines: `any` {m['escapes']['any']}, casts {m['escapes']['casts']}, `!` {m['escapes']['bang']}
- Places with page access {m['page']}, waiting or timing {m['waits']}, effects {m['effects']}
"""
plan=open(Q+'points.md').read()
for i,model in enumerate(('claude-opus-5-6','claude-opus-5-6','claude-sonnet-5-6'),1):
    R=f'{Q}reviews/{i}/'; os.makedirs(R+'app/versions'); order=list(L); random.seed(100+i); random.shuffle(order)
    for l,v in L.items():
        src=E+v+'/app' if os.path.exists(E+v+'/app') else H+f'runs/{v}/app'
        shutil.copytree(src+'/src/app',R+'app/versions/'+l,ignore=shutil.ignore_patterns('clips.ts','env.d.ts'))
    open(R+'app/measurements.md','w').write('# Measurements\n\nOnly files that differ between the versions count.\n`cube-view.ts` and `live-camera.ts` are nearly the same in all versions.\n\n'+'\n'.join(sheet(l,L[l]) for l in order))
    open(R+'brief.md','w').write(plan.replace('ORDER',', '.join(order))); open(R+'model','w').write(model)

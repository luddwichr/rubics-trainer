#!/usr/bin/env python3
"""types.py: plants five mistakes in each version, each in the way of its framework, and counts the lines that tsc reports.
First without mistakes, so that the probe itself is known to be correct."""
import os,re,shutil,subprocess,json
from concurrent.futures import ThreadPoolExecutor
H=os.path.expanduser('~/experiments/'); E=H+'eval/'
S="const items = [{ title: 'a', count: 1 }]\n"
def jsx(good,lib):
    loop=("{items.map((item) => <b key={item.title}>{item.%s}</b>)}" if lib=='react' else "<For each={items}>{(item) => <b>{item.%s}</b>}</For>")%('title' if good else 'titel')
    return {'probe.tsx':("" if lib=='react' else "import { For } from 'solid-js'\n")+"function Child(props: { title: string; size: number; onPick: (n: number) => void }) {\n  return <button onClick={() => props.onPick(props.size)}>{props.title}</button>\n}\n"+S+"const pick = (n: number) => void n\nconst pickText = (n: string) => void n\nexport function Probe() {\n  return (\n    <div>\n"
     +("      <Child title=\"a\" size={1} onPick={pick} />\n"*2+"      <i onClick={() => pick(1)} />\n      <Child title=\"a\" size={1} onPick={pick} />\n" if good else
       "      <Child title={5} size={1} onPick={pick} />\n      <Child title=\"a\" onPick={pick} />\n      <i onClick={() => pik(1)} />\n      <Child title=\"a\" size={1} onPick={pickText} />\n")
     +"      "+loop+"\n      <i onClick={() => pickText('a')} />\n    </div>\n  )\n}\n"}
def vue(good):
    return {'ProbeChild.vue':"<script setup lang=\"ts\">\ndefineProps<{ title: string; size: number }>()\ndefineEmits<{ pick: [n: number] }>()\n</script>\n\n<template>\n  <button @click=\"$emit('pick', size)\">{{ title }}</button>\n</template>\n",
     'Probe.vue':"<script setup lang=\"ts\">\nimport ProbeChild from './ProbeChild.vue'\n"+S+"const pick = (n: number) => void n\nconst pickText = (n: string) => void n\n</script>\n\n<template>\n"
     +("  <ProbeChild title=\"a\" :size=\"1\" @pick=\"pick\" />\n"*2+"  <i @click=\"pick(1)\" />\n  <ProbeChild title=\"a\" :size=\"1\" @pick=\"pick\" />\n  <b v-for=\"item in items\" :key=\"item.title\">{{ item.title }}</b>\n" if good else
       "  <ProbeChild :title=\"5\" :size=\"1\" @pick=\"pick\" />\n  <ProbeChild title=\"a\" @pick=\"pick\" />\n  <i @click=\"pik(1)\" />\n  <ProbeChild title=\"a\" :size=\"1\" @pick=\"pickText\" />\n  <b v-for=\"item in items\" :key=\"item.title\">{{ item.titel }}</b>\n")
     +"  <i @click=\"pickText('a')\" />\n</template>\n"}
def svelte(good):
    return {'ProbeChild.svelte':"<script lang=\"ts\">\n  const { title, size, onpick }: { title: string; size: number; onpick: (n: number) => void } = $props()\n</script>\n\n<button onclick={() => onpick(size)}>{title}</button>\n",
     'Probe.svelte':"<script lang=\"ts\">\n  import ProbeChild from './ProbeChild.svelte'\n  "+S+"  const pick = (n: number) => void n\n  const pickText = (n: string) => void n\n</script>\n\n"
     +("<ProbeChild title=\"a\" size={1} onpick={pick} />\n"*2+"<button onclick={() => pick(1)}>x</button>\n<ProbeChild title=\"a\" size={1} onpick={pick} />\n{#each items as item (item.title)}<b>{item.title}</b>{/each}\n" if good else
       "<ProbeChild title={5} size={1} onpick={pick} />\n<ProbeChild title=\"a\" onpick={pick} />\n<button onclick={() => pik(1)}>x</button>\n<ProbeChild title=\"a\" size={1} onpick={pickText} />\n{#each items as item (item.title)}<b>{item.titel}</b>{/each}\n")
     +"<button onclick={() => pickText('a')}>y</button>\n"}
def angular(good):
    return {'probe.ts':"import { Component, input, output } from '@angular/core'\n@Component({ selector: 'probe-child', template: `<button (click)=\"pick.emit(size())\">{{ title() }}</button>` })\nexport class ProbeChild {\n  readonly title = input.required<string>()\n  readonly size = input.required<number>()\n  readonly pick = output<number>()\n}\n@Component({\n  selector: 'probe-parent',\n  imports: [ProbeChild],\n  template: `\n"
     +("    <probe-child title=\"a\" [size]=\"1\" (pick)=\"take($event)\" />\n"*4+"    @for (item of items; track item.title) { <b>{{ item.title }}</b> }\n" if good else
       "    <probe-child [title]=\"5\" [size]=\"1\" (pick)=\"take($event)\" />\n    <probe-child title=\"a\" (pick)=\"take($event)\" />\n    <i (click)=\"tak(1)\"></i>\n    <probe-child title=\"a\" [size]=\"1\" (pick)=\"takeText($event)\" />\n    @for (item of items; track item.title) { <b>{{ item.titel }}</b> }\n")
     +"  `,\n})\nexport class ProbeParent {\n  readonly items = [{ title: 'a', count: 1 }]\n  take(n: number) { void n }\n  takeText(n: string) { void n }\n}\n"}
def plain(good):
    return {'probe.ts':"import { button, el } from './ui.ts'\n"+S+"const pick = (n: number) => void n\nconst pickText = (n: string) => void n\nfunction child(props: { title: string; size: number; onPick: (n: number) => void }) {\n  return button(props.title, () => props.onPick(props.size))\n}\nexport const probe = el(\n  'div',\n  {},\n"
     +("  child({ title: 'a', size: 1, onPick: pick }),\n"*2+"  el('i', { onclick: () => pick(1) }),\n  child({ title: 'a', size: 1, onPick: pick }),\n  items.map((item) => el('b', {}, item.title)),\n" if good else
       "  child({ title: 5, size: 1, onPick: pick }),\n  child({ title: 'a', onPick: pick }),\n  el('i', { onclick: () => pik(1) }),\n  child({ title: 'a', size: 1, onPick: pickText }),\n  items.map((item) => el('b', {}, item.titel)),\n")
     +"  el('i', { onclick: () => pickText('a') }),\n)\n"}
def one(v):
    app=E+v+'/app' if os.path.exists(E+v+'/app') else H+f'runs/{v}/app'
    T=H+f'quality/types/{v}'; shutil.rmtree(T,ignore_errors=True) if os.path.exists(T) else None
    shutil.copytree(app,T,ignore=shutil.ignore_patterns('node_modules','.git','dist','test-results','coverage'))
    os.symlink(E+v+'/project/node_modules',T+'/node_modules')
    f=v.split('-')[0] if v.endswith('-first') else 'plain' if v=='main' else 'vue'
    mk={'react':lambda g:jsx(g,'react'),'solid':lambda g:jsx(g,'solid'),'vue':vue,'svelte':svelte,'angular':angular,'plain':plain}[f]
    out=[]
    for good in (True,False):
        for n,s in mk(good).items(): open(T+'/src/app/'+n,'w').write(s)
        cfg=T+'/tsconfig.app.json'; s=open(cfg).read(); s=re.sub(r'"tsBuildInfoFile": "[^"]*"','"tsBuildInfoFile": "./probe.tsbuildinfo"',s); open(cfg,'w').write(s)
        if os.path.exists(T+'/probe.tsbuildinfo'): os.remove(T+'/probe.tsbuildinfo')
        r=subprocess.run(['npx','tsc','-p','tsconfig.app.json','--runExternalCode'],cwd=T,capture_output=True,text=True).stdout
        out.append(sorted(set(re.findall(r'^(src/app/\S+?)[(:](\d+)[,:]\d+\)?[^\n]*?(error TS\d+[^\n]{0,90})',r,re.M))))
        if good and out[0]: break
    return v,out,r[-300:]
os.makedirs(H+'quality/types',exist_ok=True); res={}
for v,o,r in ThreadPoolExecutor(5).map(one,sorted(os.listdir(E))):
    if o[0]: print(v,'PROBE ITSELF HAS ERRORS',o[0]); continue
    lines={(f,l) for f,l,_ in o[1]}; res[v]=len(lines); print(f'{v:14} found {len(lines)} of 5',sorted(int(l) for _,l in lines))
json.dump(res,open('types.json','w'))

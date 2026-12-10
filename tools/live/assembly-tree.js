import {pickRange} from './history-state.js';
// Copyright (C) 2026 Admix Pty. Ltd.
// SPDX-License-Identifier: MIT OR Apache-2.0
// Tree icons, grouping and row controls adapted from Golf example pages:
// oss/golf_live/crates/golf_guidance/templates/skills/golf-examples/shared/page.js
// The Live adapter supplies visibility and history-selection callbacks.

/** The assembly tree's icons, drawn in the text colour. */
const TREE_ICONS = {
  assembly:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5l6-3 6 3-6 3zM2 8.2l6 3 6-3M2 11.4l6 3 6-3"/></svg>',
  part: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l5.5 3v7L8 14.5l-5.5-3v-7zM2.5 4.5L8 7.5l5.5-3M8 7.5v7"/></svg>',
  shown:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.6-4.5 7-4.5S15 8 15 8s-2.6 4.5-7 4.5S1 8 1 8z"/><circle cx="8" cy="8" r="2"/></svg>',
  hidden:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.6-4.5 7-4.5S15 8 15 8s-2.6 4.5-7 4.5S1 8 1 8zM2 14L14 2"/></svg>',
  isolate:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="1.6"/></svg>',
};
const DIFF_ROLES = [
  ['removed', 'Removed'],
  ['added', 'Added'],
  ['common', 'Both'],
];

/**
 * The assembly tree's rows for `instances` (each with `name`, `groups`, the outermost first, and
 * `body`): a row for each revision in `parts` (`before`, `after`) named by `label`, a row for the
 * diff's `regions` by role, then the other instances. Inside a row, the instances nest by their
 * groupRefs within their model in the order first shown, and copies of one body in one occurrence are one row with a
 * `count`. Each row has `name`, `kind` (`assembly` or `part`), `instances` (all under it) and,
 * for an assembly, `children`. With `together`, both revisions and every region of the diff are
 * one part row of that name instead, as drawings of one part.
 */
export function treeItems(instances, { parts = {}, regions = {}, label = (name) => name, together } = {}) {
  const used = new Set();
  if (together) {
    const names = new Set([parts.before, parts.after, ...Object.values(regions).flat()].filter(Boolean));
    const members = instances.filter((i) => names.has(i.name) || names.has(i.groups?.[0]));
    members.forEach((i) => used.add(i));
    const rest = treeItems(
      instances.filter((i) => !used.has(i)),
      { label },
    );
    return members.length ? [{ name: together, kind: 'part', count: 1, instances: members }, ...rest] : rest;
  }
  const leaf = (copies) => ({
    name: copies.length > 1 ? copies[0].name.replace(/_\d+$/, '') : copies[0].name,
    kind: 'part',
    count: copies.length,
    instances: copies,
  });
  const nest = (list, depth) => {
    const items = [];
    const byGroup = new Map();
    const byBody = new Map();
    for (const instance of list) {
      const group = instance.groups?.[depth];
      if (group !== undefined) {
        const ref = JSON.stringify([instance.model?.name ?? '', instance.groupRefs?.[depth] ?? group]);
        if (!byGroup.has(ref)) {
          byGroup.set(ref, []);
          items.push({ group, ref });
        }
        byGroup.get(ref).push(instance);
      } else if (instance.body !== undefined && byBody.has(JSON.stringify([instance.model?.name ?? '', instance.body]))) {
        byBody.get(JSON.stringify([instance.model?.name ?? '', instance.body])).push(instance);
      } else {
        const copies = [instance];
        if (instance.body !== undefined) byBody.set(JSON.stringify([instance.model?.name ?? '', instance.body]), copies);
        items.push({ copies });
      }
    }
    return items.map((item) =>
      item.group !== undefined
        ? assembly(item.group, nest(byGroup.get(item.ref), depth + 1), item.ref)
        : leaf(item.copies),
    );
  };
  const assembly = (name, children, ref) => ({
    name,
    ref,
    kind: 'assembly',
    instances: children.flatMap((c) => c.instances),
    children,
  });
  const rows = [];
  for (const name of [...new Set([parts.before, parts.after])].filter(Boolean)) {
    const members = instances.filter((i) => !used.has(i) && (i.name === name || i.groups?.[0] === name));
    members.forEach((i) => used.add(i));
    if (members.length === 1 && members[0].name === name) rows.push({ ...leaf(members), name: label(name) });
    else if (members.length) rows.push(assembly(label(name), nest(members, 1)));
  }
  const roles = DIFF_ROLES.map(([role, title]) => {
    const names = new Set(regions[role] ?? []);
    const members = instances.filter((i) => names.has(i.name));
    members.forEach((i) => used.add(i));
    return members.length
      ? assembly(
          title,
          members.map((i, n) => ({ ...leaf([i]), name: `${title} ${n + 1}` })),
        )
      : null;
  }).filter(Boolean);
  if (roles.length) rows.push(assembly('Diff', roles));
  rows.push(...nest(instances.filter((i) => !used.has(i)), 0));
  return rows;
}

// Transfers split disconnected solids into numbered bodies. An explicitly
// recorded part name wins over the export suffix convention.
export function owningPart(name, recordedNames) {
  if (recordedNames.has(name)) return name;
  const base=name.replace(/_[2-9]\d*$|_1\d+$/, '');
  return recordedNames.has(base) ? base : name;
}
export function withBodyCounts(parts, instanceNames) {
  const recorded=new Set(parts.map(part=>part.name));
  const counts=new Map();
  for(const name of instanceNames){const owner=owningPart(name,recorded);counts.set(owner,(counts.get(owner)||0)+1);}
  return [...parts.map(part=>({...part,count:counts.get(part.name)||1})),
    ...[...counts].filter(([name])=>!recorded.has(name)).map(([name,count])=>({name,count,assembly:'Assembly'}))];
}

export function createAssemblyTree(root, {isVisible, setVisible, onSelect}) {
  root.classList.add('parts-tree');root.setAttribute('aria-label','Assembly tree');
  const list=document.createElement('ul');list.setAttribute('role','tree');list.setAttribute('aria-multiselectable','true');
  const showAll=document.createElement('button');showAll.type='button';showAll.className='parts-tree-all';showAll.textContent='Show all parts';
  root.replaceChildren(list,showAll);
  let items=[],everything=[],selectedRows=new Set(),anchor,isolated=null,visibleRows=[];
  const open=new Map([['assembly-root',true]]);
  const names=item=>item.instances.map(i=>i.name);
  const key=item=>item.ref ?? JSON.stringify(names(item));
  const selectedNames=()=>[...new Set(visibleAndCollapsed(items).filter(item=>selectedRows.has(key(item))).flatMap(names))];
  function visibleAndCollapsed(rows){return rows.flatMap(item=>[item,...visibleAndCollapsed(item.children||[])]);}
  const icon=name=>{const span=document.createElement('span');span.className='parts-tree-icon';span.innerHTML=TREE_ICONS[name];return span;};
  function tool(name,label,pressed,action){
    const b=document.createElement('button');b.type='button';b.className='parts-tree-tool';b.setAttribute('aria-label',label);b.title=label;b.setAttribute('aria-pressed',String(pressed));b.innerHTML=TREE_ICONS[name];
    b.addEventListener('click',event=>{event.stopPropagation();action();draw();});return b;
  }
  function pick(item,path,event={}) {
    const id=key(item);
    selectedRows=pickRange(visibleRows.map(key),selectedRows,anchor,id,event);
    if(!event.shiftKey)anchor=id;
    const selected=selectedNames();
    onSelect(selected,selectedRows.size===1?item.name.split('.').at(-1):`${selectedRows.size} selected`,selectedRows.size===1?path:[]);
    draw();root.querySelector(`[data-row-key="${CSS.escape(id)}"] .parts-tree-name`)?.focus({preventScroll:true});
  }
  function row(item,path){
    const id=key(item),members=names(item),label=item.kind==='part'?item.name.split('.').at(-1):item.name;
    const step={id,label,names:members}, nextPath=[...path,step];
    const li=document.createElement('li');li.setAttribute('role','treeitem');li.setAttribute('aria-selected',String(selectedRows.has(id)));
    const line=document.createElement('div');line.className='parts-tree-row';line.dataset.rowKey=id;
    const hidden=!members.some(isVisible);line.dataset.hidden=String(hidden);
    if(selectedRows.has(id))line.setAttribute('aria-current','true');
    const toggle=document.createElement('button');toggle.type='button';toggle.className='parts-tree-toggle';
    const expanded=open.get(id) ?? item.children?.length<=12;
    if(item.children?.length){
      li.setAttribute('aria-expanded',String(expanded));toggle.textContent=expanded?'▾':'▸';toggle.setAttribute('aria-label',`${expanded?'Collapse':'Expand'} ${label}`);
      toggle.addEventListener('click',()=>{open.set(id,!expanded);draw();});
    }else toggle.disabled=true;
    const name=document.createElement('button');name.type='button';name.className='parts-tree-name';name.textContent=label;name.title=`Select ${item.name}`;
    if(item.kind==='part')name.dataset.part=members[0];
    if(item.count>1){const count=document.createElement('span');count.className='parts-tree-count';count.textContent=`×${item.count}`;name.append(count);}
    name.addEventListener('click',event=>pick(item,nextPath,event));
    name.addEventListener('keydown',event=>{
      if(event.key.toLowerCase()==='v'){event.preventDefault();const target=selectedRows.has(id)?selectedNames():members;setVisible(target,!target.some(isVisible));draw();return;}
      if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();if(item.children?.length){open.set(id,event.key==='ArrowRight');draw();}return;}
      const index=visibleRows.findIndex(row=>key(row)===id);
      const next=event.key==='ArrowDown'?index+1:event.key==='ArrowUp'?index-1:event.key==='Home'?0:event.key==='End'?visibleRows.length-1:-1;
      if(next>=0 && next<visibleRows.length){event.preventDefault();const target=visibleRows[next];root.querySelector(`[data-row-key="${CSS.escape(key(target))}"] .parts-tree-name`)?.focus();}
    });
    line.append(toggle,icon(item.kind),name,
      tool(hidden?'hidden':'shown',`${hidden?'Show':'Hide'} ${label}`,hidden,()=>{const target=selectedRows.has(id)?selectedNames():members;setVisible(target,!target.some(isVisible));isolated=null;}),
      tool('isolate',isolated?.id===id?`Restore visibility before ${label}`:`Isolate ${label}`,isolated?.id===id,()=>{
        if(isolated?.id===id){const saved=isolated.visible;setVisible(everything,false);setVisible(saved,true);isolated=null;}
        else {const target=selectedRows.has(id)?selectedNames():members;isolated={id,visible:everything.filter(isVisible)};setVisible(everything,false);setVisible(target,true);}
      }));
    li.append(line);
    if(item.children?.length && expanded){const children=document.createElement('ul');children.setAttribute('role','group');children.append(...item.children.map(child=>row(child,nextPath)));li.append(children);}
    return li;
  }
  function draw(){
    visibleRows=[];function visit(rows){for(const item of rows){visibleRows.push(item);if(item.children && (open.get(key(item)) ?? item.children.length<=12))visit(item.children);}}visit(items);
    list.replaceChildren(...items.map(item=>row(item,[])));showAll.hidden=!everything.some(n=>!isVisible(n));
  }
  showAll.addEventListener('click',()=>{setVisible(everything,true);isolated=null;draw();});
  return {update(parts,allParts=parts){
    const instances=parts.map(part=>({name:part.name,groups:[part.assembly || 'Assembly',...part.name.split('.').slice(0,-1)]}));
    const children=treeItems(instances), counts=new Map(parts.map(part=>[part.name,part.count||1]));
    function countBodies(rows){for(const row of rows){if(row.children)countBodies(row.children);else row.count=row.instances.reduce((sum,i)=>sum+counts.get(i.name),0);}}countBodies(children);
    items=[{name:'Router',ref:'assembly-root',kind:'assembly',instances:allParts.map(part=>({name:part.name})),children}];
    everything=allParts.map(p=>p.name);draw();
  },clearSelection(){selectedRows.clear();draw();},refresh:draw};
}

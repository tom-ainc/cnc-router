// Selection and the read-only history marker are independent, as in Solidcraft.
export function pickRange(order, selected, anchor, item, {shiftKey=false,ctrlKey=false,metaKey=false}={}) {
  const add=ctrlKey || metaKey, next=add ? new Set(selected) : new Set();
  const from=order.indexOf(anchor), to=order.indexOf(item);
  if(shiftKey && from>=0 && to>=0) {
    for(const id of order.slice(Math.min(from,to),Math.max(from,to)+1))next.add(id);
  } else if(add && next.has(item))next.delete(item);else next.add(item);
  return next;
}
// Keep every live branch before a boolean joins it, rather than just the last
// tool created. Completed parts stay in the original model; only unfinished
// parts need recorded geometry. A shared branch is loaded once.
export function historyFrame(features, parts, marker, scopedNames=null) {
  const byId=new Map(features.map(f=>[f.id,f])), replacedNames=[], results=new Map();
  const scope=scopedNames?.size ? parts.filter(p=>scopedNames.has(p.name)) : parts;
  for(const part of scope) {
    if(part.feature == null || part.feature<=marker)continue;
    replacedNames.push(part.name);
    const visited=new Set(),pending=[part.feature],available=[];
    while(pending.length){const id=pending.pop();if(visited.has(id))continue;visited.add(id);const f=byId.get(id);if(!f)continue;pending.push(...f.parents);if(id<=marker && f.geometry && f.status==='complete')available.push(f);}
    const consumed=new Set();
    for(const f of available)for(const parent of f.parents)consumed.add(parent);
    for(const f of available)if(!consumed.has(f.id)){
      if(!results.has(f.geometry))results.set(f.geometry,{...f,owners:[]});
      results.get(f.geometry).owners.push(part.name);
    }
  }
  return {mode:'history',results:[...results.values()],inputs:[],replacedNames};
}
// A scoped slot is before its next displayed feature, or after its last one.
// Hidden/out-of-scope steps retain their real positions in the global history.
export function markerAtSlot(features, slot, lastId) {
  if(!features.length)return null;
  const cutoff=slot<features.length ? features[Math.max(0,slot)].id-1 : features.at(-1).id;
  return cutoff>=lastId ? null : cutoff;
}

const faceIdentity = id => id.replace(/v\d+(?=\))/, '');
// Operation comparison stays in the native viewer, including depth-tested sketch grids.
export function instances(model) {
  const result = [];
  function walk(node) { for (const child of node.children || []) { if (typeof child.faces === 'function') result.push(child); walk(child); } }
  walk(model); return result;
}
export function sketchGrid(plane) {
  const [lo, hi] = plane.bounds, span = Math.max(hi[0]-lo[0], hi[1]-lo[1], 1);
  const raw = span / 10, magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1,2,5,10].map(n => n*magnitude).find(n => n >= raw);
  const low = lo.map(v => Math.floor((v-span*.15)/step)*step);
  const high = hi.map(v => Math.ceil((v+span*.15)/step)*step);
  const point = (x,y) => plane.origin.map((v,i) => v + x*plane.x[i] + y*plane.y[i]);
  const style = {color:'#7892a8', opacity:.22, width:1, depth:'normal'};
  const shapes = [{type:'polygon', points:[point(...low),point(high[0],low[1]),point(...high),point(low[0],high[1])],style:{...style,opacity:.045}}];
  for(let x=low[0];x<=high[0]+step*.01;x+=step) shapes.push({type:'line',points:[point(x,low[1]),point(x,high[1])],style});
  for(let y=low[1];y<=high[1]+step*.01;y+=step) shapes.push({type:'line',points:[point(low[0],y),point(high[0],y)],style});
  return shapes;
}
export function createFeaturePreview({ viewer, onChange = () => {}, fetchFile = fetch }) {
  let serial = 0, active = false, models = [], contextNames = new Set();
  const remove = model => { model.hidden = true; return model.remove().catch(console.warn); };
  function clear() {
    serial++; active = false; contextNames = new Set();
    for (const model of models) remove(model);
    models = []; viewer.setOverlay?.('feature-sketch-grid',null); onChange();
  }
  return {
    get active() { return active; }, get contextNames() { return contextNames; }, clear,
    async show(request) {
      clear(); const ticket = serial;
      // File arrays remain supported for older callers and saved histories.
      const spec = Array.isArray(request) ? {inputs:request.map(geometry=>({geometry})), mode:'inputs'} : request;
      const nodes = spec.mode === 'inputs' ? spec.inputs : [spec.feature,...spec.inputs,...(spec.context?[spec.context]:[])];
      const files = [...new Set(nodes.filter(Boolean).map(node=>node.geometry).filter(Boolean))];
      if (!files.length) return;
      active = true; contextNames = new Set(spec.contextNames || []); onChange();
      const loaded = new Map(), grids = [];
      try {
        for (const file of files) {
          const response = await fetchFile(`./router-preview/${encodeURIComponent(file)}`, { cache: 'force-cache' });
          if (!response.ok) throw Error(`Operation geometry: HTTP ${response.status}`);
          const bytes = await response.arrayBuffer();
          if (ticket !== serial) return;
          const model = await viewer.load(new File([bytes], 'operation.golf-transfer'));
          if (ticket !== serial) { await remove(model); return; }
          models.push(model); model.hidden = true;
          const metadataResponse = await fetchFile(`./router-preview/${encodeURIComponent(file.replace(/\.js$/,'.meta.js'))}`, {cache:'force-cache'});
          const metadata = metadataResponse.ok ? (await metadataResponse.json()).map(item=>({...item,faces:Object.fromEntries(Object.entries(item.faces || {}).map(([id,key])=>[faceIdentity(id),key]))})) : [];
          if (ticket !== serial) return;
          loaded.set(file,{model, metadata, parts:instances(model)});
        }
        function style(entry, style) { if(entry){entry.model.style(style);for(const part of entry.parts)part.style(style);} }
        function sketch(entry, faint=false) {
          if (!entry) return false;
          const planes = entry.metadata.flatMap(m=>m.planes || []);
          if (!planes.length) return false;
          entry.model.hidden = false;
          style(entry,{color:'#2177b5',opacity:faint ? .45 : 1,strokeWidth:2});
          for(const part of entry.parts) {
            part.faces(part.faceIds).style({visible:false});
            part.edges(part.edgeIds).style({visible:true,color:'#2177b5',opacity:faint ? .45 : 1,strokeWidth:2});
          }
          for(const plane of planes) grids.push(...sketchGrid(plane));
          return true;
        }
        if(spec.mode === 'inputs') {
          for(const entry of loaded.values()) {entry.model.hidden=false; if(!sketch(entry))style(entry,{color:'#a5adb5',opacity:1});}
        } else {
          const result = loaded.get(spec.feature?.geometry);
          const inputs = spec.inputs.map(node=>loaded.get(node.geometry)).filter(Boolean);
          const before = inputs.find(entry=>!entry.metadata.some(m=>m.planes?.length));
          const context = loaded.get(spec.context?.geometry);
          if(sketch(result)) {
            const background = before || context;
            if(background && background !== result){background.model.hidden=false;style(background,{color:'#a5adb5',opacity:.35});}
          } else if(result) {
            result.model.hidden=false; style(result,{color:'#a5adb5',opacity:1});
            const op = spec.feature.operation || '';
            const cut = /hole|difference|cut|shell|intersection|intersect/.test(op);
            const transform = /placed_at|move_by|mirror|scaled|align/.test(op);
            const accent = cut ? '#da7b24' : '#209c74';
            const oldFaces = new Set(before?.metadata.flatMap(m=>Object.values(m.faces || {})) || []);
            const identity = faceIdentity;
            const oldIds = new Set(before?.parts.flatMap(part=>part.faceIds.map(identity)) || []);
            const newIds = new Set(result.parts.flatMap(part=>part.faceIds.map(identity)));
            const newFaces = new Set(result.metadata.flatMap(m=>Object.values(m.faces || {})));
            for(const [i,part] of result.parts.entries()) {
              const faces = result.metadata[i]?.faces || {};
              const changed = part.faceIds.filter(id=>transform || (!oldFaces.has(faces[identity(id)]) && (!cut || !oldIds.has(identity(id)))));
              if(changed.length)part.faces(changed).style({color:accent,opacity:1});
            }
            if(!before && !result.metadata.length)style(result,{color:accent,opacity:1});
            if(before && before!==result) {
              before.model.hidden=true;
              style(before,{visible:false,color:'#da7b24',opacity:.22,surface:transform?'edges':'shaded',pickable:false});
              for(const [i,part] of before.parts.entries()) {
                const faces=before.metadata[i]?.faces || {};
                const removed=part.faceIds.filter(id=>transform || (!newFaces.has(faces[identity(id)]) && (!cut || !newIds.has(identity(id)))));
                if(removed.length){before.model.hidden=false;part.faces(removed).style({visible:true});}
              }
            }
            for(const input of inputs)if(input!==result)sketch(input,true);
          }
        }
        viewer.setOverlay?.('feature-sketch-grid',grids.length?grids:null);
        const boxes = models.filter(model=>!model.hidden && typeof model.bounds === 'function').map(model=>model.bounds());
        if(boxes.length) {
          const min = [0,1,2].map(i=>Math.min(...boxes.map(box=>box.min[i])));
          const max = [0,1,2].map(i=>Math.max(...boxes.map(box=>box.max[i])));
          viewer.camera.fit({bounds:()=>({min,max})});
        } else viewer.camera.fit();
      } catch (error) {
        if (ticket !== serial) return;
        clear(); throw error;
      }
    },
  };
}

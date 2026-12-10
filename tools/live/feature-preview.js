import {createCameraMotion,cameraState} from './camera-motion.js';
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
export function createFeaturePreview({ viewer, onChange = () => {}, fetchFile = fetch, isVisible = () => true }) {
  const motion=createCameraMotion(viewer);
  let serial = 0, active = false, models = [], contextNames = new Set();
  const staged=new Set(), framingCache=new Map();
  let currentSpec, displayed = [], gridLayers = [], savedCamera, savedGrid;
  function refreshVisibility(){
    const visible=isVisible(currentSpec);
    for(const entry of displayed)entry.model.hidden=entry.hidden || !(entry.owners ? isVisible({...currentSpec,visibilityNames:entry.owners}) : visible);
    const shapes=gridLayers.filter(layer=>layer.owners ? isVisible({...currentSpec,visibilityNames:layer.owners}) : visible).flatMap(layer=>layer.shapes);
    viewer.setOverlay?.('feature-sketch-grid',shapes.length ? shapes : null);
  }
  const remove = model => { model.hidden = true; return model.remove().catch(console.warn); };
  function clear({restoreCamera=true}={}) {
    serial++;for(const model of staged)remove(model);staged.clear(); active = false; contextNames = new Set();
    for (const model of models) remove(model);
    models = []; displayed=[]; gridLayers=[]; viewer.setOverlay?.('feature-sketch-grid',null); onChange();
    if(savedGrid!==undefined){viewer.grid=savedGrid;savedGrid=undefined;}
    if(restoreCamera && savedCamera){const camera=savedCamera;savedCamera=undefined;motion.move(camera);}
  }
  return {
    get active() { return active; }, get isolated() {return active && currentSpec?.isolate===true;}, get contextNames() { return contextNames; }, get replacedNames(){return new Set(currentSpec?.replacedNames || []);}, clear, refreshVisibility,
    fit({home=false}={}){
      const state=viewer.camera.fittedState?.();if(!state)return;
      const destination=viewer.camera.clone();
      if(home)destination.setView('iso',{fit:false});
      destination.setState({...state,...(home?{direction:destination.direction,up:destination.up.toArray()}:{})},state.height);
      return motion.move(destination);
    },
    dispose(){clear();motion.dispose();},
    async show(request) {
      if(Number.isFinite(viewer.camera.height))viewer.camera.set({height:viewer.camera.height});
      // Keep one return-camera checkpoint for the entire inspection session.
      // Switching operations starts from the current (possibly mid-animation)
      // view, not from the checkpoint that Done will eventually restore.
      const spec = Array.isArray(request) ? {inputs:request.map(geometry=>({geometry})), mode:'inputs'} : request;
      const switching=spec.isolate && currentSpec?.isolate && active;
      if(switching || spec.frame)motion.stop();
      const ticket=++serial;
      for(const model of staged)remove(model);staged.clear();
      // Keep the committed frame until the next frame is ready. Native imports
      // are staged hidden so a slow import never blanks the current operation.
      if(spec.isolate && spec.frame && !savedCamera)savedCamera=viewer.camera.clone?.();
      const nodes = spec.mode === 'history' ? spec.results : spec.mode === 'inputs' ? spec.inputs : [spec.feature,...spec.inputs,...(spec.context?[spec.context]:[])];
      const files = [...new Set(nodes.filter(Boolean).map(node=>node.geometry).filter(Boolean))];
      if (!files.length && spec.mode !== 'history') return;
      const loaded = new Map(),layers=[];
      let frameStarted=false,framing=Promise.resolve(),committed=false,hideGround=false;
      function startFrame(result){
        if(!spec.frame || frameStarted || ticket!==serial || !result?.bounds)return;
        frameStarted=true;
        const bounds=result.bounds;
        const destination=viewer.camera.fittedState ? viewer.camera.clone() : viewer.camera;
        const plane=result.metadata.flatMap(item=>item.planes||[])[0];
        if(plane){
          const centre=bounds.min.map((v,i)=>(v+bounds.max[i])/2);
          const a=plane.x,b=plane.y,normal=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
          destination.set({target:centre,position:centre.map((v,i)=>v+normal[i]*100),up:plane.y});
        }else destination.setView?.('iso',{fit:false});
        if(destination!==viewer.camera){
          const fit=viewer.camera.fittedState({bounds:()=>bounds});
          destination.setState({...cameraState(destination),target:fit.target,height:fit.height,...(fit.distance?{distance:fit.distance}:{})},fit.height);
          framing=motion.move(destination);
        }else viewer.camera.fit({bounds:()=>bounds});
      }
      function commit(){
        if(ticket!==serial)return;
        const next=[...loaded.values()].map(entry=>entry.model);
        for(const model of models)if(!next.includes(model))remove(model);
        models=next;models.forEach(model=>staged.delete(model));
        currentSpec=spec;active=true;contextNames=new Set(spec.contextNames||[]);
        gridLayers=[...layers];
        if(hideGround && typeof viewer.grid==='boolean'){if(savedGrid===undefined)savedGrid=viewer.grid;viewer.grid=false;}
        else if(savedGrid!==undefined){viewer.grid=savedGrid;savedGrid=undefined;}
        displayed=[...loaded.entries()].map(([file,entry])=>({model:entry.model,hidden:entry.model.hidden,owners:spec.results?.find(node=>node.geometry===file)?.owners}));
        refreshVisibility();onChange();committed=true;
      }
      const metadataFor=async file=>{
        const response=await fetchFile(`./router-preview/objects/${encodeURIComponent(file.replace(/\.(golf-transfer|json)$/,'.meta.json'))}`,{cache:'force-cache'});
        return response.ok ? (await response.json()).map(item=>({...item,faces:Object.fromEntries(Object.entries(item.faces||{}).map(([id,key])=>[faceIdentity(id),key]))})) : [];
      };
      const prepare=async file=>{
        // Fetch metadata and transfers together, and start all input fetches
        // without making the result wait for their native imports.
        const metadataPromise=metadataFor(file).catch(()=>[]);
        const metadataFrame=metadataPromise.then(metadata=>{
          if(file!==spec.feature?.geometry || ticket!==serial)return;
          const boxes=metadata.map(item=>item.bounds).filter(box=>box?.min?.every(Number.isFinite)&&box?.max?.every(Number.isFinite));
          if(boxes.length===metadata.length && boxes.length)startFrame({metadata,bounds:{min:[0,1,2].map(i=>Math.min(...boxes.map(b=>b.min[i]))),max:[0,1,2].map(i=>Math.max(...boxes.map(b=>b.max[i])))}});
        });
        const response=await fetchFile(`./router-preview/objects/${encodeURIComponent(file)}`,{cache:'force-cache'});
        if(!response.ok)throw Error(`Operation geometry: HTTP ${response.status}`);
        const [bytes,metadata]=await Promise.all([response.arrayBuffer(),metadataPromise,metadataFrame]);
        if(file.startsWith('chain-')){
          const chain=JSON.parse(new TextDecoder().decode(bytes));
          const valid=name=>typeof name==='string' && /^[a-z]+-[a-f0-9]+\.(golf-transfer|json)$/.test(name);
          if(chain.format!=='golf-history-chain-v1' || !valid(chain.base) || !Array.isArray(chain.changes) || chain.changes.length>8 || !chain.changes.every(valid))throw Error('Invalid operation replay chain');
          const payloads=await Promise.all([chain.base,...chain.changes].map(async name=>{
            const response=await fetchFile(`./router-preview/objects/${encodeURIComponent(name)}`,{cache:'force-cache'});
            if(!response.ok)throw Error(`Operation replay: HTTP ${response.status}`);
            return response.arrayBuffer();
          }));
          return {bytes:payloads[0],changes:payloads.slice(1),metadata};
        }
        return {bytes,changes:[],metadata};
      };
      // Settle every started request, including requests superseded by another
      // click, so an abandoned input cannot produce an unhandled rejection.
      const prepared=new Map(files.map(file=>[file,prepare(file).then(value=>({value}),error=>({error}))]));
      try {
        startFrame(framingCache.get(spec.feature?.geometry));
        for(const file of files){
          const {value,error}=await prepared.get(file);
          if(ticket!==serial)return;
          if(error)throw error;
          const {bytes,changes,metadata}=value;
          const model=await viewer.load(new File([bytes],'operation.golf-transfer'));
          if(ticket!==serial){await remove(model);return;}
          model.hidden=true;staged.add(model);
          for(const change of changes){
            await model.applyChange(change);
            if(ticket!==serial){staged.delete(model);await remove(model);return;}
          }
          model.hidden=false;
          const bounds=typeof model.bounds==='function'?model.bounds():null;
          model.hidden=true;
          const entry={model,metadata,bounds,parts:instances(model)};loaded.set(file,entry);
          if(bounds){framingCache.delete(file);framingCache.set(file,{bounds,metadata});while(framingCache.size>64)framingCache.delete(framingCache.keys().next().value);}
          if(file===spec.feature?.geometry){
            startFrame(entry);
            if(spec.isolate){
              if(!sketch(entry)){entry.model.hidden=false;style(entry,{color:'#a5adb5',opacity:1});}
              commit();
            }
          }
        }
        layers.length=0;
        function style(entry, style) { if(entry){entry.model.style(style);for(const part of entry.parts)part.style(style);} }
        function sketch(entry, faint=false) {
          if (!entry) return false;
          const planes = entry.metadata.flatMap(m=>m.planes || []);
          if (!planes.length) return false;
          if((spec.mode==='history'||spec.mode==='inputs'||entry===loaded.get(spec.feature?.geometry)) && typeof viewer.grid==='boolean'){
            hideGround=true;
          }
          entry.model.hidden = false;
          style(entry,{color:'#2177b5',opacity:faint ? .45 : 1,strokeWidth:2});
          for(const part of entry.parts) {
            part.faces(part.faceIds).style({visible:false});
            part.edges(part.edgeIds).style({visible:true,color:'#2177b5',opacity:faint ? .45 : 1,strokeWidth:2});
          }
          const shapes=planes.flatMap(sketchGrid);
          const file=[...loaded].find(([,value])=>value===entry)?.[0];
          layers.push({shapes,owners:spec.results?.find(node=>node.geometry===file)?.owners});
          return true;
        }
        if(spec.mode === 'history') {
          for(const entry of loaded.values()){entry.model.hidden=false;if(!sketch(entry))style(entry,{color:'#a5adb5',opacity:1});}
        } else if(spec.mode === 'inputs') {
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
            const cut = spec.feature.parameters?.operation==='cut' || /hole|difference|cut|shell|intersection|intersect/.test(op);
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
        commit();
        await framing;
      } catch (error) {
        if (ticket !== serial) return;
        for(const model of staged)remove(model);staged.clear();
        // A failed comparison input can leave the already displayed result in
        // place; a failed replacement leaves the previous committed frame.
        if(!committed)await framing;
        throw error;
      }
    },
  };
}

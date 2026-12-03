const assert=require('node:assert/strict'), fs=require('node:fs');
(async()=>{
 const {createFeaturePreview,sketchGrid}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/feature-preview.js')).toString('base64'));
 const plane={origin:[10,20,30],x:[0,1,0],y:[0,0,1],bounds:[[-5,-5],[5,5]]};
 const grid=sketchGrid(plane);
 assert(grid.length>10 && grid.length<50);
 for(const item of grid)for(const p of item.points)assert.equal(p[0],10);
 const applied=[];
 function model(ids) {
  const part={style(){},children:[],faceIds:ids,edgeIds:['edge'], faces(ids){return{style(value){applied.push({ids,value});}}},edges(){return{style(value){applied.push({edges:true,value});}}}};
  return {children:[part],style(){},async remove(){}};
 }
 const meta={
  'after.meta.js':[{faces:{'Face(1v3)':'trimmed','Face(2v1)':'hole'},planes:[]}],
  'before.meta.js':[{faces:{'Face(1v1)':'original'},planes:[]}],
  'sketch.meta.js':[{faces:{'Face(1v1)':'profile'},planes:[plane]}],
 };
 let overlays;
 const viewer={camera:{fit(){}},setOverlay(name,value){overlays=value;},async load(file){
  const key=await file.text();return model(key==='after.js'?['Face(1v3)','Face(2v1)']:['Face(1v1)']);
 }};
 const fetchFile=async url=>{const name=url.split('/').at(-1);return{ok:true,json:async()=>meta[name],arrayBuffer:async()=>Buffer.from(name)}};
 const preview=createFeaturePreview({viewer,fetchFile});
 await preview.show({feature:{operation:'Part.hole',geometry:'after.js'},inputs:[{geometry:'before.js'}],mode:'result',contextNames:['earlier.frame']});
 assert(preview.contextNames.has('earlier.frame'));
 assert(applied.some(x=>x.value.color==='#da7b24' && x.ids.length===1 && x.ids[0]==='Face(2v1)'));
 assert(!applied.some(x=>x.value.color==='#da7b24' && x.ids.includes('Face(1v3)')),'A trimmed existing plane should stay grey');
 applied.length=0;
 meta['after.meta.js'][0].faces['Face(1v3)']='original';
 await preview.show({feature:{operation:'Part.fillet',geometry:'after.js'},inputs:[{geometry:'before.js'}],mode:'result'});
 assert(applied.some(x=>x.value.color==='#209c74' && x.ids.length===1 && x.ids[0]==='Face(2v1)'));
 applied.length=0;
 await preview.show({feature:{operation:'Sketch.rectangle',geometry:'sketch.js'},inputs:[],mode:'result'});
 assert(applied.some(x=>x.value.visible===false && x.ids.includes('Face(1v1)')));
 assert(applied.some(x=>x.edges && x.value.visible===true));
 assert(overlays.length>10);preview.clear();assert.equal(overlays,null);
 console.log('PASS: changed faces, retained faces, unfilled sketches and rotated depth-tested grids');
})();

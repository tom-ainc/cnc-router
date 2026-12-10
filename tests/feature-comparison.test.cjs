const assert=require('node:assert/strict'), fs=require('node:fs');
(async()=>{
 const motionUrl='data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/camera-motion.js')).toString('base64');
 const {createFeaturePreview,sketchGrid}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/feature-preview.js','utf8').replace('./camera-motion.js',motionUrl)).toString('base64'));
 const plane={origin:[10,20,30],x:[0,1,0],y:[0,0,1],bounds:[[-5,-5],[5,5]]};
 const grid=sketchGrid(plane);
 assert(grid.length>10 && grid.length<50);
 for(const item of grid)for(const p of item.points)assert.equal(p[0],10);
 const applied=[];
 function model(ids, bounds) {
  const part={style(){},children:[],faceIds:ids,edgeIds:['edge'], faces(ids){return{style(value){applied.push({ids,value});}}},edges(){return{style(value){applied.push({edges:true,value});}}}};
  return {children:[part],style(value){this.hiddenByStyle=value.visible===false;},bounds(){return this.hidden || this.hiddenByStyle ? null : bounds;},async remove(){}};
 }
 const meta={
  'after.meta.json':[{faces:{'Face(1v3)':'trimmed','Face(2v1)':'hole'},planes:[]}],
  'before.meta.json':[{faces:{'Face(1v1)':'original'},planes:[]}],
  'sketch.meta.json':[{faces:{'Face(1v1)':'profile'},planes:[plane]}],
 };
 let overlays, fitted, orientation;
 const viewer={grid:true,camera:{set(value){orientation=value;},fit(target){fitted=target?.bounds();}},setOverlay(name,value){overlays=value;},async load(file){
  const key=await file.text();return model(key==='after.golf-transfer'?['Face(1v3)','Face(2v1)']:['Face(1v1)'], key==='after.golf-transfer'?{min:[100,200,300],max:[110,210,310]}:{min:[0,0,0],max:[10,10,10]});
 }};
 const fetchFile=async url=>{const name=url.split('/').at(-1);return{ok:true,json:async()=>meta[name],arrayBuffer:async()=>Buffer.from(name)}};
 const preview=createFeaturePreview({viewer,fetchFile});
 await preview.show({feature:{operation:'Part.hole',geometry:'after.golf-transfer'},inputs:[{geometry:'before.golf-transfer'}],mode:'result',contextNames:['earlier.frame']});
 assert(preview.contextNames.has('earlier.frame'));
 assert(applied.some(x=>x.value.color==='#da7b24' && x.ids.length===1 && x.ids[0]==='Face(2v1)'));
 assert(!applied.some(x=>x.value.color==='#da7b24' && x.ids.includes('Face(1v3)')),'A trimmed existing plane should stay grey');
 applied.length=0;
 await preview.show({feature:{operation:'Part.placed_at',geometry:'after.golf-transfer'},inputs:[{geometry:'before.golf-transfer'}],mode:'result'});
 assert.equal(preview.active,true,'A move must remain visible when ghost bounds become null');
 assert.equal(fitted,undefined,'History browsing must not fit the camera');
 applied.length=0;
 meta['after.meta.json'][0].faces['Face(1v3)']='original';
 await preview.show({feature:{operation:'Part.fillet',geometry:'after.golf-transfer'},inputs:[{geometry:'before.golf-transfer'}],mode:'result'});
 assert(applied.some(x=>x.value.color==='#209c74' && x.ids.length===1 && x.ids[0]==='Face(2v1)'));
 applied.length=0;
 await preview.show({feature:{operation:'Sketch.rectangle',geometry:'sketch.golf-transfer'},inputs:[],mode:'result'});
 assert(applied.some(x=>x.value.visible===false && x.ids.includes('Face(1v1)')));
 assert(applied.some(x=>x.edges && x.value.visible===true));
 assert(overlays.length>10);assert.equal(viewer.grid,false,'Sketch inspection hides the ground grid');preview.clear();assert.equal(overlays,null);assert.equal(viewer.grid,true,'Closing sketch inspection restores the ground grid');
 await preview.show({feature:{operation:'Part.placed_at',geometry:'after.golf-transfer'},inputs:[{geometry:'before.golf-transfer'}],mode:'result',isolate:true,frame:true});
 assert.equal(preview.isolated,true);
 assert.deepEqual(fitted,{min:[100,200,300],max:[110,210,310]},'Explicit framing uses result bounds, even when input ghosts have no bounds');
 await preview.show({feature:{operation:'Sketch.profile',geometry:'sketch.golf-transfer'},inputs:[],mode:'result',isolate:true,frame:true});
 assert.deepEqual(orientation.up,plane.y);assert.deepEqual(orientation.position.map((v,i)=>v-orientation.target[i]),[100,0,0],'Sketch inspection looks normal to its plane');
 preview.clear();assert.equal(preview.isolated,false);
 viewer.grid=false;
 await preview.show({feature:{operation:'Sketch.profile',geometry:'sketch.golf-transfer'},inputs:[],mode:'result'});preview.clear();assert.equal(viewer.grid,false,'An initially hidden ground grid stays hidden');
 const checkpoint={height:123,target:[10,20,30]};let restored,copies=0;
 viewer.camera.clone=()=>{copies++;return checkpoint;};viewer.camera.copy=camera=>{restored=camera;};
 await preview.show({feature:{operation:'Part.placed_at',geometry:'after.golf-transfer'},inputs:[],mode:'result',isolate:true,frame:true});
 await preview.show({feature:{operation:'Part.hole',geometry:'after.golf-transfer'},inputs:[{geometry:'before.golf-transfer'}],mode:'result',isolate:true,frame:true});
 assert.equal(restored,undefined,'Switching isolated operations must not restore the saved camera');
 assert.equal(copies,1,'Switching keeps the original return-camera checkpoint');
 preview.clear();assert.equal(restored,checkpoint,'Closing isolation restores the captured camera');
 console.log('PASS: camera restoration and ground-grid preservation');
 console.log('PASS: explicit operation framing and sketch-plane orientation');
 console.log('PASS: changed faces, retained faces, unfilled sketches and rotated depth-tested grids');
})();

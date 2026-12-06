const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {createCameraMotion,interpolateCamera}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/camera-motion.js')).toString('base64'));
 const start={projection:'orthographic',direction:[0,0,-1],up:[0,1,0],target:[0,0,0],height:100};
 const end={...start,direction:[0,0,1],target:[100,200,300],height:400};
 for(const t of [0,.25,.5,.75,1]){
  const state=interpolateCamera(start,end,t);
  assert(Math.abs(Math.hypot(...state.direction)-1)<1e-10);
  assert(Math.abs(state.direction.reduce((sum,v,i)=>sum+v*state.up[i],0))<1e-10,'Rotation keeps up orthogonal, even for opposite directions');
 }
 let current=structuredClone(start),frames=new Map(),id=0;
 const camera={get direction(){return current.direction},get projection(){return current.projection},toJSON:()=>current,setState:s=>{current=s},copy:other=>{current=other.toJSON()}};
 const destination={direction:end.direction,projection:end.projection,toJSON:()=>end};
 const motion=createCameraMotion({camera},{requestFrame:fn=>{frames.set(++id,fn);return id;},cancelFrame:id=>frames.delete(id),reducedMotion:()=>false});
 const tick=now=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(now));};
 const moving=motion.move(destination);assert.deepEqual(current,start,'Starting motion must not snap');
 tick(0);tick(225);assert.deepEqual(current.target,[50,100,150]);assert(Math.abs(current.height-200)<1e-10);
 tick(450);assert.equal(await moving,true);assert.deepEqual(current,end,'Final camera is exact');
 current=structuredClone(start);const cancelled=motion.move(destination);tick(500);tick(600);const middle=current;motion.stop();tick(1000);assert.equal(await cancelled,false);assert.equal(current,middle,'User interruption leaves the camera where it is');
 motion.dispose();console.log('PASS: smooth camera interpolation, opposite orientations, exact arrival and interruption');
})();

const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const normalize=v=>{const length=Math.hypot(...v);return v.map(n=>n/length);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function quaternion(direction,up){
  const z=normalize(direction),x=normalize(cross(up,z)),y=cross(z,x);
  const m=[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]],trace=m[0]+m[4]+m[8];
  let q;
  if(trace>0){const s=Math.sqrt(trace+1)*2;q=[(m[7]-m[5])/s,(m[2]-m[6])/s,(m[3]-m[1])/s,s/4];}
  else if(m[0]>m[4]&&m[0]>m[8]){const s=Math.sqrt(1+m[0]-m[4]-m[8])*2;q=[s/4,(m[1]+m[3])/s,(m[2]+m[6])/s,(m[7]-m[5])/s];}
  else if(m[4]>m[8]){const s=Math.sqrt(1+m[4]-m[0]-m[8])*2;q=[(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[2]-m[6])/s];}
  else {const s=Math.sqrt(1+m[8]-m[0]-m[4])*2;q=[(m[2]+m[6])/s,(m[5]+m[7])/s,s/4,(m[3]-m[1])/s];}
  return normalize(q);
}
function slerp(a,b,t){
  let cosine=dot(a,b);if(cosine<0){b=b.map(n=>-n);cosine=-cosine;}
  if(cosine>.9995)return normalize(a.map((v,i)=>v+(b[i]-v)*t));
  const angle=Math.acos(Math.min(1,cosine)),s=Math.sin(angle);
  return a.map((v,i)=>(v*Math.sin((1-t)*angle)+b[i]*Math.sin(t*angle))/s);
}
function axes([x,y,z,w]){return {direction:[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)],up:[2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w)]};}
export function cameraState(camera){return {...camera.toJSON(),projection:camera.projection||'orthographic',direction:[...camera.direction]};}
export function interpolateCamera(a,b,t){
  const blend=(x,y)=>x+(y-x)*t,scale=(x,y)=>Math.exp(blend(Math.log(x),Math.log(y)));
  const state={...a,...axes(slerp(quaternion(a.direction,a.up),quaternion(b.direction,b.up),t)),target:a.target.map((v,i)=>blend(v,b.target[i])),height:scale(a.height,b.height)};
  if(a.projection==='perspective')for(const key of ['distance','fov','filmGauge'])if(a[key]&&b[key])state[key]=scale(a[key],b[key]);
  return state;
}
export function createCameraMotion(viewer,{duration=450,requestFrame=globalThis.requestAnimationFrame?.bind(globalThis),cancelFrame=globalThis.cancelAnimationFrame?.bind(globalThis),reducedMotion=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches}={}){
  let handle,finish;
  function stop(){if(handle!==undefined)cancelFrame?.(handle);handle=undefined;const resolve=finish;finish=undefined;resolve?.(false);}
  const element=viewer.element;
  for(const event of ['pointerdown','wheel','keydown'])element?.addEventListener(event,stop,{passive:true});
  return {stop,
    move(destination){
      stop();
      if(!requestFrame||!viewer.camera.toJSON||reducedMotion()){viewer.camera.copy(destination);return Promise.resolve(true);}
      const a=cameraState(viewer.camera),b=cameraState(destination);
      // Projection changes are not part of operation framing; preserve a sane
      // fallback for callers that explicitly change projection.
      if(a.projection!==b.projection){viewer.camera.copy(destination);return Promise.resolve(true);}
      return new Promise(resolve=>{
        finish=resolve;let start;
        function frame(now){
          start??=now;const t=Math.min(1,(now-start)/duration),e=t*t*(3-2*t);
          if(t===1){handle=undefined;finish=undefined;viewer.camera.copy(destination);resolve(true);return;}
          viewer.camera.setState(interpolateCamera(a,b,e));handle=requestFrame(frame);
        }
        handle=requestFrame(frame);
      });
    },
    dispose(){stop();for(const event of ['pointerdown','wheel','keydown'])element?.removeEventListener(event,stop);}
  };
}

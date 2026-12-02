"""Readable, depth-tested annotation cards and small-edge fading for pinned Cinema.

Run after patch_viewer_transparency.py when refreshing the vendored runtime.
Full B-rep edge length (not tessellation-segment length) drives screen-size fading.
Edges fade between 4 and 40 projected pixels. Part-level crowding estimates total
edge length per area using the two largest bounding-box spans, then converts it
to pixels in the shader. This is a cheap zoom-aware approximation, not a count of
overlapping edges from different parts. Sparse, large edges retain 50% opacity.
Opaque edges are unchanged. Annotations draw after translucent surfaces, testing
the depth buffer written by opaque geometry with a 25 mm camera-depth allowance.
Surfaces within that allowance do not obscure annotations; farther occluders do.
Translucent edges never write depth.
"""
from pathlib import Path

CARD = r'''case"label":{
if(!l.className?.includes("router-annotation-card"))break;
const key="router-card:"+JSON.stringify([l.text,l.style,l.className]);
const material=r(key,()=>{
 const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d"),font="500 13px system-ui";
 ctx.font=font;const width=Math.ceil(ctx.measureText(l.text).width)+20,height=28;
 canvas.width=width*2;canvas.height=height*2;ctx.scale(2,2);
 ctx.fillStyle=l.className.includes("dark")?"#20262f":"#ffffff";
 ctx.beginPath();ctx.roundRect(.5,.5,width-1,height-1,5);ctx.fill();
 ctx.strokeStyle=l.style.color;ctx.globalAlpha=.5;ctx.stroke();ctx.globalAlpha=1;
 ctx.font=font;ctx.textBaseline="middle";ctx.fillStyle=l.style.color;ctx.fillText(l.text,10,height/2);
 const texture=new ha(canvas);texture.colorSpace=Zt;
 const m=new At({map:texture,transparent:true,depthTest:true,depthWrite:false,toneMapped:false});
 m.userData.cardSize=[width,height];m.addEventListener("dispose",()=>texture.dispose());return m;
});
const card=new ve(new Bh.PlaneGeometry(1,1),material);card.renderOrder=2;
const anchor=new R(...l.position);
const dimension=routerCGDimension(l,t,r);
const leaderGeometry=new We().setFromPoints([anchor,anchor]);
const leader=new Bh.Line(leaderGeometry,r("router-leader:"+l.style.color,()=>new Bh.LineBasicMaterial({
 color:l.style.color,transparent:true,depthTest:true,depthWrite:false,toneMapped:false
})));
leader.renderOrder=1;leader.frustumCulled=false;
card.userData.fit=(size,camera,state)=>{
 const projected=anchor.clone().project(camera);
 const inFront=projected.z>=-1&&projected.z<=1;
 const origin={x:(projected.x+1)*size.width/2,y:(1-projected.y)*size.height/2};
 const [width,height]=material.userData.cardSize;
 let preferred={...origin};
 if(l.dimension){
  const ends=[l.dimension.a,l.dimension.b].map(p=>new R(...p).project(camera));
  const dx=(ends[1].x-ends[0].x)*size.width/2,dy=-(ends[1].y-ends[0].y)*size.height/2;
  const length=Math.hypot(dx,dy),offset=l.dimension.offset??48;
  preferred.x+=length>2?-dy/length*offset:48;preferred.y+=length>2?dx/length*offset:-48;
 }else if(l.labelOffset){preferred.x+=l.labelOffset[0];preferred.y+=l.labelOffset[1];}
 const rect=inFront?routerPlaceAnnotation(preferred,width,height,size,routerAnnotationRects):null;
 dimension?.update(size,camera,state,rect,origin);
 card.visible=!!rect;leader.visible=false;if(!rect)return;
 const worldAt=(x,y)=>new R(x/size.width*2-1,1-y/size.height*2,projected.z).unproject(camera);
 const scale=LS(size,camera,state,anchor);
 card.position.copy(worldAt(rect.x,rect.y));card.quaternion.copy(camera.quaternion);
 card.scale.set(width*scale,height*scale,1);card.updateMatrixWorld();
 const dx=rect.x-origin.x,dy=rect.y-origin.y;
 const outside=Math.max(Math.abs(dx)/(width/2),Math.abs(dy)/(height/2));
 if(outside>1&&(!dimension||!dimension.lines.visible)){
  const end=worldAt(rect.x-dx/outside,rect.y-dy/outside);
  leader.geometry.attributes.position.setXYZ(0,anchor.x,anchor.y,anchor.z);
  leader.geometry.attributes.position.setXYZ(1,end.x,end.y,end.z);
  leader.geometry.attributes.position.needsUpdate=true;leader.visible=true;
 }
};
t.add(leader,card);break}'''
LAYOUT = Path(__file__).with_name('viewer_annotation_layout.js').read_text() + '\n' + Path(__file__).with_name('viewer_cg_annotations.js').read_text() + '\n' + Path(__file__).with_name('viewer_annotation_depth.js').read_text()
PATCHES = [
 ('case"point":{let c=new We', 'case"point":{if(l.className==="router-cg-symbol"){t.add(routerCGSymbol(l,r));break}let c=new We'),
 ('function NS(s,e){', LAYOUT + '\nfunction NS(s,e){'),
 ('function kS(s,e,t,n){t.updateMatrixWorld()', 'function kS(s,e,t,n){routerAnnotationRects=[];t.updateMatrixWorld()'),
 ('h.type==="label"&&c(h.position,h.text,h.style,h.className)',
  'h.type==="label"&&!h.className?.includes("router-annotation-card")&&c(h.position,h.text,h.style,h.className)'),
 ('case"label":break}return t}var Lp=', CARD + '''}
if(s.some(shape=>shape.className?.includes("router-annotation-card"))){
 t.renderOrder=10;t.traverse(object=>{if(object.material){object.material.transparent=true;object.material.depthWrite=false;object.material.depthTest=true;routerAnnotationDepth(object.material);}});
}return t}var Lp='''),
 ('o.material.depthTest=i!=="xray"||l}}}updateThickness()',
  'o.material.depthTest=i!=="xray"||l,o.material.depthWrite=!l&&(n.opacity??1)>=1}}}updateThickness()'),
 # Preserve physical length across all tessellation segments of a B-rep edge.
 ('this.upload(t,n,e)}upload(e,t,n){',
  '''this.upload(t,n,e);const lengths=new Float32Array(e);let at=0,totalLength=0;
for(const edge of this.lines.values()){const p=edge.points;let length=0;for(let j=3;j<p.length;j+=3)length+=Math.hypot(p[j]-p[j-3],p[j+1]-p[j-2],p[j+2]-p[j-1]);const count=p.length/3-1;lengths.fill(length,at,at+count);at+=count;totalLength+=length;}
this.geometry.setAttribute("edgeLength",new $n(lengths,1));
const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
for(const edge of this.lines.values())for(let j=0;j<edge.points.length;j++){const k=j%3;low[k]=Math.min(low[k],edge.points[j]);high[k]=Math.max(high[k],edge.points[j]);}
const spans=high.map((v,k)=>v-low[k]).sort((a,b)=>b-a);
this.geometry.setAttribute("edgeDensity",new $n(new Float32Array(e).fill(spans[1]>0?totalLength/(spans[0]*spans[1]):0),1));
}upload(e,t,n){'''),
 ('this.geometry.instanceCount=n}mesh(e=!1)',
  'this.geometry.setAttribute("edgeLength",new $n(new Float32Array(n),1)),this.geometry.setAttribute("edgeDensity",new $n(new Float32Array(n),1)),this.geometry.instanceCount=n}mesh(e=!1)'),
 ('uniform float depthOffset;\nvoid main() {',
  'uniform float depthOffset;\nattribute float edgeLength;\nattribute float edgeDensity;\nvarying float edgeDetail;\nvoid main() {'),
 ('vec2 along = sb - sa;\n  vec2 dir',
  '''vec2 along = sb - sa;
  float segmentLength = length(instanceEnd-instanceStart);
  float projectedLength = length(along) * max(edgeLength,segmentLength) / max(segmentLength,1e-6);
  // Approximate part-level line crowding in pixels; sparse edges retain half opacity.
  float pixelsPerUnit = max(length(along) / max(segmentLength,1e-6),1e-6);
  float crowding = edgeDensity / pixelsPerUnit;
  edgeDetail = mix(0.08,1.0,smoothstep(4.0,40.0,projectedLength))
             * mix(1.0,0.15,smoothstep(0.12,0.6,crowding));
  vec2 dir'''),
 ('uniform float opacity;\nvoid main() {\n  #include <clipping_planes_fragment>\n  gl_FragColor = vec4(color, opacity);',
  '''uniform float opacity;
varying float edgeDetail;
void main() {
  #include <clipping_planes_fragment>
  gl_FragColor = vec4(color, opacity * (opacity < 1.0 ? edgeDetail : 1.0));'''),
]

def patch(source):
    for before, after in PATCHES:
        if source.count(after) == 1:
            continue
        if source.count(before) != 1:
            raise ValueError('Cinema changed: review annotation/edge patch: ' + before[:100])
        source = source.replace(before, after, 1)
    return source

if __name__ == '__main__':
    path = Path(__file__).resolve().parents[1] / 'page/cinema/cinema.js'
    path.write_text(patch(path.read_text()))

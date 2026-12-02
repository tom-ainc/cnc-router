function routerCGSymbol(shape, materials) {
  const geometry=new Bh.SphereGeometry(1,32,16).toNonIndexed();
  const positions=geometry.attributes.position,colors=[];
  for(let i=0;i<positions.count;i+=3) {
    let x=0,y=0,z=0;
    for(let j=0;j<3;j++){x+=positions.getX(i+j);y+=positions.getY(i+j);z+=positions.getZ(i+j);}
    const value=x*y*z>=0?1:.015;
    for(let j=0;j<3;j++)colors.push(value,value,value);
  }
  geometry.setAttribute("color",new Pe(colors,3));
  const material=materials("router-cg-ball",()=>new ci({vertexColors:true,roughness:.55,metalness:0,
    transparent:true,depthTest:true,depthWrite:false}));
  const ball=new ve(geometry,material);ball.position.set(...shape.position);ball.renderOrder=1;
  ball.userData.fit=(size,camera,state)=>{
    ball.scale.setScalar((shape.diameter??22)/2*LS(size,camera,state,ball.position));
    ball.updateMatrixWorld();
  };
  return ball;
}
function routerCGDimension(shape, group, materials) {
  if(!shape.dimension)return null;
  const material=materials("router-cg-dimension:"+shape.style.color,()=>new Bh.LineBasicMaterial({
    color:shape.style.color,transparent:true,depthTest:true,depthWrite:false,toneMapped:false}));
  const geometry=new We().setFromPoints(Array.from({length:6},()=>new R()));
  const lines=new Bh.LineSegments(geometry,material);lines.frustumCulled=false;group.add(lines);
  const arrowMaterial=materials("router-cg-arrow:"+shape.style.color,()=>new At({
    color:shape.style.color,transparent:true,depthTest:true,depthWrite:false}));
  const arrows=[0,1].map(()=>{
    const g=new Bh.ConeGeometry(.35,1,12);g.translate(0,-.5,0);
    const arrow=new ve(g,arrowMaterial);group.add(arrow);return arrow;
  });
  return {lines,arrows,update(size,camera,state,rect,origin){
    const endpoints=[shape.dimension.a,shape.dimension.b].map(p=>new R(...p));
    const projected=endpoints.map(p=>p.clone().project(camera));
    const pixelLength=Math.hypot((projected[1].x-projected[0].x)*size.width/2,
      (projected[1].y-projected[0].y)*size.height/2);
    const shown=!!rect&&pixelLength>2;lines.visible=shown;arrows.forEach(a=>a.visible=shown);
    if(!shown)return;
    const dx=(rect.x-origin.x)*2/size.width,dy=-(rect.y-origin.y)*2/size.height;
    const displaced=projected.map(p=>new R(p.x+dx,p.y+dy,p.z).unproject(camera));
    const points=[endpoints[0],displaced[0],displaced[0],displaced[1],displaced[1],endpoints[1]];
    points.forEach((p,i)=>geometry.attributes.position.setXYZ(i,p.x,p.y,p.z));
    geometry.attributes.position.needsUpdate=true;
    arrows.forEach((arrow,i)=>{
      arrow.position.copy(displaced[i]);
      const direction=displaced[i].clone().sub(displaced[1-i]).normalize();
      arrow.quaternion.setFromUnitVectors(new R(0,1,0),direction);
      arrow.scale.setScalar(Math.min(displaced[0].distanceTo(displaced[1])/3,8*LS(size,camera,state,displaced[i])));
      arrow.updateMatrixWorld();
    });
  }};
}

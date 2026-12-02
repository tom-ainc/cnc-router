const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const place=vm.runInNewContext(fs.readFileSync('tools/viewer_annotation_layout.js','utf8')+'\nrouterPlaceAnnotation;');
const viewport={width:600,height:300};
test('coincident anchors produce separate cards with room for leaders',()=>{
 const occupied=[],cards=Array.from({length:8},()=>place({x:300,y:150},100,28,viewport,occupied));
 assert.ok(cards.every(Boolean));
 for(let i=0;i<cards.length;i++)for(let j=0;j<i;j++){
  const a=cards[i],b=cards[j];
  assert.ok(a.right+6<=b.left||a.left>=b.right+6||a.bottom+6<=b.top||a.top>=b.bottom+6);
 }
 assert.ok(cards.slice(1).some(c=>Math.abs(c.y-150)>14||Math.abs(c.x-300)>50));
});
test('cards stay inside the viewport after resize and near its edges',()=>{
 for(const anchor of [{x:0,y:0},{x:600,y:300},{x:-100,y:160}]){
  const rect=place(anchor,100,28,viewport,[]);
  assert.ok(rect.left>=8&&rect.top>=8&&rect.right<=592&&rect.bottom<=292);
 }
});
test('full or undersized viewports hide additional cards instead of stacking them',()=>{
 const small={width:120,height:44},occupied=[];
 assert.ok(place({x:60,y:22},100,28,small,occupied));
 assert.equal(place({x:60,y:22},100,28,small,occupied),null);
 assert.equal(place({x:60,y:22},150,28,small,[]),null);
});

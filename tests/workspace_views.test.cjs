const {test}=require('node:test'),assert=require('node:assert/strict');
const {PaneLayout,buildRequirementViews,layoutSignature,requirementLayoutEntries}=require('../page/pane-state.js');
const available=new Set(['model-view','p-sim','sim-scopes','p-sweeps','p-asm','sim-trust','validation-evidence']);
test('requirements with the same arrangement share a named preset',()=>{
 const {presets,requirements}=buildRequirementViews([
  {id:'R17',validations:[['p-sim'],['sim-trust'],['validation-evidence']]},
  {id:'R18',validations:[['p-sim']]},
  {id:'R9',validations:[['p-sweeps']]},
  {id:'R60',validations:[['p-asm']]},
 ],available);
 assert.equal(requirements.get('R17'),requirements.get('R18'));
 const sim=presets.find(p=>p.id===requirements.get('R17'));
 assert.equal(sim.label,'Simulation');
 assert.deepEqual(sim.entries,[{type:'p-sim',column:0},{type:'model-view',column:1},{type:'sim-scopes',column:1}]);
 assert.deepEqual(presets.map(p=>p.label),['Model','Simulation','Clearances','Assembly']);
});
test('explicit requirement arrangements are retained and grouped separately',()=>{
 const c=buildRequirementViews([
  {id:'A',validations:[['p-sim']]},
  {id:'B',validations:[['p-sim']],configured:[{type:'model-view',column:0},{type:'p-sim',column:1}]},
  {id:'C',validations:[['p-sim']],configured:[{type:'model-view',column:0},{type:'p-sim',column:1}]},
 ],available);
 assert.notEqual(c.requirements.get('A'),c.requirements.get('B'));
 assert.equal(c.requirements.get('B'),c.requirements.get('C'));
 assert.equal(new Set(c.presets.map(p=>p.label)).size,c.presets.length);
});
test('preset matching survives URL serialization, and detects custom layouts',()=>{
 const c=buildRequirementViews([{id:'R17',validations:[['p-sim']]}],available);
 const preset=c.presets.find(p=>p.label==='Simulation'),layout=new PaneLayout();
 layout.restore({panes:preset.entries},available);
 assert.equal(layoutSignature(layout.slots),preset.signature);
 const restored=new PaneLayout();restored.restore(JSON.parse(JSON.stringify(layout.snapshot())),available);
 assert.equal(layoutSignature(restored.slots),preset.signature);
 restored.close(restored.slots[2]);
 assert.notEqual(layoutSignature(restored.slots),preset.signature);
});
test('unsupported configured panes do not create dead default-view tabs',()=>{
 const entries=requirementLayoutEntries([['model-view']],{},['missing','p-sim'],available);
 assert.deepEqual(entries,[{type:'model-view',column:0}]);
});

test('evidence variants stay under one task tab while requirements retain their exact layout',()=>{
 const catalog=buildRequirementViews([
  {id:'A',validations:[['model-view']]},
  {id:'B',validations:[['model-view'],['validation-evidence']]},
 ],available);
 assert.equal(catalog.groups.length,1);
 assert.equal(catalog.groups[0].label,'Model');
 assert.equal(catalog.groups[0].variants.length,2);
 assert.notEqual(catalog.requirements.get('A'),catalog.requirements.get('B'));
});

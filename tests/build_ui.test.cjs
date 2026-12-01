const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync('page/build.js','utf8');

test('build requirements focus the named step, unit, or complete assembly', () => {
  const V = JSON.parse(fs.readFileSync('page/viewer_data.json'));
  const context = vm.createContext({asmSteps:V.assembly.steps});
  vm.runInContext(source.slice(source.indexOf('  function requirementStep('),source.indexOf('  function frameStep(')),context);
  for (const [caseName,step] of [['air: 2 parts','E07'],['column','G04'],['F01 Weld nuts: clear','F01'],['X01 rail: clear','X01']]) {
    const selected = context.requirementStep(caseName);
    assert.equal(V.assembly.steps[selected.index].id,step);
    assert.equal(selected.overview,false);
  }
  const all = context.requirementStep('65 steps');
  assert.equal(all.index,V.assembly.steps.length-1);
  assert.equal(all.overview,true);
});

test('build camera frames visible staged step bounds once, excluding hidden geometry', () => {
  let framed, fits = 0;
  const item = (vis,hot,min,max) => ({vis,hot,inst:{bounds:()=>({min,max})}});
  const context = vm.createContext({
    items:{step:item(true,true,[100,200,1500],[300,400,1700]),background:item(true,false,[0,0,0],[1000,1000,1000]),hidden:item(false,true,[-9999,-9999,-9999],[9999,9999,9999])},
    P:{setView:kind=>assert.equal(kind,'iso'),viewer:{camera:{fit:model=>{fits++;framed=model.bounds();}}}},
  });
  vm.runInContext(source.slice(source.indexOf('  function frameStep('),source.indexOf('  function caseStatus(')),context);
  context.frameStep();
  assert.equal(fits,1); assert.ok(framed.min[2]>1400 && framed.max[2]<1800);
  context.frameStep(true);
  assert.equal(fits,2); assert.ok(framed.min[2]<0 && framed.min[0]>-500);
});

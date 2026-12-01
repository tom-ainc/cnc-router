const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('page/core.js', 'utf8');

test('detail navigation preserves list scroll across successive requirements and return', () => {
  const slot = { scrollTop: 482 }, layouts = [], focused = [];
  const context = vm.createContext({
    selReq: null, selNode: null, reqListScroll: 0,
    $: id => id === 'requirements-slot' ? slot : { focus: options => focused.push(options) },
    setValidationContext() {}, renderReqs() { slot.scrollTop = 0; },
    Page: { workspace: { loadRequirement: id => layouts.push(id) } },
    reqs: [{ id: 'R1' }, { id: 'R2' }], V: {}, validationViews: () => [],
  });
  vm.runInContext(source.slice(source.indexOf('  function selectReq('), source.indexOf('  function validationViews(')), context);
  context.selectReq('R1');
  assert.equal(slot.scrollTop, 0);
  slot.scrollTop = 170;
  context.selectReq('R2');
  assert.equal(slot.scrollTop, 0);
  context.selectReq(null);
  assert.equal(slot.scrollTop, 482);
  assert.deepEqual(layouts, ['R1', 'R2']);
  assert.ok(focused.every(options => options.preventScroll));
});

test('all current requirements have concise list titles while details keep acceptance text', () => {
  const titles = JSON.parse(source.match(/const reqTitles = (\{[\s\S]*?\});/)[1]);
  const reqs = JSON.parse(fs.readFileSync('page/systems.json')).requirements;
  for (const r of reqs) {
    assert.ok(titles[r.id], r.id);
    assert.ok(titles[r.id].length <= 44, r.id);
  }
});

test('detail actions restore the requirement without loading its default panes', () => {
  const slot = {scrollTop: 310}, calls = [];
  const context = vm.createContext({$: () => slot, selectReq: (...args) => { calls.push(args); slot.scrollTop = 0; }});
  const start = source.indexOf('  function withRequirementContext('), end = source.indexOf('  function bindRequirementRows()', start);
  vm.runInContext(source.slice(start, end), context);
  context.withRequirementContext('R39', () => { slot.scrollTop = 0; });
  assert.equal(slot.scrollTop, 310);
  assert.deepEqual(calls, [['R39', false, false]]);
  assert.throws(() => context.withRequirementContext('R39', () => { throw new Error('pane failed'); }));
  assert.equal(slot.scrollTop, 310);
});

test('confirmation status precedes its limit and assumptions stay separate from acceptance', () => {
  const Page = { component(comp) { this.comp = comp; } };
  vm.runInNewContext(fs.readFileSync('page/confirm.js', 'utf8'), { Page });
  const P = { V: {}, store: {get: () => '{}'}, res: {}, S: {assumptions: [{id: 'A1', text: 'Model input', affects: ['R39'], confirmed: false}]} };
  Page.comp.init(P);
  const r = {id: 'R39', source: 'implied'};
  const html = P.confirm.requirement(r, 'limit ≤ 0');
  assert.ok(html.indexOf('Unconfirmed') < html.indexOf('limit ≤ 0'));
  assert.ok(html.indexOf('limit ≤ 0') < html.indexOf('>Confirm<'));
  assert.ok(!html.includes('Model input'));
  assert.ok(P.confirm.assumptions(r).includes('A1 · Model input'));
  assert.ok(P.confirm.requirement({...r, confirmed: true}, 'limit ≤ 0').includes('Confirmed'));
  assert.ok(!P.confirm.requirement({...r, confirmed: true}, 'limit ≤ 0').includes('data-confirm="ok"'));
});

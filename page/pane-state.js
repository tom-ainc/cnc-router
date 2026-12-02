/* Pane placement is independent of tool activation and renderer state. */
(function (root) {
  // Defaults show the validation being inspected, with supporting views beside it.
  // Explicit requirement layouts bypass this policy entirely.
  function defaultRequirementLayout(validations, result) {
    const types = [...new Set(validations.map(([type]) => type))];
    const has = type => types.includes(type);
    if (has('p-sim')) return [
      { type: 'p-sim', column: 0 },
      { type: 'model-view', column: 1 },
      { type: 'sim-scopes', column: 1 },
    ];
    // The requirement card already shows the scalar result, rationale, validations,
    // and up to eight cases. Open Evidence only when it adds details beyond that card.
    const substantiveEvidence = !result || result.cases?.length > 8
      || (result.cases?.length === 1 && result.cases[0].case)
      || (result.note && !result.evidence?.tool);
    const showEvidence = has('validation-evidence') && substantiveEvidence;
    const driver = ['p-sweeps', 'p-asm'].find(has);
    if (driver) return [
      { type: 'model-view', column: 0 },
      { type: driver, column: 1 },
      ...(showEvidence ? [{ type: 'validation-evidence', column: 1 }] : []),
    ];
    const visible = types.length > 1 && !showEvidence ? types.filter(type => type !== 'validation-evidence') : types;
    return (visible.length ? visible : ['model-view']).map((type, index) => ({ type, column: index % 2 }));
  }
  function requirementLayoutEntries(validations, result, configured, available) {
    const allowed = new Set(validations.map(([type]) => type)); allowed.add('model-view');
    if (allowed.has('p-sim')) { allowed.add('sim-scopes'); allowed.add('sim-panels'); }
    let entries = Array.isArray(configured) ? configured.map(e => typeof e === 'string' ? {type:e} : e)
      .filter(e => e && allowed.has(e.type)) : defaultRequirementLayout(validations, result);
    entries = entries.filter((e,i) => (!available || available.has(e.type)) && entries.findIndex(q=>q.type===e.type)===i);
    if (!entries.length) entries = [{type:'model-view'}];
    if (entries.some(e=>['p-sim','p-sweeps','p-asm'].includes(e.type)) && !entries.some(e=>e.type==='model-view'))
      entries.unshift({type:'model-view'});
    return entries.map((e,i)=>({type:e.type,column:entries.length===1?0:([0,1].includes(e.column)?e.column:i%2),
      ...(e.mode==='floating'?{mode:'floating'}:{})}));
  }
  function layoutSignature(entries) {
    return JSON.stringify(entries.map((e,i)=>({type:e.type,column:e.column??i%2,mode:e.mode||'docked',order:i}))
      .sort((a,b)=>a.column-b.column||a.order-b.order).map(({order,...entry})=>entry));
  }
  function buildRequirementViews(definitions, available) {
    const presets = [], bySignature = new Map(), requirements = new Map();
    function add(entries) {
      const signature=layoutSignature(entries);
      if(bySignature.has(signature))return bySignature.get(signature);
      const types=entries.map(e=>e.type),has=t=>types.includes(t);
      let label=has('p-sim')?'Simulation':has('p-sweeps')?'Clearances':has('p-asm')?'Assembly':
        has('sim-trust')?'Model checks':has('model-view')?'Model':has('dg')?'Interfaces':'Evidence';
      const group=label;
      if(has('validation-evidence')&&types.length>1)label+=' + evidence';
      const count=presets.filter(p=>p.label===label||p.label.startsWith(label+' · ')).length;
      if(count)label+=' · '+(count+1);
      const preset={id:'view-'+presets.length,label,group,entries,signature};
      presets.push(preset);bySignature.set(signature,preset);return preset;
    }
    add([{type:'model-view',column:0}]);
    for(const d of definitions)requirements.set(d.id,add(requirementLayoutEntries(d.validations,d.result,d.configured,available)).id);
    const groups = ['Model','Simulation','Clearances','Assembly','Model checks','Interfaces','Evidence']
      .map(label=>{
        const variants=presets.filter(p=>p.group===label);
        return {id:'view-group-'+label.toLowerCase().replaceAll(' ','-'),label,variants,
          defaultId:(variants.find(p=>p.label===label)||variants[0])?.id};
      }).filter(g=>g.variants.length);
    return {presets,requirements,groups};
  }
  class PaneLayout {
    constructor() { this.next = 1; this.reset(); }
    reset() { this.maximizedId = null; this.panes = [{ id: 'pane-' + this.next++, type: 'model-view', key: 'main-model', mode: 'docked', column: 0 }]; this.history = [this.panes[0].id]; }
    snapshot() {
      return {
        panes: this.panes.map(p => ({ type: p.type, mode: p.mode, column: p.column, main: p.key === 'main-model' })),
        selected: this.panes.indexOf(this.selected),
        maximized: this.panes.findIndex(p => p.id === this.maximizedId),
      };
    }
    restore(state, allowed) {
      if (!state || !Array.isArray(state.panes) || state.panes.length > 32) return false;
      const valid = state.panes.filter(p => p && allowed.has(p.type));
      if (state.panes.length && !valid.length) return false;
      this.panes = []; this.history = []; this.maximizedId = null;
      const restored = new Map();
      for (const entry of valid) {
        if (!this.available(entry.type)) continue;
        const pane = this.add(entry.type, entry.mode === 'floating' ? 'floating' : 'docked');
        if (entry.main && entry.type === 'model-view' && !this.panes.some(p => p !== pane && p.key === 'main-model')) pane.key = 'main-model';
        if (pane.mode === 'docked' && [0, 1].includes(entry.column)
            && this.docked.filter(p => p !== pane && p.column === entry.column).length < 2) pane.column = entry.column;
        restored.set(state.panes.indexOf(entry), pane);
      }
      this.select(restored.get(state.selected) || this.panes[0]);
      this.maximizedId = restored.get(state.maximized)?.id || null;
      return true;
    }
    get slots() { return this.panes; }
    get docked() { return this.panes.filter(p => p.mode === 'docked'); }
    get selected() { return this.panes.find(p => p.id === this.history.at(-1)); }
    select(pane) { if (this.panes.includes(pane)) this.history = [...this.history.filter(id => id !== pane.id), pane.id]; }
    available(type, except) { return ['model-view', 'empty'].includes(type) || !this.slots.some(s => s !== except && s.type === type); }
    allocate(type) { return ['model-view', 'empty'].includes(type) ? type + '-' + this.next++ : type; }
    add(type, mode = 'docked', beside = null) {
      const existing = !['model-view', 'empty'].includes(type) && this.slots.find(s => s.type === type);
      if (existing) return existing;
      if (mode === 'docked' && this.docked.length >= 4) mode = 'floating';
      const column = this.nextColumn(beside);
      const pane = { column, id: 'pane-' + this.next++, type, key: this.allocate(type), mode };
      this.panes.push(pane); return pane;
    }
    choose(slot, type) {
      if (slot.type === type) return;
      if (!this.available(type, slot)) throw new Error('That view is already open. Use the directional swap controls.');
      slot.type = type; slot.key = this.allocate(type);
    }
    nextColumn(target) {
      const counts = [0, 1].map(c => this.docked.filter(p => p.column === c).length);
      if (!this.docked.length) return 0;
      if (this.docked.length === 1) return 1 - this.docked[0].column;
      if (target && counts[target.column] < 2) return target.column;
      return counts[0] <= counts[1] ? 0 : 1;
    }
    cell(pane) {
      const column = this.docked.filter(p => p.column === pane.column);
      return { column: pane.column, row: column.indexOf(pane), full: column.length === 1 };
    }
    canSplit(pane) { return pane.mode === 'docked' && this.docked.length < 4 && this.cell(pane).full; }
    compact() { if (this.docked.length <= 2) this.docked.forEach((p, i) => { p.column = i; }); }
    neighbour(pane, axis) {
      if (pane.mode !== 'docked') return null;
      const cell = this.cell(pane);
      if (axis === 'vertical') return this.docked.find(p => p !== pane && p.column === pane.column) || null;
      const across = this.docked.filter(p => p.column !== pane.column);
      return across[cell.row] || across[0] || null;
    }
    canMoveAcross(pane) {
      return pane.mode === 'docked' && this.docked.length > 1 && this.docked.filter(p => p.column !== pane.column).length < 2;
    }
    moveOrSwap(pane, axis) {
      if (axis === 'horizontal' && this.canMoveAcross(pane)) {
        pane.column = 1 - pane.column;
        this.panes = [...this.panes.filter(p => p !== pane), pane];
        return true;
      }
      return this.swap(pane, axis);
    }
    swap(pane, axis) {
      const other = this.neighbour(pane, axis); if (!other) return false;
      [other.type, pane.type] = [pane.type, other.type]; [other.key, pane.key] = [pane.key, other.key];
      return true;
    }
    dock(pane) {
      if (pane.mode === 'docked') { pane.mode = 'floating'; this.compact(); return true; }
      if (this.docked.length >= 4) return false;
      pane.column = this.nextColumn(); pane.mode = 'docked'; return true;
    }
    maximize(pane) { this.maximizedId = this.maximizedId === pane.id ? null : pane.id; this.select(pane); }
    close(pane) { if (this.maximizedId === pane.id) this.maximizedId = null; this.panes = this.panes.filter(p => p !== pane); this.compact(); this.history = this.history.filter(id => id !== pane.id); if (!this.selected && this.panes.length) this.select(this.panes.at(-1)); }
  }
  if (typeof module !== 'undefined') module.exports = { PaneLayout, defaultRequirementLayout, requirementLayoutEntries, layoutSignature, buildRequirementViews };
  else { root.PaneLayout = PaneLayout; root.defaultRequirementLayout = defaultRequirementLayout; root.requirementLayoutEntries = requirementLayoutEntries; root.layoutSignature = layoutSignature; root.buildRequirementViews = buildRequirementViews; }
})(globalThis);

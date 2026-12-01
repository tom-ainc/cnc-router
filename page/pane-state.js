/* Pane placement is independent of tool activation and renderer state. */
(function (root) {
  class PaneLayout {
    constructor() { this.next = 1; this.reset(); }
    reset() { this.maximizedId = null; this.panes = [{ id: 'pane-' + this.next++, type: 'model-view', key: 'main-model', mode: 'docked', column: 0 }]; this.history = [this.panes[0].id]; }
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
  if (typeof module !== 'undefined') module.exports = { PaneLayout };
  else root.PaneLayout = PaneLayout;
})(globalThis);

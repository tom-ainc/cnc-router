/* Confirmation drafts live with each requirement. Authoritative data changes only
   after the exported reply is applied to systems.json by the design workflow. */
(function () {
  const comp = { id: 'confirm' }; Page.component(comp);
  comp.init = function (P) {
    const key = 'confirm:' + (P.V.title || 'page');
    let marks = {}; try { marks = JSON.parse(P.store.get(key, '{}')) || {}; } catch {}
    const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const reply = () => Object.entries(marks).filter(([,m]) => m.ok || m.text).map(([id,m]) => m.ok ? `Confirmed: ${id}.` : `${id}: ${m.text}`).join('\n');
    function save() { P.store.set(key, JSON.stringify(marks)); const out = P.$('cf-reply'); if (out) out.value = reply(); }
    function row(id, text, confirmed) {
      const m = marks[id] || {};
      return `<div class="requirement-confirm" data-confirm-id="${id}"><div><b>${id}</b> ${esc(text)}</div>${confirmed ? '<span class="pill pass">Confirmed</span>' : `<div class="req-actions"><button type="button" data-confirm="ok" aria-pressed="${!!m.ok}">${m.ok ? 'Confirmed in reply' : 'Confirm'}</button><button type="button" data-confirm="change">Request change</button></div>${m.text != null ? `<label>Requested change<textarea data-confirm-text>${esc(m.text)}</textarea></label>` : ''}`}</div>`;
    }
    P.confirm = {
      markup(r) {
        const assumptions = P.S.assumptions.filter(a => (a.affects || []).includes(r.id));
        return `<dt>Confirmations</dt><dd>${row(r.id, 'Requirement and acceptance limit', r.source === 'stated' || P.res[r.id]?.standing === 'validated')}${assumptions.map(a => row(a.id, a.text, a.confirmed)).join('')}</dd>`;
      },
      bind(root) {
        root.querySelectorAll('[data-confirm-id]').forEach(el => {
          const id = el.dataset.confirmId;
          el.querySelectorAll('[data-confirm]').forEach(button => button.onclick = e => {
            e.stopPropagation();
            marks[id] = button.dataset.confirm === 'ok' ? (marks[id]?.ok ? {} : {ok:true}) : {text: marks[id]?.text || ''};
            save(); P.renderReqs();
            if (button.dataset.confirm === 'change') P.$('p-req').querySelector(`[data-confirm-id="${id}"] textarea`)?.focus();
          });
          const text = el.querySelector('textarea');
          if (text) text.oninput = () => { marks[id] = { text: text.value }; save(); };
        });
      },
    };
    comp.render = () => {
      save();
      P.$('cf-copy').onclick = async () => {
        const output = P.$('cf-reply'), status = P.$('cf-copy-status');
        try { await navigator.clipboard.writeText(output.value); status.textContent = 'Copied'; }
        catch { output.focus(); output.select(); status.textContent = 'Select and copy the reply with Ctrl+C.'; }
      };
    };
  };
})();

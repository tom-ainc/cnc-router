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
      const state = confirmed ? 'Confirmed' : m.ok ? 'Confirmed in reply' : m.text != null ? 'Change requested' : 'Unconfirmed';
      return `<div class="requirement-confirm" data-confirm-id="${id}"><span class="pill ${confirmed ? 'pass' : 'open'}">${state}</span><span class="confirm-subject">${esc(text)}</span>${confirmed ? '' : `<div class="req-actions"><button type="button" data-confirm="ok" aria-pressed="${!!m.ok}">${m.ok ? 'Undo confirmation' : 'Confirm'}</button><button type="button" data-confirm="change">Request change</button></div>${m.text != null ? `<label>Requested change<textarea data-confirm-text>${esc(m.text)}</textarea></label>` : ''}`}</div>`;
    }
    P.confirm = {
      requirement(r, limit) {
        return row(r.id, limit, r.confirmed || r.source === 'stated' || P.res[r.id]?.standing === 'validated');
      },
      assumptions(r) {
        const assumptions = P.S.assumptions.filter(a => (a.affects || []).includes(r.id));
        return assumptions.length ? `<dt>Model inputs & assumptions</dt><dd>${assumptions.map(a => row(a.id, `${a.id} · ${a.text}`, a.confirmed)).join('')}</dd>` : '';
      },
      bind(root) {
        root.querySelectorAll('[data-confirm-id]').forEach(el => {
          const id = el.dataset.confirmId;
          el.querySelectorAll('[data-confirm]').forEach(button => button.onclick = e => {
            e.stopPropagation();
            marks[id] = button.dataset.confirm === 'ok' ? (marks[id]?.ok ? {} : {ok:true}) : {text: marks[id]?.text || ''};
            const scroll = P.$('requirements-slot').scrollTop;
            save(); P.renderReqs();
            P.$('requirements-slot').scrollTop = scroll;
            P.$('p-req').querySelector(`[data-confirm-id="${id}"] ${button.dataset.confirm === 'change' ? 'textarea' : '[data-confirm="ok"]'}`)?.focus({preventScroll: true});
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

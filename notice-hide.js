/* والد کی ایپ: تازہ اعلانات پر ✖ بٹن، جو اس والد کی اسکرین سے اعلان ہٹا دیتا ہے
   parent.html کے sb اور esc استعمال کرتی ہے؛ ایڈمن کا اعلان نہیں مٹتا */
(function () {
  const css = document.createElement('style');
  css.textContent = `
    .nh-x{border:none;background:#e11d48;color:#fff;border-radius:50%;width:28px;height:28px;cursor:pointer;font-weight:900;flex:none;font-size:13px;margin-inline-start:6px}
    .nh-row{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
  `;
  document.head.appendChild(css);

  let hidden = new Set();

  async function loadHidden() {
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return;
    const { data } = await sb.from('notice_hidden').select('notice_id').eq('user_id', user.id);
    hidden = new Set((data || []).map(r => r.notice_id));
  }

  // اعلانات کے ہر کارڈ کے اوپر ✖ شامل کریں، اور جو ہٹ چکے ہوں انہیں چھپائیں
  function decorate() {
    document.querySelectorAll('[data-nid]').forEach(el => {
      const id = Number(el.dataset.nid);
      if (hidden.has(id)) { el.style.display = 'none'; return; }
      if (el.querySelector('.nh-x')) return;
      const x = document.createElement('button');
      x.className = 'nh-x';
      x.dataset.nhide = id;
      x.title = 'ہٹائیں';
      x.textContent = '✖';
      const first = el.firstElementChild;
      if (first) { first.classList.add('nh-row'); first.appendChild(x); }
      else el.prepend(x);
    });
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-nhide]');
    if (!b) return;
    const id = Number(b.dataset.nhide);
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return;
    const { error } = await sb.from('notice_hidden').upsert({ user_id: user.id, notice_id: id });
    if (error) return alert('ہٹایا نہیں جا سکا: ' + error.message);
    hidden.add(id);
    const card = b.closest('[data-nid]');
    if (card) card.style.display = 'none';
  });

  const obs = new MutationObserver(decorate);
  const target = document.getElementById('view') || document.body;
  obs.observe(target, { childList: true, subtree: true });

  loadHidden().then(decorate);
  setInterval(() => { loadHidden().then(decorate); }, 120000);
})();

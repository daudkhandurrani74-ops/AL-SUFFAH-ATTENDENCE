/* والد کی ایپ: ایڈمن کا شائع شدہ حاضری پیغام
   - موبائل اور ونڈو دونوں کے لیے ریسپانسیو
   - دیکھنے کے بعد خودکار طور پر غائب
   parent.html کے sb، state، esc، fd، iso استعمال کرتی ہے */
(function () {
  const SEEN_KEY = 'pSeenAlerts';
  let rows = [];
  let timers = new Map();

  const getSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch (e) { return []; } };
  const setSeen = a => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(a.slice(-300))); } catch (e) {} };

  const css = document.createElement('style');
  css.textContent = `
    #alertBanner{background:linear-gradient(135deg,#fff1f2,#ffe4e6);border:2px solid #e11d48;border-radius:18px;padding:12px;margin-bottom:14px;box-shadow:0 10px 26px rgba(225,29,72,.18);box-sizing:border-box;width:100%}
    #alertBanner h3{margin:0 0 10px;color:#9f1239;font-size:17px}
    #alertBanner .ac-grid{display:grid;grid-template-columns:1fr;gap:10px}
    #alertBanner .ac{background:#fff;border-radius:14px;padding:12px;border-inline-start:6px solid #e11d48;min-width:0;transition:opacity .4s,transform .4s}
    #alertBanner .ac-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:8px}
    #alertBanner .ac-kind{font-weight:800;color:#be123c;font-size:15px;word-break:break-word}
    #alertBanner .ac-date{font-size:12px;color:#64748b;white-space:nowrap}
    #alertBanner .ac-msg{white-space:pre-wrap;word-break:break-word;line-height:1.9;font-size:15px;color:#0f172a}
    #alertBanner .ac-x{border:none;background:#e2e8f0;border-radius:10px;padding:4px 10px;cursor:pointer;font-weight:700;font-size:12px}
    @media (min-width:700px){
      #alertBanner .ac-grid{grid-template-columns:1fr 1fr}
      #alertBanner .ac-msg{font-size:16px}
      #alertBanner h3{font-size:19px}
    }
  `;
  document.head.appendChild(css);

  function kindText(r) {
    const k = [];
    if (Number(r.absent) > 0) k.push('غیر حاضر ' + r.absent + ' دن');
    if (Number(r.leave) > 0) k.push('چھٹی ' + r.leave + ' دن');
    if (Number(r.late) > 0) k.push('لیٹ ' + r.late + ' بار');
    return k.join(' · ') || 'حاضری';
  }

  function markSeen(id) {
    const s = getSeen();
    if (!s.includes(id)) { s.push(id); setSeen(s); }
    const el = document.querySelector(`#alertBanner .ac[data-aid="${id}"]`);
    if (el) {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(() => {
        el.remove();
        const box = document.getElementById('alertBanner');
        if (box && !box.querySelector('.ac')) box.remove();
      }, 400);
    }
    if (timers.has(id)) { clearTimeout(timers.get(id)); timers.delete(id); }
  }

  const io = ('IntersectionObserver' in window) ? new IntersectionObserver(entries => {
    entries.forEach(en => {
      const id = Number(en.target.dataset.aid);
      if (en.isIntersecting) {
        if (!timers.has(id)) timers.set(id, setTimeout(() => markSeen(id), 4000));
      } else if (timers.has(id)) {
        clearTimeout(timers.get(id)); timers.delete(id);
      }
    });
  }, { threshold: 0.6 }) : null;

  function show() {
    const v = document.getElementById('view');
    if (!v) return;
    const seen = getSeen();
    const list = rows.filter(r => !seen.includes(r.id));
    let box = document.getElementById('alertBanner');
    if (!list.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.id = 'alertBanner'; }
    box.innerHTML = `<h3>📢 اسکول کا پیغام</h3><div class="ac-grid">` +
      list.map(r => `<div class="ac" data-aid="${r.id}">
        <div class="ac-top">
          <span class="ac-kind">${esc(kindText(r))}</span>
          <span class="ac-date">${fd(r.alert_date)}</span>
          <button class="ac-x" data-close="${r.id}">✖ دیکھ لیا</button>
        </div>
        <div class="ac-msg">${esc(r.message)}</div>
      </div>`).join('') + `</div>`;
    if (v.firstChild !== box) v.prepend(box);
    if (io) box.querySelectorAll('.ac').forEach(el => io.observe(el));
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-close]');
    if (b) markSeen(Number(b.dataset.close));
  });

  async function fetchAlerts() {
    try {
      if (!state || !state.cur || !state.me) { rows = []; show(); return; }
      const from = iso(new Date(Date.now() - 7 * 864e5));
      const { data, error } = await sb.from('attendance_alerts')
        .select('*')
        .eq('student_id', state.cur)
        .gte('alert_date', from)
        .order('alert_date', { ascending: false })
        .limit(10);
      if (error) return;
      rows = data || [];
      show();
    } catch (e) { /* خاموشی سے نظرانداز */ }
  }

  const v = document.getElementById('view');
  if (v) new MutationObserver(() => show()).observe(v, { childList: true });
  const sel = document.getElementById('stuSel');
  if (sel) sel.addEventListener('change', () => setTimeout(fetchAlerts, 800));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchAlerts(); });
  setTimeout(fetchAlerts, 3000);
  setInterval(fetchAlerts, 60000);
})();

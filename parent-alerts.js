/* والد کی ایپ: ایڈمن کا شائع شدہ حاضری پیغام
   - والد کے تمام بچوں کے پیغام ایک ساتھ دکھتے ہیں (ہر کارڈ پر بچے کا نام)
   - ایک بار دکھے، اگلی بار ایپ کھولنے پر خودکار غائب
   - فوری بند کرنے کا ✖ بٹن
   parent.html کے sb، state، esc، fd، iso، beep استعمال کرتی ہے */
(function () {
  const SEEN_KEY = 'pSeenAlerts';
  const active = new Map();
  let kids = [];
  let kidsAt = 0;
  const kidName = new Map();

  const getSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch (e) { return []; } };
  const setSeen = a => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(a.slice(-300))); } catch (e) {} };

  const css = document.createElement('style');
  css.textContent = `
    #alertBanner{width:100%;margin-bottom:14px;padding:12px;border-radius:20px;box-sizing:border-box;
      background:linear-gradient(135deg,#fdf2f8,#eef2ff,#ecfeff);background-size:200% 200%;
      animation:ab-bg 8s ease infinite;border:2px solid #a78bfa;box-shadow:0 12px 28px rgba(124,58,237,.18)}
    @keyframes ab-bg{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
    .ab-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
    .ab-head h3{margin:0;font-size:17px;color:#4c1d95}
    .ab-bell{display:inline-block;font-size:22px;animation:ac-ring 1.2s ease-in-out 3}
    @keyframes ac-ring{0%,100%{transform:rotate(0)}15%{transform:rotate(14deg)}30%{transform:rotate(-12deg)}45%{transform:rotate(8deg)}60%{transform:rotate(-6deg)}75%{transform:rotate(0)}}
    .ac-grid{display:grid;grid-template-columns:1fr;gap:10px}
    .ac{position:relative;background:#fff;border-radius:16px;padding:12px 12px 12px 14px;min-width:0;
      border-inline-start:6px solid var(--c);box-shadow:0 6px 16px rgba(15,23,42,.08);animation:ac-in .5s ease both;transition:opacity .35s,transform .35s}
    .ac.ac-out{opacity:0;transform:translateX(30px)}
    @keyframes ac-in{from{opacity:0;transform:translateY(-10px) scale(.98)}to{opacity:1;transform:none}}
    .ac-new{position:absolute;top:-9px;left:12px;background:var(--c);color:#fff;font-size:11px;font-weight:800;padding:2px 9px;border-radius:999px;animation:ab-pulse 1.4s infinite}
    @keyframes ab-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
    .ac-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin:4px 0 6px;flex-wrap:wrap}
    .ac-kind{font-weight:800;color:var(--c);font-size:15px;word-break:break-word;flex:1;min-width:0}
    .ac-date{font-size:12px;color:#64748b;white-space:nowrap}
    .ac-kid{font-size:13px;font-weight:800;color:#334155;margin-bottom:6px}
    .ac-x{border:none;background:var(--c);color:#fff;border-radius:50%;width:30px;height:30px;cursor:pointer;font-weight:900;flex:none;font-size:14px}
    .ac-msg{white-space:pre-wrap;word-break:break-word;line-height:1.9;font-size:15px;color:#0f172a}
    @media (min-width:700px){
      .ac-grid{grid-template-columns:1fr 1fr}
      .ac-msg{font-size:16px}
      .ab-head h3{font-size:19px}
    }
  `;
  document.head.appendChild(css);

  function kindOf(r) {
    if (Number(r.absent) > 0) return { t: '❌ غیر حاضری ' + r.absent + ' دن', c: '#e11d48' };
    if (Number(r.leave) > 0) return { t: '🌴 چھٹی ' + r.leave + ' دن', c: '#f59e0b' };
    if (Number(r.late) > 0) return { t: '⏰ لیٹ ' + r.late + ' بار', c: '#8b5cf6' };
    return { t: '📢 حاضری', c: '#0ea5e9' };
  }

  function card(r) {
    const k = kindOf(r);
    const nm = kidName.get(r.student_id) || '';
    return `<div class="ac" data-aid="${r.id}" style="--c:${k.c}">
      <span class="ac-new">نیا</span>
      <div class="ac-top">
        <span class="ac-kind">${esc(k.t)}</span>
        <span class="ac-date">${fd(r.alert_date)}</span>
        <button class="ac-x" data-close="${r.id}" title="بند کریں">✖</button>
      </div>
      ${nm ? `<div class="ac-kid">👦 ${esc(nm)}</div>` : ''}
      <div class="ac-msg">${esc(r.message)}</div>
    </div>`;
  }

  function show() {
    const v = document.getElementById('view');
    if (!v) return;
    const list = [...active.values()].sort((a, b) => b.id - a.id);
    let box = document.getElementById('alertBanner');
    if (!list.length) { if (box) box.remove(); return; }
    if (!box) { box = document.createElement('div'); box.id = 'alertBanner'; }
    box.innerHTML = `<div class="ab-head"><span class="ab-bell">🔔</span><h3>نیا اسکول پیغام (${list.length})</h3></div>
      <div class="ac-grid">${list.map(card).join('')}</div>`;
    if (v.firstChild !== box) v.prepend(box);
  }

  // والد کے تمام بچوں کی فہرست (parent_links سے)، ہر 5 منٹ بعد تازہ
  async function loadKids() {
    if (kids.length && Date.now() - kidsAt < 300000) return kids;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return [];
    const { data: links, error } = await sb.from('parent_links').select('student_id').eq('user_id', user.id);
    if (error || !links) return [];
    kids = links.map(l => l.student_id);
    kidsAt = Date.now();
    if (kids.length) {
      const { data: st } = await sb.from('students').select('id,name').in('id', kids);
      (st || []).forEach(s => kidName.set(s.id, s.name));
    }
    return kids;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-close]');
    if (!b) return;
    const id = Number(b.dataset.close);
    const el = b.closest('.ac');
    if (el) el.classList.add('ac-out');
    setTimeout(() => { active.delete(id); show(); }, el ? 350 : 0);
  });

  async function fetchAlerts() {
    try {
      if (!state || !state.me) return;
      const ids = await loadKids();
      if (!ids.length) return;
      const from = iso(new Date(Date.now() - 7 * 864e5));
      const { data, error } = await sb.from('attendance_alerts')
        .select('*')
        .in('student_id', ids)
        .gte('alert_date', from)
        .order('id', { ascending: false })
        .limit(30);
      if (error || !data) return;
      const seen = getSeen();
      let added = false;
      data.forEach(r => {
        if (!seen.includes(r.id) && !active.has(r.id)) {
          active.set(r.id, r);
          seen.push(r.id);
          added = true;
        }
      });
      if (added) {
        setSeen(seen);
        try { beep(); } catch (e) {}
      }
      show();
    } catch (e) { /* خاموشی سے نظرانداز */ }
  }

  const v = document.getElementById('view');
  if (v) new MutationObserver(() => show()).observe(v, { childList: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchAlerts(); });
  setTimeout(fetchAlerts, 3000);
  setInterval(fetchAlerts, 60000);
})();

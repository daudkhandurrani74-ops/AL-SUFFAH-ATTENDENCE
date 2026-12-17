/* والد کی ایپ: ایڈمن کا شائع شدہ حاضری پیغام نمایاں کارڈ میں دکھانا
   یہ فائل parent.html کے مرکزی کوڈ کے بعد لوڈ ہوتی ہے اور اس کے sb / state / esc / fd استعمال کرتی ہے */
(function () {
  let rows = [];

  function kindText(r) {
    const k = [];
    if (Number(r.absent) > 0) k.push('غیر حاضر ' + r.absent + ' دن');
    if (Number(r.leave) > 0) k.push('چھٹی ' + r.leave + ' دن');
    if (Number(r.late) > 0) k.push('لیٹ ' + r.late + ' بار');
    return k.join(' · ') || 'حاضری';
  }

  function show() {
    const v = document.getElementById('view');
    if (!v) return;
    let box = document.getElementById('alertBanner');
    if (!rows.length) { if (box) box.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'alertBanner';
    }
    box.style.cssText = 'background:linear-gradient(135deg,#fff1f2,#ffe4e6);border:2px solid #e11d48;border-radius:20px;padding:14px;margin-bottom:14px;box-shadow:0 10px 26px rgba(225,29,72,.2)';
    box.innerHTML = `<h3 style="margin:0 0 10px;color:#9f1239;font-size:17px">📢 اسکول کا پیغام</h3>` +
      rows.map(r => `<div style="background:#fff;border-radius:14px;padding:12px;margin-bottom:8px;border-inline-start:6px solid #e11d48">
        <div style="font-weight:800;color:#be123c;margin-bottom:6px">${esc(kindText(r))} <span class="sub">· ${fd(r.alert_date)}</span></div>
        <div style="white-space:pre-wrap;line-height:1.9;font-size:15px;color:#0f172a">${esc(r.message)}</div>
      </div>`).join('');
    if (v.firstChild !== box) v.prepend(box);
  }

  async function fetchAlerts() {
    try {
      if (!state || !state.cur || !state.me) { rows = []; show(); return; }
      const from = iso(new Date(Date.now() - 7 * 864e5));
      const { data, error } = await sb.from('attendance_alerts')
        .select('*')
        .eq('student_id', state.cur)
        .gte('alert_date', from)
        .order('alert_date', { ascending: false })
        .limit(5);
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

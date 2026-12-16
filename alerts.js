/* حاضری الرٹ: مسلسل غیر حاضری، چھٹی، دیر سے آنا
   index.html کے ساتھ alerts.js کے طور پر لوڈ ہوتا ہے، باقی کوڈ میں کوئی تبدیلی نہیں */
(function () {
  const AL = { tab: 'absent', late: 3, rows: [], cur: null };
  const TABS = [
    ['absent', '🚫 مسلسل غیر حاضری'],
    ['leave', '🌴 چھٹی پر موجود'],
    ['late', '⏰ دیر سے آنے والے']
  ];
  const dd = s => (s ? prettyDate(String(s).slice(0, 10)) : '—');
  const tabLabel = k => (TABS.find(t => t[0] === k) || [])[1] || '';

  /* ٹول بار میں نیا بٹن */
  function addButton() {
    const tb = document.querySelector('.toolbar');
    if (!tb || document.getElementById('alertBtn')) return;
    const b = document.createElement('button');
    b.id = 'alertBtn';
    b.className = 'btn b-red';
    b.textContent = '🔔 حاضری الرٹ / Attendance alerts';
    b.onclick = openAlerts;
    tb.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton);
  else addButton();

  function pickPhone(s) {
    return [s.mobile, s.sim_number].map(normalizePK).find(isValidMobile) || null;
  }

  /* پیغام کے متن: آپ کی بتائی ہوئی عبارت کے مطابق */
  function buildMsg(r) {
    const n = r.s.name;
    if (AL.tab === 'absent') {
      return `محترم والدین، السلام علیکم!\n\nآپ کا بچہ ${n} مسلسل مورخہ ${dd(r.first_day)} سے اسکول سے غیر حاضر ہے۔ براہِ کرم بچے کی غیر حاضری کی وجہ سے اسکول انتظامیہ کو آگاہ کریں اور اس کی حاضری یقینی بنائیں تاکہ اس کا تعلیمی حرج نہ ہو۔\n\nشکریہ\nانتظامیہ الصفہ پبلک ہائی سکول`;
    }
    if (AL.tab === 'leave') {
      return `محترم والدین!\nالسلام علیکم!\nآپ کا بیٹا مورخہ ${dd(r.first_day)} سے ${dd(r.last_day)} تک اسکول سے چھٹی پر ہے۔\nانتظامیہ الصفہ پبلک ہائی سکول`;
    }
    return `محترم والدین!\nالسلام علیکم!\nآپ کا بچہ مسلسل اسکول دیر سے پہنچ رہا ہے۔ براہِ کرم اس بات کو یقینی بنائیں کہ بچہ روزانہ مقررہ وقت پر اسکول پہنچے، کیونکہ تاخیر سے آنے کی وجہ سے اس کی تعلیمی سرگرمیاں متاثر ہوتی ہیں۔\nشکریہ\nانتظامیہ الصفہ پبلک ہائی سکول`;
  }

  function detail(r) {
    if (AL.tab === 'absent') return `${r.days} دن · از ${dd(r.first_day)}`;
    if (AL.tab === 'leave') return `${dd(r.first_day)} تا ${dd(r.last_day)} (${r.days} دن)`;
    return `${r.days} بار: ${(r.dates || []).map(dd).join('، ') || '—'}`;
  }

  /* ڈیٹا: ویو + طلباء + لاگ */
  async function loadRows() {
    const { data: vw, error } = await sb.from('attendance_alert_view').select('*').eq('alert_kind', AL.tab);
    if (error) throw error;
    const { data: stu, error: e2 } = await sb.from('students')
      .select('id,name,admission_no,class_id,section,mobile,sim_number,father_name')
      .eq('is_active', true).eq('status', 'active');
    if (e2) throw e2;
    const sMap = new Map((stu || []).map(s => [s.id, s]));
    const cid = state.classId, sec = curSec();

    let rows = (vw || []).map(r => ({ ...r, s: sMap.get(r.student_id) }))
      .filter(r => r.s)
      .filter(r => cid === 'all' || String(r.s.class_id) === String(cid))
      .filter(r => sec === 'all' || sectionName(r.s.section) === sec)
      .filter(r => AL.tab !== 'late' || Number(r.days) >= AL.late);

    const ids = rows.map(r => r.student_id);
    rows.forEach(r => { r.dates = []; r.sent = null; });

    if (ids.length) {
      if (AL.tab === 'late') {
        const { data: at } = await sb.from('attendance').select('student_id,date')
          .eq('status', 'T').in('student_id', ids)
          .gte('date', addDays(state.date, -60)).lte('date', state.date).order('date');
        const m = new Map();
        (at || []).forEach(a => {
          if (!m.has(a.student_id)) m.set(a.student_id, []);
          m.get(a.student_id).push(a.date);
        });
        rows.forEach(r => { r.dates = m.get(r.student_id) || []; });
      }
      const { data: logs } = await sb.from('alert_message_log')
        .select('student_id,alert_date,sent_at').eq('alert_kind', AL.tab).in('student_id', ids);
      const lm = new Map((logs || []).map(l => [l.student_id + '|' + String(l.alert_date).slice(0, 10), l.sent_at]));
      rows.forEach(r => { r.sent = lm.get(r.student_id + '|' + String(r.first_day).slice(0, 10)) || null; });
    }

    const clsIdx = s => state.classes.findIndex(c => String(c.id) === String(s.class_id));
    rows.sort((a, b) => (clsIdx(a.s) - clsIdx(b.s)) || byAdm(a.s, b.s));
    return rows;
  }

  /* پینل: ٹیب، حد، فہرست */
  function renderPanel() {
    const tabs = TABS.map(([k, l]) =>
      `<button class="btn ${AL.tab === k ? 'b-publish' : 'b-dark'}" data-al="tab" data-t="${k}">${l}</button>`).join(' ');
    const clsName = state.classId === 'all' ? 'تمام کلاسیں' : classNameOf(Number(state.classId));
    $('alWrap').innerHTML = `
      <div class="row2">${tabs}</div>
      <div class="row2">
        ${AL.tab === 'late' ? `<label>دیر کی حد (بار) <select data-al="late">${[3, 4, 5, 6].map(n => `<option value="${n}" ${n === AL.late ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
        <button class="btn b-blue sm" data-al="refresh">🔄 تازہ کریں</button>
        <span class="hint">جماعت: ${esc(clsName)} · ${prettyDate(state.date)}</span>
      </div>
      <div id="alList" class="tw"><p class="hint">⏳ لوڈ ہو رہا ہے...</p></div>`;
    loadList();
  }

  async function loadList() {
    const box = $('alList');
    if (!box) return;
    try { AL.rows = await loadRows(); }
    catch (e) { box.innerHTML = `<p class="warn">${esc(e.message)}</p>`; return; }
    if (!AL.rows.length) { box.innerHTML = '<p class="ok">اس ٹیب میں کوئی طالب علم نہیں ✅</p>'; return; }
    box.innerHTML = `<table>
      <tr><th>#</th><th>نام</th><th>جماعت</th><th>والد</th><th>رابطہ</th><th>تفصیل</th><th>پیغام</th><th>عمل</th></tr>
      ${AL.rows.map((r, i) => {
        const ph = pickPhone(r.s);
        return `<tr>
          <td>${i + 1}</td>
          <td><b>${esc(r.s.name)}</b><div class="hint">${esc(r.s.admission_no)}</div></td>
          <td>${esc(classNameOf(r.s.class_id))}${sectionName(r.s.section) ? ' · ' + sectionName(r.s.section) : ''}</td>
          <td>${esc(r.s.father_name || '—')}</td>
          <td>${esc(ph || r.s.mobile || '—')}${ph ? '' : ' <span class="warn">❌</span>'}</td>
          <td style="text-align:start">${esc(detail(r))}</td>
          <td>${r.sent ? `<span class="chip P">✅ ${fdt(r.sent)}</span>` : '<span class="chip L">بھیجا نہیں</span>'}</td>
          <td class="nowrap">
            <button class="btn sm b-dark" data-al="prev" data-i="${i}">👁 Preview</button>
            <button class="btn sm b-green" data-al="copy" data-i="${i}">📋 Copy</button>
            <button class="btn sm b-wa" data-al="prev" data-i="${i}">📲 WhatsApp</button>
          </td>
        </tr>`;
      }).join('')}
    </table>`;
  }

  /* Preview: ایڈمن متن بدل سکتا ہے، بھیجنا ایڈمن کی منظوری سے ہی ہوتا ہے */
  function openPreview(r) {
    AL.cur = r;
    const ph = pickPhone(r.s);
    openModal(`📨 ${r.s.name} — ${tabLabel(AL.tab)}`, `
      <p class="hint">پیغام قابلِ ترمیم ہے۔ دیکھ کر ہی بھیجیں۔ نمبر: ${esc(ph || 'درست نہیں')}</p>
      <textarea id="alTxt" rows="10" style="width:100%;direction:rtl;font-size:15px">${esc(buildMsg(r))}</textarea>
      ${r.sent ? `<p class="warn">⚠️ یہ پیغام ${fdt(r.sent)} کو پہلے بھیجا جا چکا ہے۔</p>` : ''}
      <div class="ma">
        <button class="btn b-dark" id="alCopy">📋 Copy</button>
        <button class="btn b-wa" id="alSend" ${ph ? '' : 'disabled'}>📲 WhatsApp پر بھیجیں</button>
      </div>`);
    $('alCopy').onclick = () => copyText($('alTxt').value);
    $('alSend').onclick = sendAlert;
  }

  async function sendAlert() {
    const r = AL.cur;
    if (!r) return;
    const txt = $('alTxt').value.trim();
    const ph = pickPhone(r.s);
    if (!ph || !txt) return toast('نمبر یا متن درست نہیں', true);
    if (r.sent && !confirm('یہ پیغام پہلے بھیجا جا چکا ہے۔ دوبارہ بھیجیں؟')) return;
    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(txt)}`, '_blank');
    const { error } = await sb.from('alert_message_log').upsert({
      student_id: r.student_id,
      alert_kind: AL.tab,
      alert_date: String(r.first_day).slice(0, 10),
      sent_by: state.user.id,
      sent_at: new Date().toISOString()
    }, { onConflict: 'student_id,alert_kind,alert_date' });
    if (error) return toast('ریکارڈ محفوظ نہ ہو سکا: ' + error.message, true);
    plog('alerts', `${tabLabel(AL.tab)} پیغام بھیجا: ${r.s.name} (${r.s.admission_no})`);
    toast('✅ پیغام بھیجا گیا اور ریکارڈ ہو گیا');
    openAlerts();
  }

  function openAlerts() {
    openModal('🔔 حاضری الرٹ — والدین کو پیغامات', '<div id="alWrap"></div>');
    renderPanel();
  }

  /* ایک ہی ہینڈلر: ٹیب، تازہ کریں، Preview، Copy، حد */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-al]');
    if (!b) return;
    const a = b.dataset.al;
    if (a === 'tab') { AL.tab = b.dataset.t; renderPanel(); return; }
    if (a === 'refresh') { loadList(); return; }
    const r = AL.rows[Number(b.dataset.i)];
    if (!r) return;
    if (a === 'copy') return copyText(buildMsg(r));
    if (a === 'prev') return openPreview(r);
  });
  document.addEventListener('change', e => {
    if (e.target && e.target.dataset && e.target.dataset.al === 'late') {
      AL.late = Number(e.target.value);
      loadList();
    }
  });
})();

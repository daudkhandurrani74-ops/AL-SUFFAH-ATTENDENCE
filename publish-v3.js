/* حاضری: شائع کریں بغیر پیش نظارہ کے، اور شائع شدہ بچے فہرست سے غائب
   index.html میں publish-v2.js کے بعد لوڈ ہوتی ہے (یہ اس کی جگہ لیتی ہے) */
(function () {
  const isStaffMissing = s => ['A', 'L', 'T'].includes(state.att.get(s.id));

  // 1) شائع کریں: بغیر پیش نظارہ کے، براہِ راست بھیجیں
  window.openPublish = async function (list) {
    const f = list.filter(d => isStaffMissing(d.s));
    if (!f.length) return toast('منتخب بچوں میں آج غیر حاضر / چھٹی / لیٹ کوئی نہیں', true);
    if (!confirm(`${f.length} والدین کو پیغام شائع کریں؟`)) return;

    const rows = f.map(d => ({
      student_id: d.s.id,
      alert_date: state.date,
      days: d.days,
      absent: d.kinds.A,
      leave: d.kinds.L,
      late: d.kinds.T,
      message: messageText(d.s.name, state.att.get(d.s.id) || 'A', state.date),
      lang: state.msgLang,
      created_by: state.user.id,
      updated_at: new Date().toISOString()
    }));

    const { error } = await sb.from('attendance_alerts').upsert(rows, { onConflict: 'student_id,alert_date' });
    if (error) return toast(error.message, true);

    plog('alerts', `والدین کو پیغام شائع: ${rows.length} بچے · ${prettyDate(state.date)}`);
    rows.forEach(r => { state.dashChk.delete(r.student_id); state.absChk.delete(r.student_id); });
    closeModal();
    toast(`✅ ${rows.length} والدین کو پیغام شائع ہو گیا`);
    await loadDay();
  };

  // 2) ڈیش بورڈ: صرف فہرست، شائع شدہ حصہ (پیش نظارہ) مکمل ختم
  window.renderDashboard = function () {
    const list = state.dash;
    if (!list.length) { $('dashBox').innerHTML = ''; return; }
    const selN = list.filter(d => state.dashChk.has(d.s.id)).length;
    $('dashBox').innerHTML = `<div class="dash"><h3>🚨 ${lang === 'ur'
      ? `مسلسل ${DASH_MIN_DAYS} یا زیادہ دن غیر حاضر / چھٹی / لیٹ`
      : `${DASH_MIN_DAYS}+ consecutive days absent / leave / late`} (${list.length})</h3>
      <div class="row2">
        <button class="btn b-dark sm" data-dchkall="1">✔ سب چنیں</button>
        <button class="btn b-dark sm" data-dchknone="1">✖ ہٹائیں</button>
        <button class="btn b-publish" data-dpub="1">📢 شائع کریں (منتخب: ${selN})</button>
      </div>
      <div class="tw"><table>
        <tr><th>✔</th><th>#</th><th>Name</th><th>Class</th><th>Adm</th><th>Days</th><th>A</th><th>L</th><th>T</th><th>Remarks</th><th>Send</th></tr>
        ${list.map((d, i) => `<tr>
          <td><input type="checkbox" data-dchk="${d.s.id}" ${state.dashChk.has(d.s.id) ? 'checked' : ''} style="width:18px;height:18px"></td>
          <td>${i + 1}</td><td><b>${esc(d.s.name)}</b></td>
          <td>${esc(classNameOf(d.s.class_id))}${sectionName(d.s.section) ? ' · ' + sectionName(d.s.section) : ''}</td>
          <td>${esc(d.s.admission_no)}</td><td><b class="warn">${d.days}</b></td>
          <td>${d.kinds.A}</td><td>${d.kinds.L}</td><td>${d.kinds.T}</td>
          <td>${state.remarkCount.get(d.s.id) || 0}</td>
          <td class="nowrap">
            <button class="btn sm b-wa" data-dwa="${d.s.id}">📲 WA</button>
            <button class="btn sm b-sms" data-dsms="${d.s.id}">📱 SMS</button>
          </td></tr>`).join('')}
      </table></div>
      <div class="ma"><button class="btn b-dark" data-dashall="1">📨 All (one by one)</button></div>
    </div>`;
  };
})();

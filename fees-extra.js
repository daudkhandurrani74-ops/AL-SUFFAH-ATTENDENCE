/* فیس: (1) بل ایڈٹ ٹیبل میں Total balance کا کالم، (2) ایڈوانس مہینوں کے ووچر
   fees.html کے آخر میں لوڈ ہوتی ہے۔ sb، state، $، openM، money، owedOf، billFor، vsOf، pKey، isOpen، pad، MU، ME، toast، plog استعمال کرتی ہے */
(function () {

  /* ---------- 1) بل ایڈٹ ٹیبل میں Total balance ---------- */
  // موجودہ drawMassEdit ہر بار بنتا ہے؛ ہم اس کے بعد ہر قطار میں بیلنس کا خانہ شامل کرتے ہیں
  const origDraw = window.drawMassEdit;
  window.drawMassEdit = function () {
    origDraw();
    const tbl = document.querySelector('#meBody table.bedit');
    if (!tbl || !state.massRows) return;
    const hdr = tbl.querySelector('tr');
    if (hdr && !hdr.querySelector('.bal-h')) {
      const th = document.createElement('th');
      th.className = 'bal-h';
      th.textContent = 'Total balance / کل بیلنس';
      hdr.insertBefore(th, hdr.lastElementChild);
    }
    tbl.querySelectorAll('tr[data-i]').forEach(tr => {
      const i = Number(tr.dataset.i);
      const r = state.massRows[i];
      if (!r) return;
      const cell = document.createElement('td');
      cell.className = 'bal-c';
      const bal = owedOf(r.s.id);
      cell.innerHTML = `<input type="number" min="0" data-f="bal" value="${bal}">`;
      tr.insertBefore(cell, tr.lastElementChild);
      const inp = cell.querySelector('input');
      inp.addEventListener('input', () => {
        const orig = String(bal);
        if (String(inp.value) !== orig) { cell.classList.add('chg'); tr.querySelector('.st').textContent = '✏️ تبدیل'; }
        else cell.classList.remove('chg');
      });
    });
  };

  // محفوظ کرتے وقت: اگر بیلنس بدلا ہو تو وہ فرق "پچھلا بقایا" میں ایڈجسٹ ہو
  // (ہم بیلنس = پچھلا بقایا + اس ماہ کا بقایا، اس لیے نیا پچھلا بقایا = نیا بیلنس − اس ماہ کا بقایا)
  const origSave = window.saveMassEdit;
  window.saveMassEdit = async function () {
    const tbl = document.querySelector('#meBody table.bedit');
    const rows = tbl ? [...tbl.querySelectorAll('tr[data-i]')] : [];
    const fixed = [];
    for (const tr of rows) {
      const bi = tr.querySelector('[data-f="bal"]');
      if (!bi) continue;
      const r = state.massRows[Number(tr.dataset.i)];
      if (!r) continue;
      const newBal = Math.max(0, Number(bi.value || 0));
      if (Math.abs(newBal - owedOf(r.s.id)) < 0.001) continue;
      const cur = billFor(r.s);
      if (!cur) continue;
      const thisMonthDue = Number(cur.v.outstanding || 0);
      const newPrev = Math.max(0, newBal - thisMonthDue);
      const prevField = tr.querySelector('[data-f="prev"]');
      if (prevField) {
        prevField.value = newPrev;
        tr.querySelector('.st').textContent = '✏️ تبدیل';
      }
      fixed.push(r.s.name);
    }
    if (fixed.length) plog('balance-edit', `کل بیلنس تبدیل: ${fixed.join('، ')}`);
    return origSave();
  };

  /* ---------- 2) ایڈوانس مہینوں کے ووچر ---------- */
  // "بل" ٹیب کے ٹول بار میں ایڈوانس کنٹرول شامل
  function addAdvanceControls() {
    const btn = document.getElementById('massEditBtn');
    if (!btn || document.getElementById('advBox')) return;
    const wrap = document.createElement('div');
    wrap.id = 'advBox';
    wrap.className = 'row2';
    wrap.style.cssText = 'border:2px dashed #0f766e;border-radius:10px;padding:8px;margin-top:8px;background:#f0fdfa';
    wrap.innerHTML = `
      <b>📅 ایڈوانس فیس / Advance fee</b>
      <label>مہینے / Months
        <select id="advN">${[2,3,4,5,6,7,8,9,10,11,12].map(n => `<option value="${n}">${n}</option>`).join('')}</select>
      </label>
      <button class="btn b-teal" id="advBtn">📅 ایڈوانس ووچر بنائیں (انفرادی)</button>
      <span class="hint">پہلے بچہ منتخب کریں (📒 یا ✏️ کے ذریعے)، پھر دبائیں۔ اگلے مہینے موجودہ مہینے کے بعد بنیں گے۔</span>
      <div class="hint" id="advInfo"></div>`;
    btn.parentElement.parentElement.appendChild(wrap);
    document.getElementById('advBtn').onclick = openAdvance;
  }

  // ایک بچے کے لیے ایڈوانس: ماہانہ فیس موجودہ کلاس/کسٹم فیس کے مطابق
  async function openAdvance() {
    const pick = (window.state && window.state.qSel) || null;
    const list = state.students.filter(s => !(s.status === 'exited')).sort((a, b) => a.name.localeCompare(b.name));
    const opts = list.map(s => `<option value="${s.id}" ${pick && pick.id === s.id ? 'selected' : ''}>${esc(s.name)} · ${esc(s.admission_no)}</option>`).join('');
    const n = Number(document.getElementById('advN').value || 3);
    openM('📅 ایڈوانس ووچر / Advance vouchers', `
      <label>طالب علم / Student<select id="advS">${opts}</select></label>
      <div class="help">📌 ہر مہینے کی رقم وہی ہوگی جو اس کی موجودہ ماہانہ فیس ہے (کسٹم یا کلاس)۔ پہلے سے موجود ووچر تبدیل نہیں ہوں گے۔</div>
      <div id="advPrev" class="hint"></div>
      <div class="ma"><button class="btn b-green" id="advGo">💾 ${n} مہینوں کے ووچر بنائیں</button></div>`);
    const sel = document.getElementById('advS');
    const showPrev = () => {
      const s = state.students.find(x => String(x.id) === sel.value);
      const p = period();
      const fee = s && Number(s.monthly_fee) > 0 ? Number(s.monthly_fee) : clsBase(s.class_id);
      const lines = [];
      for (let i = 0; i < n; i++) {
        const { y, m } = addMonth(p.y, p.m, i);
        const exists = vsOf(s.id).some(v => v.fee_year === y && v.fee_month === m);
        lines.push(`${MU[m-1]} ${y}: ${money(fee)}${exists ? ' (پہلے سے موجود — چھوڑا جائے گا)' : ''}`);
      }
      document.getElementById('advPrev').innerHTML = lines.join('<br>');
    };
    sel.onchange = showPrev;
    showPrev();
    document.getElementById('advGo').onclick = () => createAdvance(Number(sel.value), n);
  }

  function addMonth(y, m, add) {
    const t = (y * 12 + (m - 1)) + add;
    return { y: Math.floor(t / 12), m: (t % 12) + 1 };
  }

  async function createAdvance(sid, n) {
    const s = state.students.find(x => x.id === sid);
    if (!s) return toast('طالب علم نہیں ملا', true);
    const p = period();
    const fee = Number(s.monthly_fee) > 0 ? Number(s.monthly_fee) : clsBase(s.class_id);
    const rows = [];
    for (let i = 0; i < n; i++) {
      const { y, m } = addMonth(p.y, p.m, i);
      if (vsOf(s.id).some(v => v.fee_year === y && v.fee_month === m)) continue;
      rows.push({ student_id: s.id, fee_year: y, fee_month: m, base_fee: fee, one_time_fee: 0, sibling_discount: 0, concession: 0, fine: 0, credit_applied: 0 });
    }
    if (!rows.length) return toast('سب مہینوں کے ووچر پہلے سے موجود ہیں', true);
    const { error } = await sb.from('fee_vouchers').upsert(rows, { onConflict: 'student_id,fee_year,fee_month' });
    if (error) return toast('ناکام: ' + error.message, true);
    plog('advance', `ایڈوانس ووچر: ${s.name} (${s.admission_no}) · ${rows.length} مہینے`);
    document.getElementById('modal').hidden = true;
    toast(`✅ ${rows.length} ایڈوانس ووچر بن گئے`);
    loadAll();
  }

  // ہر بار جب "بل" ٹیب کھلے تو کنٹرول موجود ہوں
  const origShow = window.showTab;
  window.showTab = function (n) {
    origShow(n);
    if (n === 'bills') addAdvanceControls();
  };
  addAdvanceControls();
})();

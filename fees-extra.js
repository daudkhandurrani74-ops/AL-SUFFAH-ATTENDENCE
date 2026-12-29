/* فیس: یکساں بیلنس، ایڈٹ آل بلز میں کل بیلنس، صفر فیس کی نشاندہی، ایڈوانس ووچر
   fees.html کے آخر میں لوڈ ہوتی ہے۔ fees.html کے متغیرات اور فنکشنز استعمال کرتی ہے۔ */
(function () {

  /* ---------- یکساں حساب ----------
     کل بیلنس = منتخب مہینے تک کے تمام ووچر کا باقی بقایا (مستقبل کے ایڈوانس شامل نہیں) */
  const balUpTo = (sid, y, m) => vsOf(sid)
    .filter(v => pKey(v.fee_year, v.fee_month) <= pKey(y, m))
    .reduce((a, v) => a + Number(v.outstanding || 0), 0);
  const balNow = sid => { const p = period(); return balUpTo(sid, p.y, p.m); };
  const paidAny = sid => vsOf(sid).some(v => Number(v.paid || 0) > 0);

  /* ---------- خلاصہ (Summary) ---------- */
  async function loadCash(p) {
    const from = new Date(p.y, p.m - 1, 1).toISOString();
    const to = new Date(p.y, p.m, 1).toISOString();
    const { data, error } = await sb.from('fee_payments').select('amount').gte('paid_at', from).lt('paid_at', to);
    const el = document.getElementById('cashKpi');
    if (!el) return;
    el.innerHTML = `<b>${error ? '—' : money((data || []).reduce((a, x) => a + Number(x.amount), 0))}</b><span>اس مہینے میں وصول (نقد)</span>`;
  }

  window.renderGen = function () {
    const p = period();
    const inM = state.vouchers.filter(v => v.fee_year === p.y && v.fee_month === p.m);
    const billed = inM.reduce((a, v) => a + Number(v.amount_due || 0), 0);
    const paidOn = inM.reduce((a, v) => a + Number(v.paid || 0), 0);
    const rows = filt();
    const bal = rows.reduce((a, s) => a + balNow(s.id), 0);
    const defs = rows.filter(s => balNow(s.id) > 0).length;
    const kp = (l, v) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    setT('kpis',
      kp(`ووچر — ${ME[p.m - 1]} ${p.y}`, inM.length) +
      kp('واجب (اس مہینے کے بل)', money(billed)) +
      kp('اس مہینے کے بلوں پر ادا', money(paidOn)) +
      kp('کل بیلنس (اس مہینے تک)', money(bal)) +
      kp('ڈیفالٹرز', defs) +
      '<div class="kpi" id="cashKpi"><b>…</b><span>اس مہینے میں وصول (نقد)</span></div>');
    loadCash(p);
    const body = rows.map((s, i) => {
      const b = billFor(s);
      const bl = balNow(s.id);
      return `<tr><td>${i + 1}</td><td>${esc(s.name)}</td><td>${esc(s.admission_no)}</td><td>${esc(cls(s.class_id))}</td><td>${esc(s.section || '—')}</td>
        <td>${b ? money(b.v.amount_due) : '—'}</td>
        <td>${money(vsOf(s.id).reduce((a, v) => a + Number(v.paid || 0), 0))}</td>
        <td><b style="color:${bl > 0 ? '#dc2626' : '#16a34a'}">${money(bl)}</b></td>
        <td><button class="btn sm b-blue" data-act="pd" data-id="${s.id}">📑</button></td></tr>`;
    }).join('');
    setT('sumT', `<table><tr><th>#</th><th>Name</th><th>Adm</th><th>Class</th><th>Section</th><th>Billed (this month)</th><th>Paid (all)</th><th>Total balance (as of month)</th><th>Action</th></tr>${body}</table>`);
  };

  /* ---------- بلز ---------- */
  window.renderBills = function () {
    const q = $('bQ').value.trim().toLowerCase();
    const list = filt().filter(s => !q || s.name.toLowerCase().includes(q) || String(s.admission_no).toLowerCase().includes(q) || String(s.mobile || '').includes(q));
    setT('bTb', list.map((s, i) => {
      const b = billFor(s);
      if (!b) return '';
      const prev = Number(b.prevAmt || 0), cur = Number(b.v.outstanding || 0);
      const total = prev + cur;
      if (total <= 0) return '';
      const st = Number(b.v.paid || 0) > 0 ? '🟠 Partial' : '❌ Unpaid';
      const zero = Number(b.v.base_fee || 0) === 0 ? ' <span style="color:#dc2626">⚠️ فیس صفر</span>' : '';
      return `<tr>
        <td><input type="checkbox" data-chk="${s.id}" ${state.checked.has(s.id) ? 'checked' : ''}></td>
        <td>${i + 1}</td><td>${esc(s.name)}${zero}</td><td>${esc(s.admission_no)}</td>
        <td>${esc(cls(s.class_id))} · ${esc(s.section || '—')}</td>
        <td>${money(b.v.amount_due)}</td><td>${money(prev)}</td><td><b>${money(total)}</b></td><td>${st}</td>
        <td class="nw">
          <button class="btn sm b-dark" data-act="prB" data-id="${s.id}">🖨 Bill</button>
          <button class="btn sm b-teal" data-act="imgB" data-id="${s.id}">📷</button>
          <button class="btn sm b-wa" data-act="waB" data-id="${s.id}">✉</button>
          <button class="btn sm b-indigo" data-act="pd" data-id="${s.id}">📒</button>
          <button class="btn sm b-orange" data-act="editBill" data-id="${s.id}">✏️</button>
        </td></tr>`;
    }).join('') || '<tr><td colspan="10">No students</td></tr>');
  };

  /* ---------- ڈیفالٹرز ---------- */
  window.renderDef = function () {
    const min = Number(state.defMin || 0), max = state.defMax === '' ? Infinity : Number(state.defMax);
    const list = filt().filter(s => {
      const bal = balNow(s.id);
      const st = paidAny(s.id) ? 'partial' : 'unpaid';
      return bal > 0 && bal >= min && bal <= max && st === state.defFilter;
    });
    setT('defCount', `<div class="bigCount">Defaulters: ${list.length}</div>`);
    setT('dTb', list.map((s, i) => {
      const o = balNow(s.id);
      return `<tr class="${rowColor(o)}">
        <td><input type="checkbox" data-dchk="${s.id}" ${state.dChk.has(s.id) ? 'checked' : ''}></td>
        <td>${i + 1}</td><td>${esc(s.name)}</td><td>${esc(s.admission_no)}</td><td>${esc(cls(s.class_id))}</td>
        <td>${esc(s.mobile)}</td><td><b>${money(o)}</b></td>
        <td>${paidAny(s.id) ? 'Partial' : 'Not paid'}</td>
        <td class="nw">
          <button class="btn sm b-wa" data-act="dWa" data-id="${s.id}">WA</button>
          <button class="btn sm b-sms" data-act="dSms" data-id="${s.id}">SMS</button>
          <button class="btn sm b-call" data-act="dCall" data-id="${s.id}">📞</button>
        </td></tr>`;
    }).join('') || '<tr><td colspan="9">No defaulters</td></tr>');
  };

  /* ---------- فی رجسٹر ---------- */
  window.registerRows = function (classId) {
    const p = period();
    const list = state.students.filter(s => String(s.class_id) === String(classId) && secOk(s)).sort(byAdm);
    return list.map((s, i) => {
      const b = makeBill(s, p.y, p.m);
      const older = vsOf(s.id)
        .filter(x => pKey(x.fee_year, x.fee_month) < pKey(p.y, p.m) && Number(x.outstanding) > 0)
        .sort((a, c) => pKey(a.fee_year, a.fee_month) - pKey(c.fee_year, c.fee_month));
      const pastTxt = older.map(x => `${isOpen(x) ? 'پچھلا بقایا / Previous due' : `${MU[x.fee_month - 1]} ${x.fee_year} (${ME[x.fee_month - 1]} ${x.fee_year})`}: ${money(x.outstanding)}`).join('<br>') || '—';
      return { sr: i + 1, adm: s.admission_no, name: s.name, father: s.father_name || '—', cur: b ? Number(b.v.amount_due) : 0, past: pastTxt, bal: balNow(s.id) };
    });
  };

  /* ---------- ایڈٹ آل بلز: کل بیلنس کے ساتھ ---------- */
  window.drawMassEdit = function () {
    const cid = Number($('meCls').value), sec = $('meSec').value;
    const list = state.students.filter(s => String(s.class_id) === String(cid) && (sec === 'all' || (s.section || '') === sec)).sort(byAdm);
    state.massRows = list.map(s => {
      const b = billFor(s);
      const r = { s, has: !!b, fee: 0, sib: 0, con: 0, fine: 0, prev: 0, cur: 0, bal: balNow(s.id) };
      if (b) {
        r.fee = Number(b.v.base_fee || 0);
        r.sib = Number(b.v.sibling_discount || 0);
        r.con = Number(b.v.concession || 0);
        r.fine = Number(b.v.fine || 0);
        r.prev = Number(b.prevAmt || 0);
        r.cur = Number(b.v.outstanding || 0);
      }
      return r;
    });
    if (!state.massRows.length) { $('meBody').innerHTML = '<p class="hint">اس کلاس میں کوئی طالب علم نہیں</p>'; return; }
    const inp = (f, v, dis) => `<input type="number" min="0" data-f="${f}" value="${v}" ${dis ? 'disabled' : ''} style="width:95px">`;
    $('meBody').innerHTML = `<table class="bedit">
      <tr><th>#</th><th>Adm</th><th>Name</th>
        <th>${bi('fee', 'both')}</th><th>${bi('sib', 'both')}</th><th>${bi('conc', 'both')}</th><th>${bi('fine', 'both')}</th>
        <th>${bi('pastDue', 'both')}</th><th><span class="ur">کل بیلنس</span> / Total balance</th><th>Status</th></tr>
      ${state.massRows.map((r, i) => `<tr data-i="${i}">
        <td>${i + 1}</td><td>${esc(r.s.admission_no)}</td>
        <td>${esc(r.s.name)}${r.has && r.fee === 0 ? ' <span style="color:#dc2626">⚠️ فیس صفر</span>' : ''}</td>
        <td>${inp('fee', r.fee, !r.has)}</td><td>${inp('sib', r.sib, !r.has)}</td>
        <td>${inp('con', r.con, !r.has)}</td><td>${inp('fine', r.fine, !r.has)}</td>
        <td>${inp('prev', r.prev, !r.has)}</td><td>${inp('bal', r.bal, !r.has)}</td>
        <td class="st">${r.has ? '—' : 'ووچر نہیں'}</td></tr>`).join('')}
    </table>`;

    $('meBody').querySelectorAll('tr[data-i]').forEach(tr => {
      const r = state.massRows[Number(tr.dataset.i)];
      if (!r.has) return;
      const g = f => Number(tr.querySelector(`[data-f="${f}"]`).value || 0);
      const setVal = (f, v) => { tr.querySelector(`[data-f="${f}"]`).value = Math.round(v * 100) / 100; };
      // اس مہینے کا بقایا فیس/رعایت/جرمانہ کی تبدیلی کے مطابق
      const curOut = () => r.cur + ((g('fee') - r.fee) - (g('sib') - r.sib) - (g('con') - r.con) + (g('fine') - r.fine));
      const mark = () => {
        const changed = g('fee') !== r.fee || g('sib') !== r.sib || g('con') !== r.con || g('fine') !== r.fine || g('prev') !== r.prev || g('bal') !== r.bal;
        tr.querySelector('.st').textContent = changed ? '✏️ تبدیل' : '—';
      };
      tr.addEventListener('input', e => {
        const f = e.target.dataset.f;
        if (f === 'bal') setVal('prev', Math.max(0, g('bal') - curOut()));
        else setVal('bal', Math.max(0, curOut() + g('prev')));
        mark();
      });
    });
  };

  window.saveMassEdit = async function () {
    const p = period();
    const rows = [...$('meBody').querySelectorAll('tr[data-i]')];
    const changed = rows.filter(tr => tr.querySelector('.st').textContent.includes('تبدیل'));
    if (!changed.length) return toast('کوئی تبدیلی نہیں / No changes', true);
    let ok = 0;
    const fail = [];
    for (const tr of changed) {
      const r = state.massRows[Number(tr.dataset.i)];
      const g = f => Number(tr.querySelector(`[data-f="${f}"]`).value || 0);
      const cur = billFor(r.s);
      if (!cur) { fail.push(`${r.s.name}: ووچر نہیں`); continue; }
      const row = { base_fee: g('fee'), sibling_discount: g('sib'), concession: g('con'), fine: g('fine') };
      const old = { base_fee: cur.v.base_fee, sibling_discount: cur.v.sibling_discount, concession: cur.v.concession, fine: cur.v.fine };
      const { error } = await sb.from('fee_vouchers').update(row).eq('id', cur.v.id);
      if (error) { fail.push(`${r.s.name}: ${error.message}`); continue; }
      const want = Math.max(0, g('prev'));
      if (Math.abs(want - Number(cur.prevAmt || 0)) > 0.001) {
        const pre = await applyPrevDue(r.s.id, want, Number(cur.prevAmt || 0));
        if (pre.error) { fail.push(`${r.s.name}: پچھلا بقایا ${pre.error}`); continue; }
        pushUndo(`${r.s.name}: پچھلا بقایا`, pre.undo);
      }
      pushUndo(`${r.s.name}: بل`, async () => {
        const { error: e2 } = await sb.from('fee_vouchers').update(old).eq('id', cur.v.id);
        if (e2) throw e2;
      });
      ok++;
      plog('bill-edit-mass', `${r.s.name} (${r.s.admission_no}) ${MU[p.m - 1]} ${p.y} بل/بیلنس ترمیم`);
    }
    updUndo();
    if (fail.length) $('meBody').insertAdjacentHTML('afterbegin', `<div class="warnBox">${fail.map(esc).join('<br>')}</div>`);
    toast(`✅ ${ok} بل محفوظ${fail.length ? `، ${fail.length} ناکام` : ''}`, fail.length > 0);
    await loadAll();
    window.drawMassEdit();
  };

  /* ---------- ایڈوانس ووچر (منتخب مہینے کے بعد کے مہینے) ---------- */
  function addMonth(y, m, add) {
    const t = (y * 12 + (m - 1)) + add;
    return { y: Math.floor(t / 12), m: (t % 12) + 1 };
  }

  function addAdvanceControls() {
    const btn = document.getElementById('massEditBtn');
    if (!btn || document.getElementById('advBox')) return;
    const wrap = document.createElement('div');
    wrap.id = 'advBox';
    wrap.className = 'row2';
    wrap.style.cssText = 'border:2px dashed #0f766e;border-radius:10px;padding:8px;margin-top:8px;background:#f0fdfa';
    wrap.innerHTML = `<b>📅 ایڈوانس فیس / Advance fee</b>
      <label>مہینے / Months
        <select id="advN">${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => `<option value="${n}">${n}</option>`).join('')}</select>
      </label>
      <button class="btn b-teal" id="advBtn">📅 ایڈوانس ووچر بنائیں (انفرادی)</button>
      <span class="hint">پہلے بچہ منتخب کریں، پھر دبائیں۔ ووچر منتخب مہینے کے بعد کے مہینوں کے بنیں گے۔</span>`;
    btn.parentElement.parentElement.appendChild(wrap);
    document.getElementById('advBtn').onclick = openAdvance;
  }

  async function openAdvance() {
    const n = Number(document.getElementById('advN').value || 3);
    const pick = state.qSel || null;
    const opts = state.students.slice().sort(byAdm).map(s =>
      `<option value="${s.id}" ${pick && pick.id === s.id ? 'selected' : ''}>${esc(s.name)} · ${esc(s.admission_no)}</option>`).join('');
    openM('📅 ایڈوانس ووچر / Advance vouchers', `
      <label>طالب علم / Student<select id="advS">${opts}</select></label>
      <div class="help">📌 ہر مہینے کی رقم اس کی موجودہ ماہانہ فیس ہوگی۔ پہلے سے موجود ووچر تبدیل نہیں ہوں گے۔</div>
      <div id="advPrev" class="hint"></div>
      <div class="ma"><button class="btn b-green" id="advGo">💾 ${n} مہینوں کے ووچر بنائیں</button></div>`);
    const sel = document.getElementById('advS');
    const showPrev = () => {
      const s = state.students.find(x => String(x.id) === sel.value);
      if (!s) return;
      const p = period();
      const fee = Number(s.monthly_fee) > 0 ? Number(s.monthly_fee) : clsBase(s.class_id);
      const lines = [];
      for (let i = 1; i <= n; i++) {
        const q = addMonth(p.y, p.m, i);
        const exists = vsOf(s.id).some(v => v.fee_year === q.y && v.fee_month === q.m);
        lines.push(`${MU[q.m - 1]} ${q.y}: ${money(fee)}${exists ? ' (پہلے سے موجود — چھوڑا جائے گا)' : ''}`);
      }
      document.getElementById('advPrev').innerHTML = lines.join('<br>');
    };
    sel.onchange = showPrev;
    showPrev();
    document.getElementById('advGo').onclick = () => createAdvance(Number(sel.value), n);
  }

  async function createAdvance(sid, n) {
    const s = state.students.find(x => x.id === sid);
    if (!s) return toast('طالب علم نہیں ملا', true);
    const p = period();
    const fee = Number(s.monthly_fee) > 0 ? Number(s.monthly_fee) : clsBase(s.class_id);
    const rows = [];
    for (let i = 1; i <= n; i++) {
      const q = addMonth(p.y, p.m, i);
      if (vsOf(s.id).some(v => v.fee_year === q.y && v.fee_month === q.m)) continue;
      rows.push({ student_id: s.id, fee_year: q.y, fee_month: q.m, base_fee: fee, one_time_fee: 0, sibling_discount: 0, concession: 0, fine: 0, credit_applied: 0 });
    }
    if (!rows.length) return toast('سب مہینوں کے ووچر پہلے سے موجود ہیں', true);
    const { error } = await sb.from('fee_vouchers').upsert(rows, { onConflict: 'student_id,fee_year,fee_month' });
    if (error) return toast('ناکام: ' + error.message, true);
    plog('advance', `ایڈوانس ووچر: ${s.name} (${s.admission_no}) · ${rows.length} مہینے`);
    $('modal').hidden = true;
    toast(`✅ ${rows.length} ایڈوانس ووچر بن گئے`);
    loadAll();
  }

  const origShow = window.showTab;
  window.showTab = function (n) {
    origShow(n);
    if (n === 'bills') addAdvanceControls();
  };
  addAdvanceControls();
})();

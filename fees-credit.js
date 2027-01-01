/* فیس: منفی بقایا (زائد ادائیگی) بل میں اور اگلے مہینے کے "پچھلا بقایا" میں
   fees.html کے vsOf، pKey، cls، dShort، pad، state، billFor، $، setT، money، esc، filt استعمال کرتی ہے */
(function () {

  // بل: پچھلے تمام مہینوں کا مثبت اور منفی بقایا شامل
  window.makeBill = function (s, y, m) {
    const vs = vsOf(s.id);
    const v = vs.find(x => x.fee_year === y && x.fee_month === m);
    if (!v) return null;
    const k = pKey(y, m);
    const older = vs
      .filter(x => pKey(x.fee_year, x.fee_month) < k && Math.abs(Number(x.outstanding || 0)) > 0.001)
      .sort((a, b) => pKey(a.fee_year, a.fee_month) - pKey(b.fee_year, b.fee_month));
    const prevAmt = older.reduce((a, x) => a + Number(x.outstanding || 0), 0);
    const total = prevAmt + Number(v.amount_due || 0);
    const rem = prevAmt + Number(v.outstanding || 0);
    const paid = total - rem;
    const payLines = vs
      .filter(x => (state.allocBy.get(x.id) || []).length)
      .sort((a, b) => pKey(a.fee_year, a.fee_month) - pKey(b.fee_year, b.fee_month))
      .map(x => ({
        y: x.fee_year, m: x.fee_month,
        items: state.allocBy.get(x.id).filter(i => i.at)
          .sort((p, q) => new Date(p.at) - new Date(q.at))
          .map(i => ({ amt: i.amt, d: dShort(i.at) }))
      }))
      .filter(pl => pl.items.length);
    return { s, v, y, m, older, prevAmt, total, paid, rem, cls: cls(s.class_id), due: `10/${pad(m)}/${y}`, note: '', payLines };
  };

  // بلز کی فہرست: منفی بقایا والے بل بھی دکھیں؛ مکمل ادا شدہ (صفر بیلنس) چھپیں
  window.renderBills = function () {
    const q = $('bQ').value.trim().toLowerCase();
    const list = filt().filter(s => !q || s.name.toLowerCase().includes(q) || String(s.admission_no).toLowerCase().includes(q) || String(s.mobile || '').includes(q));
    setT('bTb', list.map((s, i) => {
      const b = billFor(s);
      if (!b) return '';
      const rem = Number(b.rem || 0);
      if (!(Math.abs(rem) > 0.001 || Number(b.paid || 0) === 0)) return '';
      const st = rem < -0.001 ? '💚 Credit (زائد)' : rem <= 0.001 ? '✅ Paid' : Number(b.paid || 0) > 0 ? '🟠 Partial' : '❌ Unpaid';
      const zero = Number(b.v.base_fee || 0) === 0 ? ' <span style="color:#dc2626">⚠️ فیس صفر</span>' : '';
      return `<tr>
        <td><input type="checkbox" data-chk="${s.id}" ${state.checked.has(s.id) ? 'checked' : ''}></td>
        <td>${i + 1}</td><td>${esc(s.name)}${zero}</td><td>${esc(s.admission_no)}</td>
        <td>${esc(cls(s.class_id))} · ${esc(s.section || '—')}</td>
        <td>${money(b.v.amount_due)}</td><td>${money(b.prevAmt)}</td><td><b style="color:${rem < 0 ? '#047857' : 'inherit'}">${money(rem)}</b></td>
        <td>${st}</td>
        <td class="nw">
          <button class="btn sm b-dark" data-act="prB" data-id="${s.id}">🖨 Bill</button>
          <button class="btn sm b-teal" data-act="imgB" data-id="${s.id}">📷</button>
          <button class="btn sm b-wa" data-act="waB" data-id="${s.id}">✉</button>
          <button class="btn sm b-indigo" data-act="pd" data-id="${s.id}">📒</button>
          <button class="btn sm b-orange" data-act="editBill" data-id="${s.id}">✏️</button>
        </td></tr>`;
    }).join('') || '<tr><td colspan="10">No students</td></tr>');
  };
})();

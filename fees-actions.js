/* فیس: کلیئر ڈیو اور ماہانہ بل حذف کے بٹن
   fees.html کے sb، state، $، period، toast، loadAll، plog، MU، showTab استعمال کرتی ہے */
(function () {
  function addBar() {
    const anchor = document.getElementById('massEditBtn');
    if (!anchor || document.getElementById('actBox')) return;
    const box = document.createElement('div');
    box.id = 'actBox';
    box.className = 'row2';
    box.style.cssText = 'border:2px solid #dc2626;border-radius:10px;padding:8px;margin-top:8px;background:#fff5f5';
    box.innerHTML = `<b>⚙️ بقایا / مہینہ</b>
      <button class="btn b-red" id="clrBtn">🧹 کلیئر ڈیو / Clear dues</button>
      <button class="btn b-red" id="delMonBtn">🗑 یہ مہینہ حذف / Delete month</button>
      <span class="hint">کلیئر: بل ٹیب میں ٹک شدہ بچے، ورنہ منتخب کلاس/سیکشن۔ حذف: منتخب مہینہ، کلاس/سیکشن۔</span>`;
    anchor.parentElement.parentElement.appendChild(box);
    document.getElementById('clrBtn').onclick = clearDues;
    document.getElementById('delMonBtn').onclick = deleteMonth;
  }

  const scopeLabel = () => {
    const c = $('pC'), s = $('pS');
    const cname = c.value === 'all' ? 'تمام کلاسیں' : c.selectedOptions[0].textContent;
    return s.value === 'all' ? cname : `${cname} · ${s.value}`;
  };

  async function clearDues() {
    const ids = [...state.bChk];
    const cid = $('pC').value, sec = $('pS').value;
    const targets = ids.length
      ? ids.map(id => ({ p_student: id, p_class: null, p_section: null }))
      : [{ p_student: null, p_class: cid === 'all' ? null : Number(cid), p_section: sec === 'all' ? null : sec }];
    const label = ids.length ? `${ids.length} ٹک شدہ بچے` : scopeLabel();
    if (!confirm(`${label} کا سارا مثبت بقایا کلیئر کریں؟\nیہ ادائیگی کے طور پر ریکارڈ ہوگا اور ہر ماڈیول میں صفر ہو جائے گا۔`)) return;
    let done = 0;
    for (const t of targets) {
      const { data, error } = await sb.rpc('fee_clear_dues', t);
      if (error) return toast('ناکام: ' + error.message, true);
      done += Number(data || 0);
    }
    plog('dues-clear', `${label}: ${done} کھاتے کلیئر`);
    state.bChk.clear();
    toast(`✅ ${done} کھاتے کلیئر ہو گئے`);
    loadAll();
  }

  async function deleteMonth() {
    const p = period();
    const cid = $('pC').value, sec = $('pS').value;
    const label = `${MU[p.m - 1]} ${p.y} · ${scopeLabel()}`;
    if (!confirm(`${label} کے ماہانہ بل حذف کریں؟\nادائیگیوں کا متعلقہ حصہ واپس ہوگا، اور مہینہ دوبارہ بن سکے گا۔`)) return;
    const word = prompt('تصدیق کے لیے "حذف" لکھیں');
    if (word !== 'حذف') return toast('منسوخ', true);
    const { data, error } = await sb.rpc('fee_delete_month', {
      p_year: p.y, p_month: p.m,
      p_student: null,
      p_class: cid === 'all' ? null : Number(cid),
      p_section: sec === 'all' ? null : sec
    });
    if (error) return toast('ناکام: ' + error.message, true);
    plog('month-delete', `${label}: ${data}`);
    toast('🗑 ' + (data || 'حذف ہو گیا'));
    loadAll();
  }

  const origShow = window.showTab;
  window.showTab = function (n) {
    origShow(n);
    if (n === 'bills') addBar();
  };
  addBar();
})();

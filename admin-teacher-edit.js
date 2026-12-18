/* ایڈمن: ٹیچرز کی فہرست میں ایڈٹ اور ڈیلیٹ کے بٹن
   admin.html کے موجودہ fn، logEvt، loadTeachers، toast، L، normalizePK، isValidMobile استعمال کرتی ہے */
(function () {
  const tbl = document.getElementById('tTb');
  if (!tbl) return;

  function addHeader() {
    const th = tbl.closest('table').querySelector('thead tr');
    if (th && !th.querySelector('.ed-h')) {
      const h = document.createElement('th');
      h.className = 'ed-h';
      h.textContent = L('عمل', 'Actions');
      th.appendChild(h);
    }
  }

  function decorate() {
    addHeader();
    tbl.querySelectorAll('tr').forEach(tr => {
      if (tr.dataset.ed) return;
      if (!tr.querySelector('[data-act="perm"]')) return;
      tr.dataset.ed = '1';
      const td = document.createElement('td');
      td.style.whiteSpace = 'nowrap';
      td.innerHTML = `<button class="btn sm gold" data-tact="edit">✏️ ${L('ایڈٹ', 'Edit')}</button>
        <button class="btn sm bad" data-tact="del">🗑️ ${L('ڈیلیٹ', 'Delete')}</button>`;
      tr.appendChild(td);
    });
  }
  new MutationObserver(decorate).observe(tbl, { childList: true });
  decorate();

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-tact]');
    if (!b) return;
    const tr = b.closest('tr');
    const perm = tr.querySelector('[data-act="perm"]');
    const uid = perm.dataset.id;
    const name = perm.dataset.name;
    const phone = tr.cells[1].textContent.trim();

    if (b.dataset.tact === 'edit') {
      const newName = prompt(L('نیا نام', 'New name'), name);
      if (newName === null) return;
      const newPhone = prompt(L('نیا موبائل نمبر (03xxxxxxxxx)', 'New mobile (03xxxxxxxxx)'), phone);
      if (newPhone === null) return;
      const ph = normalizePK(newPhone);
      if (!newName.trim()) return toast(L('نام لکھیں', 'Enter name'), true);
      if (!isValidMobile(ph)) return toast(L('موبائل نمبر درست نہیں', 'Invalid mobile'), true);
      const r = await fn({ action: 'update_teacher', uid, name: newName.trim(), phone: ph });
      if (!r.ok) return toast(L('ناکام: ', 'Failed: ') + r.msg, true);
      await logEvt('admin', 'teacher edited', `${name} → ${newName.trim()} (${ph}) · ${r.data.changed || 0} جگہ نمبر بدلا`);
      toast(L(`✅ تبدیل ہو گیا (${r.data.changed || 0} جگہ نمبر اپڈیٹ)`, `✅ Updated (${r.data.changed || 0} places)`));
      loadTeachers();
      return;
    }

    if (b.dataset.tact === 'del') {
      if (!confirm(L(`"${name}" کا اکاؤنٹ ڈیلیٹ کریں؟ طلباء اور حاضری محفوظ رہیں گے۔`, `Delete account "${name}"? Students and attendance will be kept.`))) return;
      const r = await fn({ action: 'delete_teacher', uid });
      if (!r.ok) return toast(L('ناکام: ', 'Failed: ') + r.msg, true);
      await logEvt('admin', 'teacher deleted', `${name} (${phone})`);
      toast(L('🗑️ اکاؤنٹ ڈیلیٹ ہو گیا', '🗑️ Account deleted'));
      loadTeachers();
    }
  });
})();

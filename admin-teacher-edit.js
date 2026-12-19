/* ایڈمن: ٹیچرز ٹیب
   - نیا ٹیچر: نمبر + نام، لاگ اِن = موبائل، پاس ورڈ 123456، پھر لنک بھیجیں
   - موجودہ ٹیچر: 🔗 لنک، ✏️ ایڈٹ، 🗑️ ڈیلیٹ
   - لنک WhatsApp اور SMS دونوں پر */
(function () {
  const tbl = document.getElementById('tTb');
  if (!tbl) return;
  const APP = 'https://al-suffah-attendence.vercel.app/';

  function inviteText(name, phone) {
    const local = localNum(phone);
    if (lang === 'ur') return `السلام علیکم ${name}!\nالصفہ پبلک ہائی اسکول کی حاضری ایپ میں آپ کا ٹیچر اکاؤنٹ تیار ہے۔\n\nایپ کا لنک: ${APP}\nلاگ اِن نمبر: ${local}\nپاس ورڈ: 123456\n\nلاگ اِن کے بعد پاس ورڈ ضرور بدل لیں۔\n\nشکریہ، الصفہ پبلک ہائی اسکول`;
    return `Assalam o Alaikum ${name}!\nYour teacher account for AL SUFFAH PUBLIC HIGH SCHOOL attendance app is ready.\n\nApp link: ${APP}\nLogin mobile: ${local}\nPassword: 123456\n\nPlease change your password after login.\n\nThank you, Al Suffah High School`;
  }

  function showChoice(name, phone) {
    const ph = normalizePK(phone);
    const txt = inviteText(name, ph);
    $('mT').textContent = L('ٹیچر کو لنک بھیجیں', 'Send link to teacher');
    $('mB').innerHTML = `<p class="hint">${L('پیغام تیار ہے۔ جس طریقے سے بھیجنا ہو وہ دبائیں۔', 'Message is ready. Tap the way you want to send it.')}</p>
      <div class="row" style="justify-content:flex-start;margin-top:10px">
        <button class="btn wa" id="chWa">📲 WhatsApp</button>
        <button class="btn blue" id="chSms">✉️ SMS</button>
      </div>`;
    $('modal').hidden = false;
    $('chWa').onclick = () => window.open(`https://wa.me/${ph}?text=${encodeURIComponent(txt)}`, '_blank');
    $('chSms').onclick = () => {
      const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
      location.href = `sms:+${ph}${iOS ? '&' : '?'}body=${encodeURIComponent(txt)}`;
    };
  }

  // نیا ٹیچر: موجودہ "جوڑیں" بٹن کا عمل بدلیں
  const oldBtn = document.getElementById('linkBtn');
  if (oldBtn) {
    const nb = oldBtn.cloneNode(true);
    oldBtn.parentNode.replaceChild(nb, oldBtn);
    nb.onclick = async () => {
      const ph = normalizePK($('tPhone').value.trim());
      const name = $('tName').value.trim();
      if (!isValidMobile(ph)) return toast(L('موبائل نمبر درست نہیں', 'Invalid mobile'), true);
      if (!name) return toast(L('نام لکھیں', 'Enter name'), true);
      const r = await fn({ action: 'create_teacher', phone: ph, name });
      if (!r.ok) return toast(L('ناکام: ', 'Failed: ') + r.msg, true);
      await logEvt('admin', r.data.existed ? 'teacher role added' : 'teacher account created', `${name} (${ph})`);
      toast(L('✅ ٹیچر اکاؤنٹ تیار ہے', '✅ Teacher account ready'));
      $('tPhone').value = ''; $('tName').value = '';
      await loadTeachers();
      showChoice(name, ph);
    };
  }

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
      td.innerHTML = `<button class="btn sm wa" data-tact="link">🔗 ${L('لنک', 'Link')}</button>
        <button class="btn sm gold" data-tact="edit">✏️ ${L('ایڈٹ', 'Edit')}</button>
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

    if (b.dataset.tact === 'link') {
      if (!confirm(L('اس ٹیچر کا پاس ورڈ 123456 کر کے لنک بھیجیں؟', 'Set password to 123456 and send link?'))) return;
      const r = await fn({ action: 'reset_raw', uid });
      if (!r.ok) return toast(L('ناکام: ', 'Failed: ') + r.msg, true);
      showChoice(name, phone);
      return;
    }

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

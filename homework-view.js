/* ہوم ورک: 👁 دیکھیں / ترمیم کا بٹن اور ترمیم کا فارم
   index.html کے sb، state، $، toast، esc، prettyDate، plog، openModal، closeModal، classNameOf، loadHwList استعمال کرتی ہے */
(function () {
  function attachButtons() {
    const box = document.getElementById('hwList');
    if (!box) return;
    box.querySelectorAll('button[data-hwdel]').forEach(del => {
      const td = del.closest('td');
      if (!td || td.querySelector('[data-hwview]')) return;
      const b = document.createElement('button');
      b.className = 'btn sm b-indigo';
      b.dataset.hwview = del.dataset.hwdel;
      b.textContent = '👁 دیکھیں / ترمیم';
      b.style.marginInlineEnd = '4px';
      td.insertBefore(b, del);
    });
  }
  new MutationObserver(attachButtons).observe(document.getElementById('modal') || document.body, { childList: true, subtree: true });

  async function openHw(id) {
    const { data: h, error } = await sb.from('homework').select('*').eq('id', id).maybeSingle();
    if (error || !h) return toast('ہوم ورک نہیں ملا', true);

    let who = '—';
    if (h.created_by) {
      const { data: p } = await sb.from('user_profiles').select('full_name,phone').eq('user_id', h.created_by).maybeSingle();
      if (p) who = p.full_name || p.phone;
    }

    openModal('📚 ہوم ورک کی تفصیل', `
      <p class="hint">ٹیچر: <b>${esc(who)}</b> · کلاس: <b>${esc(classNameOf(h.class_id) || '—')}</b>${h.published ? ' · <span class="ok">📢 شائع شدہ</span>' : ' · <span class="warn">شائع نہیں ہوا</span>'}</p>
      <div class="grid2">
        <label>مضمون / Subject<input id="hvSubj" value="${esc(h.subject || '')}"></label>
        <label>تاریخ / Date<input id="hvDate" type="date" value="${esc(h.hw_date || '')}"></label>
      </div>
      <label>کام / Task<textarea id="hvTask" rows="4" style="width:100%">${esc(h.task || '')}</textarea></label>
      <p class="hint">ترمیم کے بعد والدین کو دوبارہ بیل نہیں جائے گی۔ بدلی ہوئی تفصیل ایپ میں اسی وقت نظر آئے گی۔</p>
      <div class="ma">
        <button class="btn b-green" id="hvSave">💾 محفوظ کریں</button>
      </div>`);

    document.getElementById('hvSave').onclick = async () => {
      const subj = document.getElementById('hvSubj').value.trim();
      const task = document.getElementById('hvTask').value.trim();
      const date = document.getElementById('hvDate').value;
      if (!subj || !task) return toast('مضمون اور کام خالی نہ ہوں', true);
      const { error: ue } = await sb.from('homework')
        .update({ subject: subj, task: task, hw_date: date || h.hw_date })
        .eq('id', id);
      if (ue) return toast('محفوظ نہیں ہوا: ' + ue.message, true);
      plog('homework', `ہوم ورک ترمیم (id ${id}): ${subj}`);
      toast('✅ ہوم ورک محفوظ ہو گیا');
      closeModal();
      if (typeof loadHwList === 'function') loadHwList();
    };
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hwview]');
    if (!b) return;
    openHw(Number(b.dataset.hwview));
  });
})();

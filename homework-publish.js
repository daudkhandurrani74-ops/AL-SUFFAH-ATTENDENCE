/* ہوم ورک: ہوم ورک کی فہرست میں 📢 شائع کریں کا بٹن
   index.html کے sb، state، $، toast، esc، prettyDate، plog، openModal استعمال کرتی ہے */
(function () {
  function ensureHwPanel() {
    const hwBtn = document.getElementById('hwBtn');
    if (!hwBtn) return;
  }

  async function publishHw(id, btn) {
    if (!confirm('یہ ہوم ورک والدین کی ایپ میں شائع ہوگا اور بیل بجے گی۔ جاری رکھیں؟')) return;
    btn.disabled = true;
    const { error } = await sb.from('homework')
      .update({ published: true, published_at: new Date().toISOString() })
      .eq('id', id);
    btn.disabled = false;
    if (error) return toast('شائع نہیں ہوا: ' + error.message, true);
    plog('homework', `ہوم ورک شائع (id ${id})`);
    toast('📢 ہوم ورک والدین کو بھیج دیا گیا');
    if (typeof loadHwList === 'function') loadHwList();
  }

  // ہوم ورک کی فہرست کی ہر قطار میں بٹن شامل کریں (loadHwList فہرست دوبارہ بنائے تو بھی)
  const obs = new MutationObserver(() => {
    const box = document.getElementById('hwList');
    if (!box) return;
    box.querySelectorAll('tr[data-hw-row]').forEach(() => {});
    box.querySelectorAll('button[data-hwdel]').forEach(delBtn => {
      const td = delBtn.closest('td');
      if (!td || td.querySelector('[data-hwpub]')) return;
      const id = delBtn.dataset.hwdel;
      const pub = document.createElement('button');
      pub.className = 'btn sm b-publish';
      pub.dataset.hwpub = id;
      pub.textContent = '📢 شائع کریں';
      pub.style.marginInlineEnd = '4px';
      td.insertBefore(pub, delBtn);
    });
  });
  const modal = document.getElementById('modal');
  if (modal) obs.observe(modal, { childList: true, subtree: true });

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hwpub]');
    if (!b) return;
    publishHw(Number(b.dataset.hwpub), b);
  });
})();

/* ٹیچر: index.html کے ہیڈر میں "🔑 پاس ورڈ بدلیں" بٹن */
(function () {
  function add() {
    const h = document.querySelector('header .user');
    if (!h || document.getElementById('pwBtn')) return;
    const b = document.createElement('button');
    b.id = 'pwBtn';
    b.className = 'btn b-indigo';
    b.textContent = '🔑 پاس ورڈ بدلیں';
    b.onclick = async () => {
      const p = prompt('نیا پاس ورڈ (کم از کم 6 حروف یا ہندسے)');
      if (!p) return;
      if (p.length < 6) return toast('کم از کم 6 حروف لکھیں', true);
      const { data, error } = await sb.functions.invoke('parent-admin', { body: { action: 'self_raw', password: p } });
      if (error || (data && data.error)) return toast('ناکام: ' + ((data && data.error) || error.message), true);
      toast('✅ پاس ورڈ بدل گیا');
    };
    h.appendChild(b);
  }
  setInterval(add, 1000);
})();

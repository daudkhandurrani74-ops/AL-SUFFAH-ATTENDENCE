/* ایڈمن: ٹیچرز کی فہرست میں وہ تمام اکاؤنٹ جن کے پاس ٹیچر کا کردار ہو
   (چاہے ان کا بنیادی کردار والد ہو)۔ باقی بٹن اور عمل جوں کے توں رہیں گے۔ */
window.loadTeachers = async function () {
  const [a, b] = await Promise.all([
    sb.from('user_profiles').select('*').eq('role', 'teacher'),
    sb.from('user_profiles').select('*').contains('roles', ['teacher'])
  ]);
  const err = (a.error || b.error);
  if (err) return toast(err.message, true);

  const map = new Map();
  [...(a.data || []), ...(b.data || [])].forEach(t => map.set(t.user_id, t));
  const list = [...map.values()]
    .filter(t => t.role !== 'admin' && !(t.roles || []).includes('admin'))
    .sort((x, y) => String(x.phone).localeCompare(String(y.phone)));

  $('tTb').innerHTML = list.map(t => {
    const dual = (t.roles || []).includes('parent') || t.role === 'parent';
    return `<tr>
      <td>${esc(t.full_name || '—')}${dual ? `<div class="hint" style="margin:0">👨‍👩‍👧 ${L('والد بھی', 'Also parent')}</div>` : ''}</td>
      <td>${esc(t.phone)}</td>
      <td><span class="chip ${t.is_active ? 'ok-chip' : 'bad-chip'}">${L(t.is_active ? 'فعال' : 'بند', t.is_active ? 'Active' : 'Off')}</span></td>
      <td><button class="btn blue sm" data-act="perm" data-id="${t.user_id}" data-name="${esc(t.full_name || t.phone)}">🔐 ${L('اجازتیں', 'Permissions')}</button></td>
      <td><button class="btn sm ${t.is_active ? 'bad' : 'ok'}" data-act="tToggle" data-id="${t.user_id}" data-on="${t.is_active}">${t.is_active ? '⛔ ' + L('بند کریں', 'Disable') : '✅ ' + L('کھولیں', 'Enable')}</button></td>
    </tr>`;
  }).join('') || `<tr><td colspan="5">${L('کوئی ٹیچر نہیں جوڑا گیا', 'No teacher linked')}</td></tr>`;
};

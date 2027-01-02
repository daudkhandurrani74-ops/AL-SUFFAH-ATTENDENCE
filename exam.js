/* امتحان: امتحانی اقسام اور امتحانات کا انتظام (صرف ایڈمن) */
const SUPABASE_URL = 'https://mjwnyvaofwyhrhkrmifz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_sXLOkuE5Bzpdx2HNQnzQ-Q_PFeiaVW4';
const DOMAIN = '@suffah.com';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let TYPES = [], EXAMS = [];

function toast(m, err = false) {
  const el = $('toast'); el.textContent = m; el.className = 'show' + (err ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 3000);
}
function normalizePK(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = '92' + d.slice(1);
  else if (d.length === 10 && d.startsWith('3')) d = '92' + d;
  return d;
}
const isValidMobile = n => /^92\d{10}$/.test(normalizePK(n));

/* ---------- لاگ اِن اور ایڈمن کی جانچ ---------- */
$('lBtn').onclick = async () => {
  $('lMsg').textContent = '';
  const ph = normalizePK($('lPhone').value.trim());
  if (!isValidMobile(ph)) return $('lMsg').textContent = 'موبائل نمبر درست نہیں';
  const { error } = await sb.auth.signInWithPassword({ email: ph + DOMAIN, password: $('lPass').value });
  if (error) $('lMsg').textContent = 'نمبر یا پاس ورڈ غلط ہے';
};
$('logout').onclick = () => sb.auth.signOut();
$('lPass').addEventListener('keydown', e => { if (e.key === 'Enter') $('lBtn').click(); });

async function handle(session) {
  if (!session) { $('login').hidden = false; $('app').hidden = true; return; }
  const { data: isAdm } = await sb.rpc('has_role', { p_uid: session.user.id, p_role: 'admin' });
  if (!isAdm) { await sb.auth.signOut(); return toast('صرف ایڈمن کے لیے', true); }
  $('login').hidden = true; $('app').hidden = false;
  loadAll();
}

/* ---------- ٹیب ---------- */
function showTab(t) {
  $('secTypes').hidden = t !== 'types';
  $('secExams').hidden = t !== 'exams';
  $('tTypes').classList.toggle('off', t !== 'types');
  $('tExams').classList.toggle('off', t !== 'exams');
}
$('tTypes').onclick = () => showTab('types');
$('tExams').onclick = () => showTab('exams');

/* ---------- امتحانی اقسام ---------- */
async function loadTypes() {
  const { data, error } = await sb.from('exam_types').select('*').order('sort_order').order('name');
  if (error) return toast(error.message, true);
  TYPES = data || [];
  fillTypeSelect();
  drawTypes();
}
function drawTypes() {
  const q = $('tSearch').value.trim().toLowerCase();
  const list = TYPES.filter(t => !q || t.name.toLowerCase().includes(q));
  $('typeList').innerHTML = list.length ? `<table>
    <tr><th>#</th><th>نام / Name</th><th>حالت / Status</th><th>عمل / Actions</th></tr>
    ${list.map((t, i) => `<tr>
      <td>${i + 1}</td>
      <td><b>${esc(t.name)}</b></td>
      <td>${t.archived ? '<span class="chip arch-chip">آرکائیو</span>' : `<span class="chip ${t.active ? 'on-chip' : 'off-chip'}">${t.active ? 'فعال' : 'بند'}</span>`}</td>
      <td style="white-space:nowrap">
        <button class="btn sm b-edit" data-tact="edit" data-id="${t.id}">✏️ Edit</button>
        <button class="btn sm b-off" data-tact="toggle" data-id="${t.id}">${t.active ? '⏸ بند' : '▶ کھولیں'}</button>
        <button class="btn sm b-del" data-tact="del" data-id="${t.id}">🗑️ Delete</button>
      </td></tr>`).join('')}
  </table>` : '<p class="hint">کوئی قسم نہیں ملی</p>';
}
$('addTypeBtn').onclick = () => {
  $('typeForm').hidden = false; $('tName').value = ''; $('tName').dataset.id = '';
  $('tMsg').textContent = ''; $('tName').focus();
};
$('tCancel').onclick = () => { $('typeForm').hidden = true; $('tName').dataset.id = ''; };
$('tSearch').oninput = drawTypes;
$('tRefresh').onclick = loadTypes;

$('tSave').onclick = async () => {
  const name = $('tName').value.trim().replace(/\s+/g, ' ');
  const id = $('tName').dataset.id;
  if (!name) return $('tMsg').textContent = 'نام لکھیں / Missing information';
  const dup = TYPES.find(t => t.name.toLowerCase() === name.toLowerCase() && String(t.id) !== id);
  if (dup) return $('tMsg').textContent = 'یہ قسم پہلے سے موجود ہے / Duplicate record';
  const res = id
    ? await sb.from('exam_types').update({ name }).eq('id', Number(id))
    : await sb.from('exam_types').insert({ name, active: true });
  if (res.error) return $('tMsg').textContent = res.error.message;
  toast(id ? '✅ Successfully Updated' : '✅ Successfully Saved');
  $('typeForm').hidden = true; $('tName').dataset.id = '';
  loadTypes();
};

window.editType = null;
$('typeList').addEventListener('click', async e => {
  const b = e.target.closest('[data-tact]'); if (!b) return;
  const t = TYPES.find(x => String(x.id) === b.dataset.id); if (!t) return;
  if (b.dataset.tact === 'edit') {
    $('typeForm').hidden = false; $('tName').value = t.name; $('tName').dataset.id = String(t.id);
    $('tMsg').textContent = 'تبدیل کر کے Save دبائیں'; $('tName').focus();
    return;
  }
  if (b.dataset.tact === 'toggle') {
    const { error } = await sb.from('exam_types').update({ active: !t.active }).eq('id', t.id);
    if (error) return toast(error.message, true);
    toast('✅ Changes Saved'); return loadTypes();
  }
  if (b.dataset.tact === 'del') {
    const { count } = await sb.from('exams').select('id', { count: 'exact', head: true }).eq('exam_type_id', t.id);
    if (count > 0) {
      if (!confirm(`یہ قسم ${count} امتحان(ات) میں استعمال ہو چکی ہے، اس لیے صرف آرکائیو ہوگی۔ جاری رکھیں؟`)) return;
      const { error } = await sb.from('exam_types').update({ archived: true, active: false }).eq('id', t.id);
      if (error) return toast(error.message, true);
      toast('🗃 آرکائیو ہو گئی'); return loadTypes();
    }
    if (!confirm(`"${t.name}" مستقل طور پر حذف کریں؟`)) return;
    const { error } = await sb.from('exam_types').delete().eq('id', t.id);
    if (error) return toast(error.message, true);
    toast('🗑️ Successfully Deleted'); loadTypes();
  }
});

function fillTypeSelect() {
  $('eType').innerHTML = TYPES.filter(t => t.active && !t.archived)
    .map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
}

/* ---------- امتحانات ---------- */
async function loadExams() {
  const { data, error } = await sb.from('exams').select('*, exam_types(name)').order('exam_year', { ascending: false }).order('name');
  if (error) return toast(error.message, true);
  EXAMS = data || [];
  drawExams();
}
function drawExams() {
  const q = $('eSearch').value.trim().toLowerCase();
  const list = EXAMS.filter(e => !q || e.name.toLowerCase().includes(q) || String(e.exam_year).includes(q));
  $('examList').innerHTML = list.length ? `<table>
    <tr><th>#</th><th>نام / Name</th><th>قسم / Type</th><th>سال</th><th>سیشن</th><th>پاس %</th><th>حالت</th><th>عمل / Actions</th></tr>
    ${list.map((e, i) => `<tr style="${e.archived ? 'opacity:.6' : ''}">
      <td>${i + 1}</td>
      <td><b>${esc(e.name)}</b></td>
      <td>${esc(e.exam_types?.name || '—')}</td>
      <td>${esc(e.exam_year)}</td>
      <td>${esc(e.session)}</td>
      <td>${esc(e.passing_pct)}%</td>
      <td><span class="chip ${e.status === 'active' ? 'on-chip' : e.archived ? 'arch-chip' : 'off-chip'}">${esc(e.archived ? 'آرکائیو' : e.status)}</span></td>
      <td style="white-space:nowrap">
        <button class="btn sm b-edit" data-eact="edit" data-id="${e.id}">✏️ Edit</button>
        <button class="btn sm b-del" data-eact="arch" data-id="${e.id}">${e.archived ? '♻️ بحال' : '🗃 Archive'}</button>
      </td></tr>`).join('')}
  </table>` : '<p class="hint">کوئی امتحان نہیں ملا</p>';
}
$('addExamBtn').onclick = () => {
  clearExamForm();
  $('examForm').hidden = false;
  $('eName').focus();
};
function clearExamForm() {
  ['eId','eName','eSession','eYear','eStart','eEnd','eDesc'].forEach(x => $(x).value = '');
  $('ePass').value = 33; $('eStatus').value = 'draft';
  $('eSave').hidden = false; $('eUpdate').hidden = true; $('eMsg').textContent = '';
}
$('eCancel').onclick = () => { $('examForm').hidden = true; clearExamForm(); };
$('eSearchBtn').onclick = drawExams;
$('eSearch').oninput = drawExams;
$('eRefresh').onclick = loadExams;

function examPayload() {
  return {
    name: $('eName').value.trim().replace(/\s+/g, ' '),
    exam_type_id: Number($('eType').value) || null,
    session: $('eSession').value.trim(),
    exam_year: Number($('eYear').value) || null,
    start_date: $('eStart').value || null,
    end_date: $('eEnd').value || null,
    description: $('eDesc').value.trim() || null,
    passing_pct: Number($('ePass').value),
    status: $('eStatus').value
  };
}
function validateExam(p) {
  if (!p.name || !p.exam_type_id || !p.session || !p.exam_year) return 'Missing information: نام، قسم، سیشن اور سال لکھیں';
  if (!(p.passing_pct >= 0 && p.passing_pct <= 100)) return 'پاس فیصد 0 سے 100 کے درمیان ہو';
  if (p.start_date && p.end_date && p.end_date < p.start_date) return 'اختتام آغاز سے پہلے نہیں ہو سکتا';
  return null;
}
$('eSave').onclick = async () => {
  const p = examPayload();
  const err = validateExam(p);
  if (err) return $('eMsg').textContent = err;
  const dup = EXAMS.find(x => x.name.toLowerCase() === p.name.toLowerCase() && x.exam_year === p.exam_year);
  if (dup) return $('eMsg').textContent = 'Duplicate record: یہ امتحان اس سال میں پہلے سے موجود ہے';
  const { error } = await sb.from('exams').insert({ ...p, created_by: null });
  if (error) return $('eMsg').textContent = error.message;
  toast('✅ Successfully Saved');
  $('examForm').hidden = true; clearExamForm();
  loadExams();
};
$('eUpdate').onclick = async () => {
  const id = Number($('eId').value);
  const p = examPayload();
  const err = validateExam(p);
  if (err) return $('eMsg').textContent = err;
  const dup = EXAMS.find(x => x.name.toLowerCase() === p.name.toLowerCase() && x.exam_year === p.exam_year && x.id !== id);
  if (dup) return $('eMsg').textContent = 'Duplicate record';
  const { error } = await sb.from('exams').update(p).eq('id', id);
  if (error) return $('eMsg').textContent = error.message;
  toast('✅ Successfully Updated');
  $('examForm').hidden = true; clearExamForm();
  loadExams();
};
$('examList').addEventListener('click', async e => {
  const b = e.target.closest('[data-eact]'); if (!b) return;
  const x = EXAMS.find(y => String(y.id) === b.dataset.id); if (!x) return;
  if (b.dataset.eact === 'edit') {
    $('examForm').hidden = false;
    $('eId').value = x.id; $('eName').value = x.name; $('eType').value = x.exam_type_id;
    $('eSession').value = x.session; $('eYear').value = x.exam_year;
    $('eStart').value = x.start_date || ''; $('eEnd').value = x.end_date || '';
    $('eDesc').value = x.description || ''; $('ePass').value = x.passing_pct; $('eStatus').value = x.status;
    $('eSave').hidden = true; $('eUpdate').hidden = false; $('eMsg').textContent = 'تبدیلی کریں، پھر Update دبائیں';
    window.scrollTo(0, 0);
    return;
  }
  if (b.dataset.eact === 'arch') {
    const next = !x.archived;
    if (!confirm(next ? `"${x.name}" آرکائیو کریں؟ ریکارڈ محفوظ رہے گا۔` : `"${x.name}" بحال کریں؟`)) return;
    const { error } = await sb.from('exams').update({ archived: next, status: next ? 'closed' : 'draft' }).eq('id', x.id);
    if (error) return toast(error.message, true);
    toast(next ? '🗃 آرکائیو ہو گیا' : '♻️ بحال ہو گیا'); loadExams();
  }
});

/* ---------- شروع ---------- */
async function loadAll() { await loadTypes(); await loadExams(); }
sb.auth.getSession().then(({ data }) => handle(data.session));
sb.auth.onAuthStateChange((_e, s) => handle(s));

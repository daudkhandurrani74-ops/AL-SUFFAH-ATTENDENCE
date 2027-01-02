/* مضامین کی کلاس وار نمبر بندی (صرف ایڈمن)
   - امتحان کی فہرست خالی ہو تو خودکار امتحان بنتا ہے
   - امتحان نہ ہو تو واضح پیغام اور امتحانات کا لنک */
const SUPABASE_URL = 'https://mjwnyvaofwyhrhkrmifz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_sXLOkuE5Bzpdx2HNQnzQ-Q_PFeiaVW4';
const DOMAIN = '@suffah.com';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalizePK = n => { let d = String(n || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '92' + d.slice(1); else if (d.length === 10 && d.startsWith('3')) d = '92' + d; return d; };
const isValidMobile = n => /^92\d{10}$/.test(normalizePK(n));

let EXAMS = [], CLASSES = [], SUBJECTS = [], CFGS = [], EDIT_ID = null;

function toast(m, err = false) {
  const el = $('toast'); el.textContent = m; el.className = 'show' + (err ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.className = '', 3000);
}

/* لاگ اِن */
$('lBtn').onclick = async () => {
  $('lMsg').textContent = '';
  const ph = normalizePK($('lPhone').value.trim());
  if (!isValidMobile(ph)) return $('lMsg').textContent = 'موبائل نمبر درست نہیں';
  const { error } = await sb.auth.signInWithPassword({ email: ph + DOMAIN, password: $('lPass').value });
  if (error) $('lMsg').textContent = 'نمبر یا پاس ورڈ غلط ہے';
};
$('lPass').addEventListener('keydown', e => { if (e.key === 'Enter') $('lBtn').click(); });

async function handle(session) {
  if (!session) { $('login').hidden = false; $('app').hidden = true; return; }
  const { data: isAdm } = await sb.rpc('has_role', { p_uid: session.user.id, p_role: 'admin' });
  if (!isAdm) { await sb.auth.signOut(); return toast('صرف ایڈمن کے لیے', true); }
  $('login').hidden = true; $('app').hidden = false;
  await ensureDefaultExam();
  await loadBase();
}

/* امتحان نہ ہو تو ایک ڈیفالٹ امتحان خودکار بنائیں */
async function ensureDefaultExam() {
  const { count, error } = await sb.from('exams').select('id', { count: 'exact', head: true }).eq('archived', false);
  if (error || (count || 0) > 0) return;
  const { data: types } = await sb.from('exam_types').select('id,name').eq('active', true).order('sort_order').limit(1);
  if (!types || !types.length) return;
  const year = new Date().getFullYear();
  await sb.from('exams').insert({
    name: 'Default Examination ' + year,
    exam_type_id: types[0].id,
    session: year + '-' + (year + 1),
    exam_year: year,
    passing_pct: 33,
    status: 'active'
  });
}

/* بنیادی ڈیٹا */
async function loadBase() {
  const [e, c, s] = await Promise.all([
    sb.from('exams').select('id,name,exam_year,archived').eq('archived', false).order('exam_year', { ascending: false }).order('name'),
    sb.from('classes').select('id,name,sort_order').order('sort_order'),
    sb.from('subjects').select('id,name,active').eq('active', true).order('name')
  ]);
  if (e.error || c.error || s.error) return toast((e.error || c.error || s.error).message, true);
  EXAMS = e.data || [];
  CLASSES = c.data || [];
  SUBJECTS = s.data || [];
  fillSelects();
  await loadConfigs();
}

function fillSelects() {
  const exOpts = EXAMS.map(x => `<option value="${x.id}">${esc(x.name)} (${x.exam_year})</option>`).join('');
  const clOpts = CLASSES.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  const suOpts = SUBJECTS.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  $('cExam').innerHTML = exOpts || `<option value="">— کوئی امتحان نہیں —</option>`;
  $('cClass').innerHTML = clOpts;
  $('cSubject').innerHTML = suOpts || `<option value="">— کوئی مضمون نہیں —</option>`;
  $('fExam').innerHTML = `<option value="all">تمام امتحانات</option>` + exOpts;
  $('fClass').innerHTML = `<option value="all">تمام کلاسیں</option>` + clOpts;
  $('cExamHint').textContent = EXAMS.length ? '' : 'کوئی امتحان نہیں ملا۔ پہلے امتحان بنائیں۔';
  $('cExamHint').innerHTML = EXAMS.length ? '' : 'کوئی امتحان نہیں ملا۔ <a href="exam.html" style="color:#be185d;font-weight:800">📝 امتحان بنانے کے لیے یہاں دبائیں</a>';
}

/* پاس نمبر خودکار */
function updPass() {
  const t = Number($('cTotal').value), p = Number($('cPct').value);
  $('cPass').textContent = (t > 0 && p >= 0) ? Math.round(t * p / 100 * 100) / 100 : '—';
}
$('cTotal').oninput = updPass;
$('cPct').oninput = updPass;

/* نیا مضمون */
$('cAddSubject').onclick = async () => {
  const name = (prompt('نئے مضمون کا نام / Subject name') || '').trim().replace(/\s+/g, ' ');
  if (!name) return;
  if (SUBJECTS.some(x => x.name.toLowerCase() === name.toLowerCase())) return $('cMsg').textContent = 'Duplicate record: یہ مضمون پہلے سے موجود ہے';
  const { error } = await sb.from('subjects').insert({ name, active: true });
  if (error) return $('cMsg').textContent = error.message;
  toast('✅ مضمون شامل ہو گیا');
  await loadBase();
};

/* RESET / CANCEL */
function clearForm() {
  EDIT_ID = null;
  $('cTotal').value = ''; $('cPct').value = ''; $('cPass').textContent = '—';
  $('cSave').hidden = false; $('cUpdate').hidden = true; $('cMsg').textContent = '';
}
$('cCancel').onclick = clearForm;
$('cReset').onclick = () => { clearForm(); $('cExam').selectedIndex = 0; $('cClass').selectedIndex = 0; $('cSubject').selectedIndex = 0; };

/* SAVE */
$('cSave').onclick = async () => {
  const exam_id = Number($('cExam').value), class_id = Number($('cClass').value), subject_id = Number($('cSubject').value);
  const total = Number($('cTotal').value), pct = Number($('cPct').value);
  if (!exam_id) return $('cMsg').textContent = 'امتحان منتخب کریں (اگر فہرست خالی ہو تو اوپر دیا گیا لنک استعمال کریں)';
  if (!class_id) return $('cMsg').textContent = 'کلاس منتخب کریں';
  if (!subject_id) return $('cMsg').textContent = 'مضمون منتخب کریں';
  if (!(total > 0)) return $('cMsg').textContent = 'کل نمبر لکھیں (0 سے زیادہ)';
  if (!(pct >= 0 && pct <= 100)) return $('cMsg').textContent = 'پاس فیصد 0 سے 100 کے درمیان ہو';
  const dup = CFGS.find(x => x.exam_id === exam_id && x.class_id === class_id && x.subject_id === subject_id);
  if (dup) return $('cMsg').textContent = 'Duplicate record: اس امتحان، کلاس اور مضمون کی نمبر بندی پہلے سے موجود ہے (Edit کریں)';
  const { error } = await sb.from('exam_subject_config').insert({ exam_id, class_id, subject_id, total_marks: total, passing_pct: pct });
  if (error) return $('cMsg').textContent = error.message;
  toast('✅ Successfully Saved');
  clearForm(); await loadConfigs();
};

/* UPDATE */
$('cUpdate').onclick = async () => {
  if (!EDIT_ID) return;
  const total = Number($('cTotal').value), pct = Number($('cPct').value);
  if (!(total > 0)) return $('cMsg').textContent = 'کل نمبر 0 سے زیادہ ہو';
  if (!(pct >= 0 && pct <= 100)) return $('cMsg').textContent = 'پاس فیصد 0 سے 100 کے درمیان ہو';
  const old = CFGS.find(x => x.id === EDIT_ID);
  if (!confirm(`پرانی قیمت: کل ${old.total_marks}، پاس ${old.passing_pct}%\nنئی قیمت: کل ${total}، پاس ${pct}%\n\nتبدیل کریں؟`)) return;
  const { error } = await sb.from('exam_subject_config').update({ total_marks: total, passing_pct: pct, updated_at: new Date().toISOString() }).eq('id', EDIT_ID);
  if (error) return $('cMsg').textContent = error.message;
  toast('✅ Successfully Updated');
  clearForm(); await loadConfigs();
};

/* فہرست */
async function loadConfigs() {
  const { data, error } = await sb.from('exam_subject_config')
    .select('id,exam_id,class_id,subject_id,total_marks,passing_pct,passing_marks,exams(name),classes(name),subjects(name)')
    .order('id', { ascending: false });
  if (error) return toast(error.message, true);
  CFGS = data || [];
  drawConfigs();
}
function drawConfigs() {
  const fx = $('fExam').value, fc = $('fClass').value;
  const list = CFGS.filter(x => (fx === 'all' || String(x.exam_id) === fx) && (fc === 'all' || String(x.class_id) === fc));
  $('cfgList').innerHTML = list.length ? `<table>
    <tr><th>#</th><th>امتحان</th><th>کلاس</th><th>مضمون</th><th>کل نمبر</th><th>پاس %</th><th>پاس نمبر</th><th>عمل</th></tr>
    ${list.map((x, i) => `<tr>
      <td>${i + 1}</td><td>${esc(x.exams?.name)}</td><td>${esc(x.classes?.name)}</td><td><b>${esc(x.subjects?.name)}</b></td>
      <td>${x.total_marks}</td><td>${x.passing_pct}%</td><td><b>${x.passing_marks}</b></td>
      <td style="white-space:nowrap">
        <button class="btn sm b-edit" data-act="edit" data-id="${x.id}">✏️ Edit</button>
        <button class="btn sm b-del" data-act="del" data-id="${x.id}">🗑️ Delete</button>
      </td></tr>`).join('')}
  </table>` : '<p class="hint">کوئی نمبر بندی نہیں ملی</p>';
}
$('fExam').onchange = drawConfigs;
$('fClass').onchange = drawConfigs;
$('rRefresh').onclick = loadConfigs;

$('cfgList').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const x = CFGS.find(y => String(y.id) === b.dataset.id); if (!x) return;
  if (b.dataset.act === 'edit') {
    EDIT_ID = x.id;
    $('cExam').value = x.exam_id; $('cClass').value = x.class_id; $('cSubject').value = x.subject_id;
    $('cTotal').value = x.total_marks; $('cPct').value = x.passing_pct; updPass();
    $('cSave').hidden = true; $('cUpdate').hidden = false;
    $('cMsg').textContent = `پرانی قیمت: کل ${x.total_marks}، پاس ${x.passing_pct}%۔ تبدیل کر کے UPDATE دبائیں۔`;
    window.scrollTo(0, 0);
    return;
  }
  if (b.dataset.act === 'del') {
    if (!confirm(`"${x.subjects?.name}" (${x.classes?.name}) کی نمبر بندی حذف کریں؟`)) return;
    const { error } = await sb.from('exam_subject_config').delete().eq('id', x.id);
    if (error) return toast(error.message, true);
    toast('🗑️ Successfully Deleted'); loadConfigs();
  }
});

sb.auth.getSession().then(({ data }) => handle(data.session));
sb.auth.onAuthStateChange((_e, s) => handle(s));

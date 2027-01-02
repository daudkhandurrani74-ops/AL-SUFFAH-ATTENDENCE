/* امتحانات کا بٹن: ایڈمن کے صفحات میں خود بخود شامل ہوتا ہے */
(function () {
  if (document.getElementById('examLinkBtn')) return;
  const b = document.createElement('a');
  b.id = 'examLinkBtn';
  b.href = 'exam.html';
  b.textContent = '📝 امتحانات / Exams';
  b.style.cssText = [
    'position:fixed', 'bottom:16px', 'right:16px', 'z-index:80',
    'background:linear-gradient(135deg,#ec4899,#be185d)', 'color:#fff',
    'padding:12px 16px', 'border-radius:14px', 'font-weight:800',
    'font-size:14px', 'text-decoration:none', 'font-family:Tahoma,Arial,sans-serif',
    'box-shadow:0 6px 0 #9d174d,0 10px 18px rgba(0,0,0,.25)'
  ].join(';');
  document.body.appendChild(b);
})();

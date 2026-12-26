/* إعدادات المتجر */
const CONFIG = {
  TEST_MODE: false,                    // يبقى true حتى نتأكد أن كل شيء يعمل
  WA_NUMBER: '201015180202',          // رقم واتساب استلام الطلبات (للتأكيد)
  FORM_URL: 'https://formspree.io/f/mbgypabd',  // تسجيل كل طلب وإرساله على إيميل المتجر
  STORE: 'نجوم الصغار'
};
const PRODUCTS = {
  named:   {name: 'كُرّاسة كاملة باسم طفلي', price: 99},
  letters: {name: 'كُرّاسة الحروف العربية', price: 25},
  numbers: {name: 'كُرّاسة الأرقام والعدّ', price: 20},
  stories: {name: 'قصص مصوّرة قصيرة للأطفال', price: 25},
  animals: {name: 'رام الله والحيوانات (قصة مصوّرة)', price: 25},
  posters: {name: 'بوسترات الحائط (١٠ بوسترات)', price: 49},
  bundle:  {name: 'باقة التوفير (الكراريس الأربعة)', price: 59}
};
const $ = s => document.querySelector(s);
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

if (CONFIG.TEST_MODE) {
  const b = document.createElement('div');
  b.className = 'testbar';
  b.textContent = 'نسخة تجريبية: المتجر لم يُفتتح بعد، الطلبات الآن للتجربة فقط';
  document.body.prepend(b);
}

/* صندوق عرض الصفحات (lightbox) */
(function () {
  const box = $('#lightbox'), big = $('#lbimg'), x = $('#lbx');
  if (!box || !big) return;
  document.querySelectorAll('.gal img').forEach(img => {
    img.addEventListener('click', () => { big.src = img.src; big.alt = img.alt || ''; box.classList.add('on'); });
  });
  const close = () => box.classList.remove('on');
  if (x) x.addEventListener('click', close);
  box.addEventListener('click', e => { if (e.target === box) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
})();

/* نموذج الطلب */
const form = $('#orderForm');
if (form) {
  const F = form.elements;                 // form.name بيرجع اسم الفورم نفسه، فبنقرأ الحقول من elements
  const calc = () => {
    const checked = [...form.querySelectorAll('input[name=product]:checked')].map(i => i.value);
    let items = checked.slice();
    if (items.includes('bundle')) items = items.filter(i => i === 'bundle');
    const total = items.reduce((s, k) => s + PRODUCTS[k].price, 0);
    const out = $('#total'); if (out) out.textContent = total ? ar(total) + ' جنيه' : 'اختار منتج';
    return {items, total};
  };
  form.addEventListener('change', e => {
    if (e.target.value === 'bundle' && e.target.checked)
      form.querySelectorAll('input[name=product]:not([value=bundle]):not([value=named])').forEach(i => i.checked = false);
    else if (e.target.name === 'product' && e.target.checked)
      form.querySelector('input[value=bundle]').checked = false;
    calc();
  });
  const pre = new URLSearchParams(location.search).get('p');
  if (pre && PRODUCTS[pre]) { const el = form.querySelector('input[value="' + pre + '"]'); if (el) el.checked = true; }
  calc();

  let sending = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    const err = $('#err'); err.textContent = '';
    const name = (F.name.value || '').trim();
    const child = (F.child ? (F.child.value || '') : '').trim();
    let phone = (F.phone.value || '').replace(/[\s\-]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    phone = phone.replace(/^\+?20/, '0');
    const {items, total} = calc();
    if (name.length < 2) { err.textContent = 'اكتب اسمك من فضلك'; return; }
    if (!/^01[0125]\d{8}$/.test(phone)) { err.textContent = 'اكتب رقم واتساب مصري صحيح، مثال: 01012345678'; return; }
    if (!items.length) { err.textContent = 'اختر منتجًا واحدًا على الأقل'; return; }
    if (items.includes('named') && child.length < 2) { err.textContent = 'اكتب اسم الطفل اللي الكراسة تكون باسمه'; return; }
    sending = true;
    const pay = (form.querySelector('input[name=pay]:checked') || {}).value || 'فودافون كاش';
    const list = items.map(k => PRODUCTS[k].name).join(' + ');
    const order = {
      time: new Date().toLocaleString('en-GB', {timeZone: 'Africa/Cairo'}),
      id: 'NS' + Date.now().toString(36).toUpperCase(),
      name, phone, products: list, total, pay, child, notes: (F.notes.value || '').trim(),
      test: CONFIG.TEST_MODE ? 'تجربة' : 'حقيقي'
    };
    const msg = `${CONFIG.TEST_MODE ? '[تجربة] ' : ''}طلب جديد من متجر ${CONFIG.STORE}\n`
      + `رقم الطلب: ${order.id}\nالاسم: ${name}\nواتساب: ${phone}\nالمنتجات: ${list}\n`
      + `الإجمالي: ${total} جنيه\nطريقة الدفع: ${pay}\n`
      + (child ? `اسم الطفل: ${child}\n` : '')
      + (order.notes ? `ملاحظات: ${order.notes}\n` : '');
    const url = `https://wa.me/${CONFIG.WA_NUMBER}?text=${encodeURIComponent(msg)}`;
    form.style.display = 'none';
    $('#done').style.display = 'block';
    $('#orderId').textContent = order.id;
    $('#waLink').href = url;
    // واتساب أولاً حتى لا يتأخر الطلب لو الخدمة بطيئة
    window.open(url, '_blank');
    // تسجيل الطلب في الخلفية: لو فشل، واتساب يكون فتح عادي
    try {
      fetch(CONFIG.FORM_URL, {
        method: 'POST', keepalive: true,
        headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
        body: JSON.stringify({
          'رقم الطلب': order.id,
          'الاسم': name,
          'رقم واتساب': phone,
          'المنتجات': list,
          'الإجمالي': total + ' جنيه',
          'طريقة الدفع': pay,
          'اسم الطفل': child || '—',
          'ملاحظات': order.notes || '—',
          'وقت الطلب': order.time,
          '_subject': `محاولة طلب ${order.id} — ${name} — ${total} جنيه`
        })
      }).catch(function () {});
    } catch (x) { /* أي خطأ هنا لا يوقف الطلب */ }
  });
}

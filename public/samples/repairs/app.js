// All wording, in both languages, is in index.html.
const $ = (s, r = document) => r.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement, job = $('#job');
const wide = matchMedia('(min-width: 861px)');
let open = 0;

const hour = () => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', hourCycle: 'h23' }).format(new Date());
const said = (el) => $(`[lang="${root.lang}"]`, el).textContent;

function show(n) {
  open = n;
  for (const b of all('.say button')) {
    const on = b.id === `say-${n}`;
    b.setAttribute('aria-expanded', on);
    $(`#${b.getAttribute('aria-controls')}`).classList.toggle('shut', !on);
  }
  // One form, moved to whichever answer is open.
  if (n) $(`#do-${n}`).append(job);
  job.hidden = !n;
  $('#else').hidden = n !== 7;
  write();
}

function write() {
  if (!open) return;
  const ar = root.lang === 'ar', area = $('#area').value, when = $('#when').value, name = $('#name').value.trim(), what = $('#what').value.trim();
  const problem = open === 7 && what ? what : said($(`#say-${open}`));
  $('#send').href = 'https://wa.me/?text=' + encodeURIComponent((ar
    ? `السلام عليكم. ${problem}. أنا في ${area} ويناسبني ${when}. ${name}`
    : `Hello Blue Spanner. ${problem}. I’m in ${area} and ${when} suits me. ${name}`).trim());
}

function promise() {
  const ar = root.lang === 'ar', h = hour(), late = h >= 23 || h < 7;
  $('#after').textContent = (late
    ? ar ? 'نيشا نايمة الحين وترد الساعة 7 الصبح. إذا ما يتأجل، اتصل مرتين.' : 'Nisha is asleep now and will answer at 7 am. If it can’t wait, ring twice.'
    : ar ? 'نيشا تقراها وترد خلال عشر دقايق تقريبًا.' : 'Nisha reads it and answers in about ten minutes.')
    + ' ' + (ar ? 'هذا موقع تجريبي، فواتساب بيسألك لمن ترسلها. اختر نفسك.' : 'This is a sample, so WhatsApp will ask who to send it to. Pick yourself.');
}

function speak(lang) {
  const keep = [$('#area').selectedIndex, $('#when').selectedIndex];
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'المفتاح الأزرق، تصليح منازل في دبي' : 'Blue Spanner, home repairs in Dubai';
  for (const o of all('option')) o.textContent = o.dataset[lang];
  $('#area').selectedIndex = keep[0];
  $('#when').selectedIndex = keep[1];
  for (const i of all('img[data-ar]')) { i.dataset.en ??= i.alt; i.alt = i.dataset[lang]; }
  $('#area').setAttribute('aria-label', lang === 'ar' ? 'المنطقة' : 'Area');
  $('#when').setAttribute('aria-label', lang === 'ar' ? 'اليوم' : 'Day');
  $('#name').setAttribute('aria-label', lang === 'ar' ? 'اسمك' : 'Your name');
  for (const s of $('#flip').children) s.hidden = s.lang === lang;
  promise();
  write();
}

for (const b of all('.say button')) b.addEventListener('click', () => {
  const n = +b.id.slice(4);
  // On a phone a second tap closes it again. On a wide screen one answer is always showing.
  show(n === open && !wide.matches ? 0 : n);
  if (!wide.matches && open) b.scrollIntoView({ block: 'start' });
});
wide.addEventListener('change', () => { if (wide.matches && !open) show(1); });
job.addEventListener('input', write);
job.addEventListener('submit', (e) => { e.preventDefault(); $('#send').click(); });
$('#flip').addEventListener('click', () => {
  speak(root.lang === 'ar' ? 'en' : 'ar');
  history.replaceState(null, '', root.lang === 'ar' ? '#ar' : location.pathname);
});

if (hour() >= 19) $('#when').selectedIndex = 1;
// On a phone, start with the whole list in view and nothing open.
show(wide.matches ? 1 : 0);
speak(location.hash === '#ar' ? 'ar' : 'en');

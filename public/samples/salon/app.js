// All wording is in index.html. Prices and minutes sit on each item as data-dhs and data-mins.
const $ = (s, r = document) => r.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const ar = () => root.lang === 'ar';
const DAY = 864e5;

// Days are handled as plain dates in Dubai, whatever the visitor's own clock says.
const now = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, mins: p.hour * 60 + +p.minute };
};
const plus = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const words = (day, opt = { weekday: 'long', day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(ar() ? 'ar-AE-u-nu-latn' : 'en-GB', { timeZone: 'UTC', ...opt }).format(new Date(day)).replace(',', '');
const clock = (m) => {
  const h = Math.floor(m / 60), t = `${h % 12 || 12}:${String(m % 60).padStart(2, '0')}`;
  return ar() ? `${t} ${h < 12 ? 'صباحًا' : 'مساءً'}` : `${t} ${h < 12 ? 'am' : 'pm'}`;
};
const long = (m) => {
  const h = Math.floor(m / 60), r = m % 60;
  if (!ar()) return [h && `${h} hr`, r && `${r} min`].filter(Boolean).join(' ');
  return [h && (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ساعات`), r && `${r} دقيقة`].filter(Boolean).join(' و');
};

const hand = () => $('[data-hand][aria-pressed=true]');
const ticked = () => all('#list :checked');
const sum = (key) => [hand(), ...ticked()].filter(Boolean).reduce((a, e) => a + +e.dataset[key], 0);
const things = () => {
  const list = ticked().map((e) => e.dataset[root.lang]), h = hand();
  if (h) list.unshift(ar() ? `حنا رقم ${h.dataset.hand}` : `henna number ${h.dataset.hand}`);
  return new Intl.ListFormat(ar() ? 'ar' : 'en-GB').format(list);
};
const day = () => $('#other').value || $('#days :checked')?.value || '';

function drawDays() {
  const keep = $('#days :checked')?.value, t = now(), start = t.mins > 21 * 60 ? 1 : 0;
  $('#days').innerHTML = [0, 1, 2, 3, 4].map((n) => {
    const d = plus(t.day, n + start), k = n + start;
    const label = k === 0 ? (ar() ? 'اليوم' : 'Today') : k === 1 ? (ar() ? 'باكر' : 'Tomorrow') : words(d, { weekday: 'short', day: 'numeric' });
    return `<label><input type="radio" name="day" value="${d}"${(keep || !$('#other').value) && (keep ? keep === d : n === 0) ? ' checked' : ''}><span>${label}</span></label>`;
  }).join('');
  $('#other').min = $('#party').min = t.day;
}

function drawTimes() {
  const keep = $('#time').value, d = day(), t = now();
  const friday = d && new Date(d).getUTCDay() === 5;
  let first = friday ? 14 * 60 : 10 * 60;
  if (d === t.day) first = Math.max(first, Math.ceil((t.mins + 30) / 30) * 30);
  const last = 22 * 60 - Math.max(sum('mins'), 10), slots = [];
  for (let m = first; m <= last; m += 30) slots.push(m);
  $('#time').innerHTML = slots.map((m) => `<option value="${m}">${clock(m)}</option>`).join('') || `<option value="">${ar() ? 'ما في وقت كافي في هذا اليوم' : 'Not enough time left that day'}</option>`;
  if (slots.includes(+keep)) $('#time').value = keep;
}

function planner() {
  const p = $('#party').value, t = now().day, out = $('#come');
  if (!p) return void (out.textContent = '');
  const n = between(t, p);
  if (n < 0) out.textContent = ar() ? 'هذا اليوم راح. اختاري يوم جاي.' : 'That day has gone. Pick one that’s still to come.';
  else if (n === 0) out.textContent = ar() ? 'هذا اليوم! تعالي الحين، بس بيكون لونها برتقالي.' : 'That’s today. Come now, but it will still be orange tonight.';
  else if (n === 1) out.textContent = ar() ? 'هذا باكر. تعالي اليوم وخلّيها طول الليل، وبيكون لونها بنّي على برتقالي.' : 'That’s tomorrow. Come today, leave it on all night, and it will be a warm orange-brown.';
  else {
    const come = plus(p, -2);
    out.textContent = ar() ? `تعالي ${n === 2 ? 'اليوم' : `يوم ${words(come)}`}، ويكون لونها أغمق شي يوم المناسبة.` : `Come ${n === 2 ? 'today' : `on ${words(come)}`}. It will be at its darkest on the day.`;
    $('#other').value = come;
    for (const r of all('#days input')) r.checked = r.value === come;
    if ($('#days :checked')) $('#other').value = '';
  }
}

function write() {
  const n = things(), mins = sum('mins'), dhs = sum('dhs');
  $('#chosen').textContent = n
    ? ar() ? `${n}. تقريبًا ${long(mins)}، ${dhs} درهم.` : `${n[0].toUpperCase()}${n.slice(1)}. About ${long(mins)}, Dhs ${dhs}.`
    : ar() ? 'اختاري يد من الكتاب أو أي شي من القائمة، وبيظهر هنا.' : 'Pick a hand from the book, or tick something on the list, and it will show up here.';
  $('#peek-sum').textContent = `${long(mins)}${ar() ? '، ' : ', '}${ar() ? `${dhs} درهم` : `Dhs ${dhs}`}`;
  drawTimes();
  const who = $('#who').selectedOptions[0], d = day(), at = $('#time').value;
  const whoText = who.value && (ar() ? `، مع ${who.dataset.name} إذا فاضية` : `, with ${who.value} if she’s free`);
  const when = d && at ? (ar() ? ` يوم ${words(d)} الساعة ${clock(+at)}` : ` on ${words(d)} at ${clock(+at)}`) : '';
  $('#send').href = 'https://wa.me/?text=' + encodeURIComponent(`${ar() ? `السلام عليكم. أبغى ${n}${when}${whoText}.` : `Hello Khait. I’d like ${n}${when}${whoText}.`} ${$('#name').value.trim()}`.trim());
  $('#other').classList.toggle('on', !!$('#other').value);
  $('#bad').hidden = true;
  peek();
}

let formInView = false;
const peek = () => { $('#peek').hidden = formInView || !things(); };
new IntersectionObserver(([e]) => { formInView = e.isIntersecting; peek(); }, { rootMargin: '0px 0px -25% 0px' }).observe($('#form'));

function speak(lang) {
  root.lang = lang;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = lang === 'ar' ? 'خيط، صالون للسيدات في الكرامة' : 'Khait, ladies’ salon in Al Karama';
  for (const o of all('#who option')) o.textContent = o.dataset[lang];
  for (const i of all('img[data-ar]')) { i.dataset.en ??= i.alt; i.alt = i.dataset[lang]; }
  for (const s of $('#flip').children) s.hidden = s.lang === lang;
  $('#pages').scrollLeft = 0;
  drawDays();
  planner();
  write();
}

for (const b of all('[data-hand]')) b.addEventListener('click', () => {
  const on = b.getAttribute('aria-pressed') !== 'true';
  for (const o of all('[data-hand]')) o.setAttribute('aria-pressed', o === b && on);
  write();
});
$('#list').addEventListener('change', write);
$('#party').addEventListener('change', () => { planner(); write(); });
$('#form').addEventListener('input', (e) => {
  if (e.target.name === 'day') $('#other').value = '';
  if (e.target.id === 'other') for (const r of all('#days input')) r.checked = !e.target.value && r === $('#days input');
  write();
});
$('#form').addEventListener('submit', (e) => { e.preventDefault(); $('#send').click(); });
$('#send').addEventListener('click', (e) => {
  const no = !things() ? [ar() ? 'اختاري يد من الكتاب أو أي شي من القائمة أول.' : 'Pick a hand or something from the list first.', '#pages button']
    : !$('#time').value ? [ar() ? 'هذا اليوم ما فيه وقت كافي. اختاري يوم ثاني.' : 'There isn’t enough time left that day. Pick another day.', '#other']
    : !$('#name').value.trim() ? [ar() ? 'اكتبي اسمك حتى نعرف من ننتظر.' : 'Write your name, so we know who to expect.', '#name'] : null;
  $('#bad').hidden = !no;
  if (!no) return;
  e.preventDefault();
  $('#bad').textContent = no[0];
  $(no[1]).focus();
});
$('#flip').addEventListener('click', () => {
  speak(ar() ? 'en' : 'ar');
  history.replaceState(null, '', ar() ? '#ar' : location.pathname);
});

$('#more').addEventListener('click', () => {
  const p = $('#pages'), end = Math.abs(p.scrollLeft) + p.clientWidth > p.scrollWidth - 20;
  if (end) p.scrollTo({ left: 0 }); else p.scrollBy({ left: p.clientWidth * (ar() ? -0.8 : 0.8) });
});

speak(location.hash === '#ar' ? 'ar' : 'en');

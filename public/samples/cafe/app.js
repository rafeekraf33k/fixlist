// The menu itself is in index.html. To change a price, edit data-dhs and the number beside it.
const $ = (s, r = document) => r.querySelector(s);
const slip = $('#slip'), sheet = $('#sheet'), peek = $('#peek');
const goods = new Map([...document.querySelectorAll('button.row')].map((b) => [b.dataset.id, b]));
const order = new Map();
const MIN_DELIVERY = 15;

const dubai = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { ...p, t: +p.hour + p.minute / 60 };
};

function doorSign() {
  const { weekday, t } = dubai();
  let en = 'Open now. We close at 1 am.', ar = 'مفتوح الآن، ونسكّر الساعة 1 بالليل.', open = true;
  if (t >= 0.5 && t < 1) [en, ar] = ['Still open, but hurry. We close at 1.', 'بعدنا فاتحين، بس استعجل. نسكّر الساعة 1.'];
  else if (t >= 1 && t < 6) [en, ar, open] = ['Closed now. We open at 6 am.', 'مسكّر الحين. نفتح الساعة 6 الصبح.', false];
  else if (weekday === 'Fri' && t >= 12.25 && t < 13.5) [en, ar, open] = ['Closed for Friday prayer. Back at 1:30.', 'مسكّر لصلاة الجمعة. نرجع الساعة 1:30.', false];
  $('#open-en').textContent = en;
  $('#open-ar').textContent = ar;
  return open;
}

// "From 5 pm" and "until 11 pm" are shown on the slip, never used to block an order.
function wait(b) {
  const { from, to } = b.dataset, { t } = dubai();
  if (!from) return '';
  const now = +from < +to ? t >= +from && t < +to : t >= +from || t < +to;
  return now ? '' : `from ${+from > 12 ? from - 12 + ' pm' : +from + ' am'}`;
}

// Counted in pen strokes, the way it is done on a printed menu.
const STROKES = ['M4 3C5 10 3 17 5 25', 'M11 2C10 10 12 17 10 26', 'M18 4C18 11 16 18 18 25', 'M25 2C25 10 23 17 25 26', 'M0 20C9 16 19 11 30 7'];
const tally = (n) => !n ? '' : `<svg class="tally" viewBox="0 0 34 30" aria-hidden="true">${n > 5 ? `<text x="30" y="24">${n}</text>` : STROKES.slice(0, n).map((d, i) => `<path d="${d}"${i === n - 1 ? ' class="new"' : ''}/>`).join('')}</svg>`;

const sum = () => [...order].reduce((a, [id, n]) => a + n * goods.get(id).dataset.dhs, 0);
const count = () => [...order.values()].reduce((a, n) => a + n, 0);

function mark(id) {
  const b = goods.get(id), d = $('.d', b), n = order.get(id) || 0;
  d.innerHTML = b.dataset.dhs + tally(n) + (n ? `<span class="vh">, ${n} on your slip</span>` : '');
}

function write(fresh) {
  const rows = [...order].map(([id, n]) => {
    const b = goods.get(id), { en, ar, dhs } = b.dataset, w = wait(b);
    return `<tr><td><span class="qty"><button type="button" data-less="${id}" aria-label="One less: ${en}">−</button><span class="hand">${n}</span><button type="button" data-more="${id}" aria-label="One more: ${en}">+</button></span></td>
<td><span class="item"><span class="hand" lang="en">${en}</span><span class="hand" lang="ar" dir="rtl">${ar}</span>${w ? `<small>${w}</small>` : ''}</span></td><td class="hand">${n * dhs}</td></tr>`;
  });
  while (rows.length < 5) rows.push('<tr aria-hidden="true"><td></td><td></td><td></td></tr>');
  $('#lines').innerHTML = rows.join('');
  if (fresh) for (const el of $('#lines').rows[order.size - 1].querySelectorAll('.item .hand, td.hand')) el.animate?.([{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% 0 -20% 0)' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320, easing: 'ease-out' });
  const n = count();
  $('#total').textContent = sum();
  $('#empty').hidden = !!n;
  $('#rest').hidden = !n;
  peek.hidden = !n;
  $('#peek-sum').textContent = `${n} ${n === 1 ? 'item' : 'items'}, Dhs ${sum()}`;
  message();
}

function change(id, by) {
  const n = (order.get(id) || 0) + by, isNew = !order.has(id);
  if (n > 0) order.set(id, n); else order.delete(id);
  mark(id);
  write(isNew && n > 0);
  $('#said').textContent = `${goods.get(id).dataset.en}: ${Math.max(n, 0)}. Total ${sum()} dirhams.`;
}

const bringing = () => slip.elements.how.value === 'bring';
function message() {
  const name = $('#name').value.trim(), where = $('#where').value.trim(), note = $('#note').value.trim();
  const lines = [...order].map(([id, n]) => {
    const b = goods.get(id), w = wait(b);
    return `${n} x ${b.dataset.en} / ${b.dataset.ar}${w ? ` (${w})` : ''}`;
  });
  const text = [`Slip ${$('#no').textContent}`, ...lines, `Total: Dhs ${sum()}`, '', bringing() ? `Please bring it to: ${where}` : 'I’ll collect it.', note && `Note: ${note}`, name].filter((x) => x !== false && x != null && x !== '' || x === '').join('\n').trim();
  $('#send').href = `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function problem() {
  if (bringing() && sum() < MIN_DELIVERY) return ['', `We deliver from Dhs ${MIN_DELIVERY}. Add Dhs ${MIN_DELIVERY - sum()} more, or collect it.`, `التوصيل من ${MIN_DELIVERY} درهمًا. أضف ${MIN_DELIVERY - sum()} أو استلمه بنفسك.`];
  if (bringing() && !$('#where').value.trim()) return ['#where', 'Write your building and flat, so we can find you.', 'اكتب اسم البناية ورقم الشقة حتى نوصل لك.'];
  if (!$('#name').value.trim()) return ['#name', 'Write your name, so we know who to call.', 'اكتب اسمك حتى نناديك.'];
}

for (const [id, b] of goods) b.addEventListener('click', () => change(id, 1));
slip.addEventListener('click', (e) => {
  const b = e.target.closest('[data-less],[data-more]');
  if (!b) return;
  const id = b.dataset.less || b.dataset.more, less = !!b.dataset.less;
  change(id, less ? -1 : 1);
  ($(`[data-${less ? 'less' : 'more'}="${id}"]`, slip) || $('[data-less]', slip) || (sheet.open ? $('#shut') : goods.get(id))).focus();
  if (sheet.open && !order.size) sheet.close();
});
slip.addEventListener('input', () => { $('#where-line').hidden = !bringing(); $('#bad').hidden = true; message(); });
slip.addEventListener('submit', (e) => e.preventDefault());
$('#send').addEventListener('click', (e) => {
  const p = problem();
  $('#bad').hidden = !p;
  if (!p) return;
  e.preventDefault();
  $('#bad').innerHTML = `<span lang="en">${p[1]}</span><span lang="ar" dir="rtl">${p[2]}</span>`;
  if (p[0]) $(p[0]).focus();
});

// On a phone the slip lives in a sheet that slides up; on a bigger screen it hangs beside the menu.
const phone = matchMedia('(max-width: 920px)');
const place = () => { if (sheet.open) sheet.close(); (phone.matches ? sheet : $('#home')).append(slip); };
phone.addEventListener('change', place);
peek.addEventListener('click', () => { sheet.showModal(); sheet.scrollTop = 0; });
$('#shut').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

const now = dubai();
$('#no').textContent = 1000 + Math.floor(Math.random() * 9000);
$('#date').textContent = `${now.day}/${now.month}/${now.year}`;
place();
write();
doorSign();
setInterval(doorSign, 30_000);

// Letter a sign the way a sign maker does: wide for a short name, squeezed for a long one.
const ruler = document.body.appendChild(Object.assign(document.createElement('span'), { className: 'ruler', ariaHidden: 'true' }));
function letter(el) {
  el.style.fontStretch = el.style.fontSize = '';
  const s = getComputedStyle(el), size = parseFloat(s.fontSize), room = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 4;
  ruler.style.cssText = `font:${s.fontWeight} ${size}px ${s.fontFamily};letter-spacing:${s.letterSpacing}`;
  ruler.textContent = el.value || el.placeholder || el.textContent;
  const width = (stretch) => { ruler.style.fontStretch = `${stretch}%`; return ruler.getBoundingClientRect().width; };
  let narrow = 62, wide = 125;
  if (width(wide) <= room) narrow = wide;
  else for (let i = 0; i < 7; i++) { const mid = (narrow + wide) / 2; if (width(mid) > room) wide = mid; else narrow = mid; }
  el.style.fontStretch = `${narrow}%`;
  const w = width(narrow);
  if (w > room) el.style.fontSize = `${Math.max(20, size * room / w)}px`;
  ruler.textContent = '';
}
const signs = [...document.querySelectorAll('[data-fit]')];
const letterAll = () => signs.forEach(letter);
letterAll();
document.fonts.ready.then(letterAll);
addEventListener('resize', letterAll);
for (const el of signs) if (el.matches('input')) el.addEventListener('input', () => letter(el));

// While we check a website, its shutter goes up a little and we go in.
const busy = (form, on) => {
  form.querySelector('button').disabled = on;
  form.querySelector('button').textContent = on ? 'Checking' : 'Check it free';
  const shop = form.closest('.front');
  shop.classList.toggle('busy', on);
  shop.querySelector('.wait').hidden = !on;
};
for (const form of document.querySelectorAll('form.scan')) form.addEventListener('submit', () => busy(form, true));
// The back button can restore a page as it was left.
addEventListener('pageshow', () => document.querySelectorAll('form.scan').forEach((form) => busy(form, false)));

// On a phone the row of shops starts closed, so it doesn't fill several screens.
if (innerWidth <= 620) for (const shop of document.querySelectorAll('.row details')) shop.open = false;

document.addEventListener('click', async (e) => {
  if (e.target.matches('.print')) print();
  if (e.target.matches('.copy')) {
    const code = e.target.closest('.code').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      e.target.textContent = 'Copied';
    } catch {
      getSelection().selectAllChildren(code);
      e.target.textContent = 'Selected';
    }
    setTimeout(() => (e.target.textContent = 'Copy'), 2000);
  }
});

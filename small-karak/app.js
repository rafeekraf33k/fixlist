const key = 'saved-shirts', read = () => { try { return JSON.parse(localStorage[key] || '[]'); } catch { return []; } };
const show = () => { const s = read(); document.querySelector('.saved i').textContent = s.length || ''; document.querySelectorAll('.heart').forEach((h) => h.setAttribute('aria-pressed', s.includes(h.dataset.id))); };
document.addEventListener('click', (e) => { const h = e.target.closest('.heart'); if (!h) return; const s = read(), id = h.dataset.id; try { localStorage[key] = JSON.stringify(s.includes(id) ? s.filter((x) => x !== id) : [...s, id]); } catch { /* private window */ } show(); if (all) filter(); });
const all = document.querySelector('#all'), q = document.querySelector('#q'), url = new URLSearchParams(location.search);
function filter() {
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), cat = url.get('in'), saved = url.has('saved') && !words.length, mine = read(); let n = 0;
  for (const li of all.children) { const ok = words.length ? words.every((w) => li.dataset.find.includes(w)) : saved ? mine.includes(li.dataset.id) : !cat || li.dataset.cat === cat; li.hidden = !ok; n += ok; }
  const now = document.querySelector('#now'), a = document.querySelector(`nav a[href$="?in=${CSS.escape(cat || '-')}"]`);
  now.textContent = words.length ? `Shirts for “${q.value.trim()}”` : saved ? 'Shirts you saved' : a ? a.textContent : ''; now.hidden = !now.textContent;
  document.querySelector('.hi').hidden = !now.hidden; document.querySelector('#none').hidden = n > 0; if (a && !words.length) a.setAttribute('aria-current', 'page');
}
if (all) { q.value = url.get('q') || ''; filter(); q.addEventListener('input', filter); q.form.addEventListener('submit', (e) => { e.preventDefault(); filter(); }); }
show();

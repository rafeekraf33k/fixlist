for (const f of document.querySelectorAll('form.scan')) {
  f.addEventListener('submit', () => {
    f.querySelector('button').disabled = true;
    f.querySelector('.wait').hidden = false;
  });
}
// The back button can restore a page with its button still disabled.
addEventListener('pageshow', () => {
  for (const f of document.querySelectorAll('form.scan')) {
    f.querySelector('button').disabled = false;
    f.querySelector('.wait').hidden = true;
  }
});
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

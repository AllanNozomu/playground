// Short on-screen messages (toast at the bottom of the screen).
let timer = 0;

export function showMessage(text, duration = 2000) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('show'), duration);
}

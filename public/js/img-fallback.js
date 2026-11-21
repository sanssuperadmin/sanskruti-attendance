// Image fallbacks without inline handlers (lets the security policy drop 'unsafe-inline' for scripts).
// <img data-fb="avatar|letter|header" [data-alt-src="url"]>. Error events do not bubble, so listen in the capture phase.
document.addEventListener('error', (e) => {
  const img = e.target; if (!(img instanceof HTMLImageElement) || !img.dataset.fb) return;
  const k = img.dataset.fb;
  if (k === 'avatar') { img.parentNode.style.color = '#fff'; img.remove(); }
  else if (k === 'letter') { img.style.display = 'none'; if (img.nextElementSibling) img.nextElementSibling.style.display = 'flex'; }
  else if (k === 'header') {
    if (!img.dataset.r && img.dataset.altSrc) { img.dataset.r = 1; img.src = img.dataset.altSrc; return; }
    const d = document.createElement('div'); d.style.cssText = 'font-size:26px;font-weight:700'; d.append('Sanskruti', document.createElement('br'));
    const s = document.createElement('small'); s.style.cssText = 'font-weight:400;font-size:15px;color:#c3c6ee'; s.textContent = 'An English Medium School'; d.append(s); img.replaceWith(d);
  }
}, true);

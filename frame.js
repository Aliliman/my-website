// The frame page: choose which part of each photo goes into the tall picture on the main page.
{
  const names = [...document.querySelectorAll('#works button')], photo = document.getElementById('whole'), box = document.getElementById('cut'), shade = document.getElementById('photo');
  const slider = document.getElementById('size'), say = document.getElementById('say'), out = document.getElementById('result'), c = out.getContext('2d', { willReadFrequently: true });
  let on = null, f = { x: 0, y: 0, h: 100 };
  const r = n => Math.round(n * 10) / 10, key = () => 'frame:' + on.dataset.id + ':' + on.dataset.photo;
  const ratio = () => photo.naturalHeight / photo.naturalWidth / 2;          // width of the frame for a height of 1, both in shares of the photo
  const most = () => Math.min(100, 100 / ratio());
  const text = () => [r(f.x), r(f.y), r(f.h)].join(' ');
  const parse = v => { const [x, y, h] = String(v || '').trim().split(/\s+/).map(Number); return h > 0 ? { x, y, h } : null; };
  const fit = () => {
    f.h = Math.max(12, Math.min(most(), f.h));
    f.x = Math.max(0, Math.min(100 - f.h * ratio(), f.x)); f.y = Math.max(0, Math.min(100 - f.h, f.y));
  };
  const start = () => { const h = most(), w = h * ratio(); return { x: (100 - w) * ({ left: 0, right: 1 }[on.dataset.focus] ?? .5), y: (100 - h) / 2, h }; };
  let busy = false;
  const paint = () => {
    fit();
    box.style.cssText = `left:${f.x}%;top:${f.y}%;width:${f.h * ratio()}%;height:${f.h}%`;
    slider.value = f.h / most() * 100;
    if (!busy) { busy = true; requestAnimationFrame(() => { busy = false; pixelate(c, photo, { frame: text() }); }); }
  };
  const keep = () => { try { localStorage.setItem(key(), text()); } catch {} say.textContent = text() === on.dataset.frame.trim() ? 'This is how it is on the site now.' : 'Not on the site yet. Click "copy frame" when you like it.'; };
  const open = b => {
    on = b;
    names.forEach(n => n.setAttribute('aria-pressed', n === b));
    history.replaceState(null, '', '#' + encodeURIComponent(b.dataset.id));
    say.textContent = 'Loading…';
    photo.onload = () => {
      let mine = null;
      try { mine = parse(localStorage.getItem(key())); } catch {}
      f = mine || parse(b.dataset.frame) || start();
      paint();
      say.textContent = mine && text() !== b.dataset.frame.trim() ? 'These are your changes from last time. They are not on the site yet.' : 'Drag the frame to move it. Drag its red corner, or the slider, to change how much fits in.';
    };
    photo.onerror = () => { say.textContent = 'This picture could not be loaded.'; };
    photo.src = b.dataset.photo;
  };
  names.forEach(b => { b.onclick = () => open(b); });

  shade.addEventListener('pointerdown', e => {
    if (!on || e.button) return;
    e.preventDefault();
    const b = shade.getBoundingClientRect(), at = m => [(m.clientX - b.left) / b.width * 100, (m.clientY - b.top) / b.height * 100];
    const sizing = e.target.id === 'corner', [px, py] = at(e);
    if (!box.contains(e.target)) { f.x = px - f.h * ratio() / 2; f.y = py - f.h / 2; paint(); }
    const from = { ...f };
    shade.setPointerCapture(e.pointerId);
    const move = m => {
      const [x, y] = at(m);
      if (sizing) f.h = Math.min(Math.max(from.h + (y - py), from.h + (x - px) / ratio()), 100 - from.y, (100 - from.x) / ratio());
      else { f.x = from.x + x - px; f.y = from.y + y - py; }
      paint();
    };
    const end = () => { shade.removeEventListener('pointermove', move); shade.removeEventListener('pointerup', end); shade.removeEventListener('pointercancel', end); keep(); };
    shade.addEventListener('pointermove', move); shade.addEventListener('pointerup', end); shade.addEventListener('pointercancel', end);
  });
  slider.addEventListener('input', () => {
    const w = f.h * ratio(), mx = f.x + w / 2, my = f.y + f.h / 2;           // grow and shrink around the middle
    f.h = Math.max(12, slider.value / 100 * most()); f.x = mx - f.h * ratio() / 2; f.y = my - f.h / 2;
    paint(); keep();
  });
  addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || !on || e.target === slider) return;
    e.preventDefault();
    f.x += d[0] * (e.shiftKey ? 5 : .5); f.y += d[1] * (e.shiftKey ? 5 : .5); paint(); keep();
  });
  document.getElementById('again').onclick = () => { f = start(); paint(); keep(); };
  document.getElementById('copy').onclick = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(text()); } catch { ok = false; }
    if (ok) say.textContent = `Copied. In the form, open ${on.dataset.title}, paste it in "Picture frame" and save.`;
    else prompt('Copy this line, then paste it in "Picture frame" in the form:', text());
  };
  open(names.find(n => '#' + encodeURIComponent(n.dataset.id) === location.hash) || names[0]);
}

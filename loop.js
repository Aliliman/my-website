// The picture loop on a show page. Only the arrow moves it, always forward, and after the last comes the first.
for (const box of document.querySelectorAll('.loop')) {
  const slides = [...box.querySelectorAll('.slide')];
  let at = 0;
  // a video is only there while you look at it, so it stops when you move on
  const wake = s => { const t = s.querySelector('template'); if (t && !s.querySelector('iframe,video')) s.append(t.content.cloneNode(true)); };
  const rest = s => { if (s.querySelector('template')) s.querySelectorAll('iframe,video').forEach(v => v.remove()); };
  wake(slides[0]);
  box.querySelector('.next').addEventListener('click', () => {
    box.classList.add('moved');
    slides.forEach((s, i) => { s.classList.remove('out'); if (i !== at) rest(s); });
    const old = slides[at];
    old.classList.replace('on', 'out');
    at = (at + 1) % slides.length;
    wake(slides[at]);
    slides[at].classList.add('on');
    setTimeout(() => { if (!old.classList.contains('on')) { old.classList.remove('out'); rest(old); } }, 460);
  });
}

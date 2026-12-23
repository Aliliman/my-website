// Draws the front picture in 1-bit pixels, straight from the normal photo.
{
  const eye = document.getElementById('eye');
  if (eye) {
    const c = eye.getContext('2d', { willReadFrequently: true });
    const W = eye.width, H = eye.height;
    let wanted;
    const draw = el => {
      const { photo, focus } = el.dataset;
      if (!photo) return;
      wanted = photo;
      const im = new Image();
      im.onload = () => {
        if (wanted !== photo) return;
        const k = Math.max(W / im.width, H / im.height), w = im.width * k, h = im.height * k;
        c.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
        const d = c.getImageData(0, 0, W, H), p = d.data, g = new Float32Array(W * H);
        for (let i = 0; i < g.length; i++) g[i] = .299 * p[i * 4] + .587 * p[i * 4 + 1] + .114 * p[i * 4 + 2];
        const s = Float32Array.from(g).sort(), lo = s[s.length * .01 | 0], hi = s[s.length * .99 | 0];
        const dark = s.reduce((a, b) => a + b, 0) / s.length < 90 ? .65 : 1;
        for (let i = 0; i < g.length; i++) g[i] = 255 * Math.min(1, Math.max(0, (g[i] - lo) / (hi - lo || 1))) ** dark;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = y * W + x, v = g[i] > 127 ? 255 : 0, e = (g[i] - v) / 16;
          p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = v; p[i * 4 + 3] = 255;
          if (x + 1 < W) g[i + 1] += e * 7;
          if (y + 1 < H) { if (x) g[i + W - 1] += e * 3; g[i + W] += e * 5; if (x + 1 < W) g[i + W + 1] += e; }
        }
        c.putImageData(d, 0, 0);
        eye.style.objectPosition = { left: '12%', right: '88%' }[focus] || '50%';
      };
      im.src = photo;
    };
    draw(eye);
    for (const a of document.querySelectorAll('#ls a[data-photo]')) {
      a.addEventListener('mouseenter', () => draw(a));
      a.addEventListener('focus', () => draw(a));
    }
  }
}

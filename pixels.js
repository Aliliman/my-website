// Draws the main page picture in 1-bit pixels, straight from the normal photo.
const pixelate = (c, im, { frame, focus } = {}) => {
  const W = c.canvas.width, H = c.canvas.height, [x, y, tall] = String(frame || '').trim().split(/\s+/).map(Number), iw = im.naturalWidth, ih = im.naturalHeight;
  // the part of the photo that goes in: chosen on the frame page, or else the biggest piece that fits
  const most = Math.min(iw * H / W, ih), h = tall > 0 ? Math.min(most, ih * tall / 100) : most, w = h * W / H;
  const left = tall > 0 ? iw * x / 100 : (iw - w) * ({ left: 0, right: 1 }[focus] ?? .5), top = tall > 0 ? ih * y / 100 : (ih - h) / 2;
  c.drawImage(im, Math.max(0, Math.min(iw - w, left || 0)), Math.max(0, Math.min(ih - h, top || 0)), w, h, 0, 0, W, H);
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
  return d;
};
{
  const eye = document.getElementById('eye');
  if (eye) {
    const c = eye.getContext('2d', { willReadFrequently: true }), done = new Map();
    let wanted;
    const draw = el => {
      const { photo, frame = '', focus } = el.dataset, key = `${photo} ${frame} ${focus}`;
      if (!photo) return;
      wanted = key;
      if (done.has(key)) { c.putImageData(done.get(key), 0, 0); return; }
      const im = new Image();
      im.onload = () => { if (wanted === key) done.set(key, pixelate(c, im, el.dataset)); };
      im.src = photo;
    };
    draw(eye);
    for (const a of document.querySelectorAll('#ls a[data-photo]')) {
      a.addEventListener('mouseenter', () => draw(a));
      a.addEventListener('focus', () => draw(a));
    }
  }
}

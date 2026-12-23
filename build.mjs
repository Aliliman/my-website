// Turns content.json into the website (written to dist/). No packages needed.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const site = JSON.parse(readFileSync('content.json', 'utf8'));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slug = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const src = v => esc(encodeURI('/' + decodeURI(String(v)).replace(/^\//, '')));
const works = (site.works || []).filter(w => w && w.title);

// Reads a photo's size, so the browser can keep its place on the page before it loads.
const size = file => {
  try {
    const b = readFileSync(decodeURI(String(file)).replace(/^\//, ''));
    if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.readUInt16BE(0) !== 0xffd8) return null;
    let turned = false;
    for (let i = 2; i < b.length - 9;) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m === 0xe1 && b.toString('latin1', i + 4, i + 8) === 'Exif') {
        const t = i + 10, le = b.toString('latin1', t, t + 2) === 'II';
        const u16 = o => le ? b.readUInt16LE(o) : b.readUInt16BE(o);
        const dir = t + (le ? b.readUInt32LE(t + 4) : b.readUInt32BE(t + 4));
        for (let n = 0; n < u16(dir); n++) if (u16(dir + 2 + n * 12) === 0x112) turned = u16(dir + 10 + n * 12) > 4;
      }
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) {
        const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7);
        return turned ? [h, w] : [w, h];
      }
      i += 2 + len;
    }
  } catch { /* unknown photo type: the page still works */ }
  return null;
};
const picture = w => {
  if (!w.photo) return '';
  const s = w.dim;
  return `<img src="${src(w.photo)}"${s ? ` width="${s[0]}" height="${s[1]}"` : ''} alt="${esc(w.photo_description)}">`;
};

// Photo size and place on the page, chosen in the form.
const WIDTH = { small: 'small', medium: 'medium', large: 'large' };
const box = w => {
  w.dim = w.photo ? size(w.photo) : null;
  const place = ['center', 'right'].includes(w.photo_place) ? w.photo_place : 'left';
  return `<div class="box ${WIDTH[w.photo_size] || 'large'} ${place}"${w.dim ? ` style="--r:${(w.dim[0] / w.dim[1]).toFixed(3)}"` : ''}>`;
};

const seen = new Set(['about', 'index', '404', 'images']);
for (const w of works) {
  const base = slug(w.title) || 'work';
  w.name = base;
  w.id = base;
  for (let n = 2; seen.has(w.id); n++) w.id = `${base}-${n}`;
  seen.add(w.id);
}
const line = v => v ? `<p>${esc(v).replace(/\n/g, '<br>')}</p>\n` : '';
const data = w => w.photo ? ` data-photo="${src(w.photo)}" data-focus="${esc(w.focus || 'center')}"` : '';

const link = id => esc(encodeURI('/' + id));

const list = works.map(w =>
  `<a href="${link(w.id)}"${data(w)}><span>${esc(w.name)}/</span><span>${esc(w.year)}</span></a>`).join('\n');

const root = slug(site.name);

// Everything around a page
const shell = (title, about, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(about)}">
<link rel="stylesheet" href="/style.css">
</head>
<body>
${body}
</body>
</html>
`;
const path = name => `<div class="path">
<h1>Index of <a href="/">/${esc(root)}</a>/${esc(name)}</h1>
<hr>
</div>`;

// One page per show
const show = (w, i) => {
  const next = works[(i + 1) % works.length];
  return shell(`${w.title} — ${site.name}`, w.text || site.about, `${path(w.name)}
<section>
${box(w)}
${picture(w)}
${line(w.text)}${line([w.place, w.year].filter(Boolean).join(', '))}${(w.links || [])
  .filter(l => l && /^https?:\/\//i.test(l.url || ''))
  .map(l => `<p><a href="${esc(l.url)}">${esc(l.label || l.url)}</a></p>\n`).join('')}${
  w.credits ? `<details><summary>credits</summary>${esc(w.credits).replace(/\n/g, '<br>')}</details>` : ''}
</div>
</section>
<nav class="foot">
<hr>
<a href="/">../</a>${next !== w ? `
<a href="${link(next.id)}">next: ${esc(next.name)}/</a>` : ''}
</nav>`);
};

const front = works.find(w => w.front && w.photo) || works.find(w => w.photo);

const home = shell(site.name, site.about, `<header>
<div>
<h1>Index of /${esc(root)}</h1>
<hr>
<nav id="ls">
${list}
<a href="/about"><span>about.txt</span><span></span></a>
</nav>
<hr>
</div>
${front ? `<canvas id="eye" width="360" height="240"${data(front)} aria-hidden="true"></canvas>` : ''}
</header>
<script src="/pixels.js"></script>`);

const about = shell(`About — ${site.name}`, site.about, `${path('about.txt')}
<section>
${line(site.about)}${site.email ? `<p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ''}
</section>
<nav class="foot">
<hr>
<a href="/">../</a>
</nav>`);

const lost = shell('404', '', `${path('404')}
<section><p>Nothing here.</p><p><a href="/">../</a></p></section>`);

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('images', 'dist/images', { recursive: true });
for (const f of ['style.css', 'pixels.js']) cpSync(f, `dist/${f}`);
writeFileSync('dist/index.html', home);
writeFileSync('dist/about.html', about);
writeFileSync('dist/404.html', lost);
works.forEach((w, i) => writeFileSync(`dist/${w.id}.html`, show(w, i)));
// Old Squarespace addresses that changed
writeFileSync('dist/_redirects', '/new-page-1 / 301\n/hostage-icberg-x /hostage-iceberg-x 301\n');
console.log(`Built ${works.length} show pages`);

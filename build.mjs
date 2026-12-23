// Turns content.json into the website (written to dist/). No packages needed.
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';

const site = JSON.parse(readFileSync('content.json', 'utf8'));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const slug = v => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const src = v => esc(encodeURI(decodeURI(String(v).replace(/^\//, ''))));
const works = (site.works || []).filter(w => w && w.title);

const seen = new Set(['about']);
for (const w of works) {
  const base = slug(w.title) || 'work';
  w.name = base;
  w.id = base;
  for (let n = 2; seen.has(w.id); n++) w.id = `${base}-${n}`;
  seen.add(w.id);
}
const line = v => v ? `<p>${esc(v).replace(/\n/g, '<br>')}</p>\n` : '';
const data = w => w.photo ? ` data-photo="${src(w.photo)}" data-focus="${esc(w.focus || 'center')}"` : '';

const list = works.map(w =>
  `<a href="#${esc(w.id)}"${data(w)}><span>${esc(w.name)}/</span><span>${esc(w.year)}</span></a>`).join('\n');

const sections = works.map((w, i) => `
<section id="${esc(w.id)}">
${w.photo ? `<img src="${src(w.photo)}"${i ? ' loading="lazy"' : ''} alt="${esc(w.photo_description)}">` : ''}
<h2>${esc(w.name)}/</h2>
${line(w.text)}${line([w.place, w.year].filter(Boolean).join(', '))}${(w.links || [])
  .filter(l => l && /^https?:\/\//i.test(l.url || ''))
  .map(l => `<p><a href="${esc(l.url)}">${esc(l.label || l.url)}</a></p>\n`).join('')}${
  w.credits ? `<details><summary>credits</summary>${esc(w.credits).replace(/\n/g, '<br>')}</details>` : ''}
</section>`).join('\n');

const front = works.find(w => w.front && w.photo) || works.find(w => w.photo);

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(site.name)}</title>
<meta name="description" content="${esc(site.about)}">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header>
<div>
<h1>Index of /${esc(slug(site.name))}</h1>
<hr>
<nav id="ls">
${list}
<a href="#about"><span>about.txt</span><span></span></a>
</nav>
<hr>
</div>
${front ? `<canvas id="eye" width="360" height="240"${data(front)} aria-hidden="true"></canvas>` : ''}
</header>
${sections}

<footer id="about">
<hr>
<h2>about.txt</h2>
${line(site.about)}${site.email ? `<p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ''}
<p><a href="#">../</a></p>
</footer>
<script src="pixels.js"></script>
</body>
</html>
`;

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('images', 'dist/images', { recursive: true });
for (const f of ['style.css', 'pixels.js', '_redirects']) cpSync(f, `dist/${f}`);
writeFileSync('dist/index.html', page);
console.log(`Built ${works.length} works`);

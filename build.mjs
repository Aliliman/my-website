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
const picture = (photo, about) => {
  if (!photo) return '';
  const s = size(photo);
  return `<img src="${src(photo)}"${s ? ` width="${s[0]}" height="${s[1]}"` : ''} alt="${esc(about)}">`;
};

// Photo size and place on the page, chosen in the form.
const WIDTH = { small: 'small', medium: 'medium', large: 'large' };
const box = w => {
  w.dim = w.photo ? size(w.photo) : null;
  const place = ['left', 'right'].includes(w.photo_place) ? w.photo_place : 'center';
  return `<div class="box ${WIDTH[w.photo_size] || 'large'} ${place}"${w.dim ? ` style="--r:${(w.dim[0] / w.dim[1]).toFixed(3)}"` : ''}>`;
};

const seen = new Set(['about', 'edit', 'frame', 'index', '404', 'images', 'news']);
for (const w of works) {
  const base = slug(w.title) || 'work';
  w.name = base;
  w.id = base;
  for (let n = 2; seen.has(w.id); n++) w.id = `${base}-${n}`;
  seen.add(w.id);
}
const line = v => v ? `<p>${esc(v).replace(/\n/g, '<br>')}</p>\n` : '';
const shown = w => w.hover_photo || w.photo;
const data = w => shown(w) ? ` data-photo="${src(shown(w))}" data-focus="${esc(w.focus || 'center')}" data-frame="${esc(w.frame)}"` : '';

// A colour for every work. Counted from the oldest, so adding a work on top leaves the others as they are.
const PALETTE = ['#ff3b2f', '#ffd60a', '#2ee66b', '#3aa0ff', '#ff5ec4', '#ff8a1f', '#19e3e3', '#b388ff', '#c6ff3d', '#ff9e9e', '#6f8bff', '#ffc37a'];
works.forEach((w, i) => { const n = works.length - 1 - i; w.color = PALETTE[n] || `hsl(${Math.round(n * 137.5 % 360)} 90% 66%)`; });

const link = id => esc(encodeURI('/' + id));

const list = works.map(w =>
  `<a href="${link(w.id)}" style="--c:${w.color}"${data(w)}><span>${esc(w.name)}/</span><span>${esc(w.year)}</span></a>`).join('\n');

// Turns a video or music address (or a pasted embed code) into a player.
const BANDCAMP = { 'besedergamoor.bandcamp.com/album/water-boy-and-the-water-ost': 'album=1514456915' };
const PLAYERS = /(^|\.)(vimeo\.com|youtube\.com|youtube-nocookie\.com|bandcamp\.com|soundcloud\.com|spotify\.com)$/;
const player = raw => {
  const code = String(raw || '').trim();
  const pasted = code.match(/<iframe[^>]*\ssrc=["']([^"']+)/i);
  let u;
  try { u = new URL((pasted ? pasted[1] : code).replace(/&amp;/g, '&').replace(/^\/\//, 'https://')); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^(www|m)\./, ''), p = u.pathname;
  const film = src => ({ kind: 'film', src }), sound = (src, h) => ({ kind: 'sound', src, h });
  let m;
  if (host === 'vimeo.com' && (m = p.match(/(?:^|\/)(\d{6,})(?:\/([0-9a-f]+))?\/?$/))) {
    const h = m[2] || u.searchParams.get('h');
    return film(`https://player.vimeo.com/video/${m[1]}${h ? `?h=${encodeURIComponent(h)}` : ''}`);
  }
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'music.youtube.com') {
    const id = host === 'youtu.be' ? p.slice(1) : u.searchParams.get('v') || (p.match(/^\/(?:shorts|live|embed)\/([^/]+)/) || [])[1];
    if (/^[\w-]{11}$/.test(id || '')) return film(`https://www.youtube-nocookie.com/embed/${id}`);
  }
  if (host === 'open.spotify.com' && (m = p.match(/(track|album|playlist|episode|show|artist)\/(\w+)/)))
    return sound(`https://open.spotify.com/embed/${m[1]}/${m[2]}`, 152);
  if (host === 'soundcloud.com' && p.length > 1)
    return sound(`https://w.soundcloud.com/player/?url=${encodeURIComponent(u.origin + p + u.search)}&color=%23ff3b2f`, 166);
  if (host.endsWith('bandcamp.com')) {
    const id = BANDCAMP[host + p.replace(/\/$/, '')] || (p.match(/\/((?:album|track)=\d+)/) || [])[1];
    if (id) return sound(`https://bandcamp.com/EmbeddedPlayer/${id}/size=large/bgcol=000000/linkcol=ff3b2f/tracklist=false/artwork=small/transparent=true/`, 120);
  }
  if (/\.(mp4|webm)$/i.test(p)) return { kind: 'file', tag: 'video', src: u.href };
  if (/\.(mp3|wav|ogg)$/i.test(p)) return { kind: 'file', tag: 'audio', src: u.href };
  if (pasted && PLAYERS.test(u.hostname)) return u.hostname.includes('soundcloud') || u.hostname.includes('spotify') ? sound(u.href, 166) : film(u.href);
  return null;
};
const media = l => {
  const url = /^https?:\/\//i.test(l.url || '') ? l.url.trim() : '';
  const x = player(l.url);
  if (!x) return url && `<p><a href="${esc(url)}">${esc(l.label || url)}</a></p>`;
  if (x.kind === 'file') return `<${x.tag} class="${x.tag}" controls preload="metadata" src="${esc(x.src)}"></${x.tag}>`;
  return `<iframe class="${x.kind}" src="${esc(x.src)}"${x.h ? ` height="${x.h}"` : ''} title="${esc(l.label || 'player')}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
};

// The text, open on the page or folded behind a button like the credits.
const words = w => {
  const all = String(w.text || '').trim();
  if (!all || !w.text_fold) return line(w.text);
  const [first, ...more] = all.split('\n');
  let label = String(w.text_button || '').trim(), inside = all;
  if (!label && more.length && first.length <= 60) { label = first.trim(); inside = more.join('\n').trim(); }
  return `<details><summary>${esc(label || 'text')}</summary>${esc(inside).replace(/\n/g, '<br>')}</details>`;
};

// Music has its own place: a button like the credits, with the players inside.
const isSound = l => { const x = player(l?.url); return !!x && (x.kind === 'sound' || x.tag === 'audio'); };
const music = w => {
  const all = [...(w.music || []), ...(w.links || []).filter(isSound)].filter(l => l && l.url).map(media).filter(Boolean);
  return all.length ? `<details class="music"><summary>${esc(String(w.music_button || '').trim() || 'music')}</summary>${all.join('\n')}</details>` : '';
};

// Everything there is to look at in a show: [name, html]
const views = w => [
  ['photo', picture(w.photo, w.photo_description)],
  ...(w.more_photos || []).filter(p => p && p.photo).map((p, i) => [`photo${i + 2}`, picture(p.photo, p.description)]),
  ['cover', w.hover_photo && w.hover_inside ? picture(w.hover_photo, w.photo_description) : ''],
  ...(w.links || []).map((l, i) => [`media${i + 1}`, l && !isSound(l) ? media(l) : '']),
].filter(p => p[1]);
const isLink = html => html.startsWith('<p>');

// One at a time, with an arrow that only goes forward and comes round to the first again.
// Shows arranged by hand stay as they are, until the form says otherwise.
const loops = w => {
  const n = views(w).filter(p => !isLink(p[1])).length;
  return n > 1 && (w.gallery ? w.gallery === 'one at a time' : !String(w.layout || '').trim() || /(^|\|)\s*loop\s/.test(w.layout));
};
const loop = w => {
  const all = views(w).filter(p => !isLink(p[1])).map(p => p[1]), dim = w.photo && size(w.photo), r = Math.min(1.78, Math.max(1.25, dim ? dim[0] / dim[1] : 1.6));
  return `<div class="loop" style="--r:${r.toFixed(3)}"><div class="window">
${all.map((h, i) => `<div class="slide${i ? '' : ' on'}">${/^<(iframe|video)/.test(h) ? `<template>${h}</template>` : h}</div>`).join('\n')}
</div><button class="next" type="button" aria-label="Next picture">&rarr;</button></div>`;
};

// The movable pieces of a show page: [name, html]
const pieces = w => {
  const on = loops(w), all = views(w), rest = all.filter(p => p[0] !== 'photo');
  return [
    ...(on ? [['loop', loop(w)]] : all.filter(p => p[0] === 'photo')),
    ['text', words(w)],
    ['place', line([w.place, w.year].filter(Boolean).join(', '))],
    ...(on ? rest.filter(p => isLink(p[1])) : rest),
    ['music', music(w)],
    ['credits', w.credits ? `<details><summary>credits</summary>${esc(w.credits).replace(/\n/g, '<br>')}</details>` : ''],
  ].filter(p => p[1]);
};
// A layout made before the loop was switched on has no place for it, so it waits until a new one is made.
const layoutOf = w => loops(w) && !/(^|\|)\s*loop\s/.test(w.layout || '') ? '' : w.layout;

// Layout made on the drag page, e.g. "photo 0 0 60 | text 62 3 30 1.5" (left, top, width, text size)
const readLayout = v => {
  const m = new Map();
  for (const part of String(v || '').split('|')) {
    const [name, ...n] = part.trim().split(/\s+/), [x, y, width, size = 1] = n.map(Number);
    if (/^[a-z]+\d*$/.test(name) && n.length >= 3 && [x, y, width, size].every(Number.isFinite) && width > 0)
      m.set(name, { x, y, width, size, z: m.size + 1 });
  }
  return m;
};
const item = ([name, html], l) =>
  `<div class="item" data-name="${name}"${l ? ` style="--x:${l.x};--y:${l.y};--w:${l.width};--s:${l.size};z-index:${l.z}"` : ''}>${html.trim()}</div>`;
const body = w => {
  const all = pieces(w), at = readLayout(layoutOf(w));
  const placed = all.filter(p => at.has(p[0])).sort((a, b) => at.get(a[0]).y - at.get(b[0]).y || at.get(a[0]).x - at.get(b[0]).x);
  const open = loops(w) ? '<div class="loopbox">' : box(w);
  if (!placed.length) return `${open}\n${all.map(p => item(p)).join('\n')}\n</div>`;
  const rest = all.filter(p => !at.has(p[0]));
  return `<div class="stage">\n${placed.map(p => item(p, at.get(p[0]))).join('\n')}\n</div>${
    rest.length ? `\n<div class="box small left rest">\n${rest.map(p => item(p)).join('\n')}\n</div>` : ''}`;
};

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
<section id="show" data-layout="${esc(layoutOf(w))}" data-title="${esc(w.title)}">
${body(w)}
</section>
<nav class="foot">
<hr>
<a href="/">../</a>${next !== w ? `
<a href="${link(next.id)}">next: ${esc(next.name)}/</a>` : ''}
</nav>${loops(w) ? '\n<script src="/loop.js"></script>' : ''}
<script>if(location.hash==='#edit'){const s=document.createElement('script');s.src='/edit.js';document.body.append(s)}</script>`);
};

const front = works.find(w => w.front && shown(w)) || works.find(shown);

const home = shell(site.name, site.about, `<main class="home">
<div class="centre">
<div>
<h1>Index of /${esc(root)}</h1>
<nav id="ls">
${list}
<a href="/about" style="--c:#fff"><span>about.txt</span><span></span></a>
</nav>
</div>
${front ? `<canvas id="eye" width="150" height="300"${data(front)} aria-hidden="true"></canvas>` : ''}
</div>
</main>
<script src="/pixels.js"></script>`);

const about = shell(`About — ${site.name}`, site.about, `${path('about.txt')}
<section>
${line(site.about)}${site.email ? `<p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ''}
</section>
<nav class="foot">
<hr>
<a href="/">../</a>
</nav>`);

const edit = shell('Edit', '', `<meta name="robots" content="noindex">
${path('edit')}
<section><p><a href="/frame">Main page pictures: choose what goes in the frame</a></p>
<p><br>Show pages: pick one, then drag things around.</p>
${works.map(w => `<p><a href="${link(w.id)}#edit">${esc(w.name)}/</a></p>`).join('\n')}</section>`);

const frame = shell('Frame', '', `<meta name="robots" content="noindex">
${path('frame')}
<section id="framing">
<div id="works">${works.filter(shown).map(w => `<button data-id="${esc(w.id)}" data-title="${esc(w.title)}"${data(w)} style="--c:${w.color}">${esc(w.name)}/</button>`).join('\n')}</div>
<div id="photo"><img id="whole" alt="" draggable="false"><div id="cut"><div id="corner"></div></div></div>
<canvas id="result" width="150" height="300"></canvas>
<div id="tools"><label>how much fits in <input id="size" type="range" min="12" max="100" step=".5"></label>
<button id="again">start over</button> <button id="copy" class="go">copy frame</button> <a href="https://app.pagescms.org" target="_blank" rel="noopener">open the form</a>
<p id="say"></p></div>
</section>
<script src="/pixels.js"></script>
<script src="/frame.js"></script>`);

const lost = shell('404', '', `${path('404')}
<section><p>Nothing here.</p><p><a href="/">../</a></p></section>`);

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('images', 'dist/images', { recursive: true });
for (const f of ['style.css', 'pixels.js', 'edit.js', 'frame.js', 'loop.js']) cpSync(f, `dist/${f}`);
writeFileSync('dist/index.html', home);
writeFileSync('dist/about.html', about);
writeFileSync('dist/404.html', lost);
writeFileSync('dist/edit.html', edit);
if (works.some(shown)) writeFileSync('dist/frame.html', frame);
works.forEach((w, i) => writeFileSync(`dist/${w.id}.html`, show(w, i)));
// Old Squarespace addresses that changed
writeFileSync('dist/_redirects', '/new-page-1 / 301\n/hostage-icberg-x /hostage-iceberg-x 301\n');
// Keeps the .pages.dev test address out of Google. The real domain is not affected.
writeFileSync('dist/_headers', 'https://:project.pages.dev/*\n  X-Robots-Tag: noindex\n');
console.log(`Built ${works.length} show pages`);

// The drag page: open any show with #edit at the end of its address.
// Nothing here changes the site. "Copy layout" gives a line of text to paste in the form.
{
  const show = document.getElementById('show');
  const saved = show.dataset.layout.trim();
  const key = 'layout:' + location.pathname;
  const r = n => Math.round(n * 10) / 10;
  const isText = i => !!i.el.querySelector('details') || !i.el.querySelector('img,iframe,video,audio');

  const css = document.createElement('style');
  css.textContent = `
.item{position:relative;outline:1px dashed #666;cursor:move;touch-action:none;user-select:none}
.item::before{content:attr(data-name);position:absolute;left:0;bottom:100%;font:12px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#999;pointer-events:none}
.item.on{outline:2px solid var(--red)}.item.on::before{color:var(--red)}
.item>:not(.grip){pointer-events:none}.item img{-webkit-user-drag:none}
.grip{position:absolute;right:-9px;bottom:-9px;width:20px;height:20px;background:var(--red);cursor:nwse-resize;touch-action:none;display:none}
.item.on .grip{display:block}
.stage{min-height:calc(100svh - 60px);padding-bottom:60px}body{padding-bottom:170px}
.stage{outline:1px solid #888;transform-origin:50% 0}
.stage.grid{background-image:linear-gradient(90deg,#3aa0ff66 1px,#0000 1px),linear-gradient(#3aa0ff66 1px,#0000 1px)}
.gap{position:fixed;z-index:997;pointer-events:none;background:#ffd60a;display:none}
.gap b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:#ffd60a;color:#000;font:700 12px/1.5 ui-monospace,Menlo,Consolas,monospace;padding:0 5px;white-space:nowrap}
.gap.same,.gap.same b{background:#2ee66b}
#bar label{display:flex;gap:6px;align-items:center;color:#d6d6d6}
#bar input,#bar select{font:inherit;width:62px;background:#000;color:#fff;border:1px solid #777;padding:6px}
#bar input:disabled{color:#777;border-color:#444}
#bar i{width:1px;height:26px;background:#555}
.line{position:fixed;background:var(--red);z-index:998;pointer-events:none;display:none}
#bar{position:fixed;inset:auto 0 0 0;z-index:999;background:#000;border-top:1px solid var(--red);padding:8px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font:14px/1.4 ui-monospace,Menlo,Consolas,monospace}
#bar button{font:inherit;color:var(--red);background:#000;border:1px solid var(--red);padding:7px 10px;cursor:pointer}
#bar button:hover,#bar button:focus-visible{background:var(--red);color:#000}
#bar button:disabled{color:#777;border-color:#444;background:#000;cursor:default}
#bar .go{background:var(--red);color:#000}#bar .go:hover{background:#fff}
#say{flex:1 1 100%;color:#d6d6d6}`;
  document.head.append(css);

  const bar = document.createElement('div');
  bar.id = 'bar';
  if (innerWidth < 761) {
    bar.textContent = 'Open this page on a computer to drag things. On phones the pieces are stacked automatically.';
    document.body.append(bar);
  } else {
    // take every piece's present place on the page
    const wide = show.clientWidth - 32, box = show.getBoundingClientRect();
    const items = [...show.querySelectorAll('.item')].map(el => {
      const b = el.getBoundingClientRect(), s = getComputedStyle(el);
      return { el, name: el.dataset.name, x: r((b.left - box.left - 16) / wide * 100), y: r((b.top - box.top) / wide * 100), w: r(b.width / wide * 100),
        s: Number(s.getPropertyValue('--s')) || 1, z: Number(s.zIndex) || 0 };
    });
    // text boxes start only as wide as their words, so they can move sideways straight away
    if (!saved) for (const i of items) if (isText(i)) {
      i.el.style.width = 'max-content';
      i.w = i.name === 'credits' || i.name === 'music' ? 35 : Math.min(i.w, 50, Math.ceil(i.el.offsetWidth / wide * 100) + 1);
      i.el.style.width = '';
    }
    const start = read(saved), text = () => [...items].sort((a, b) => a.z - b.z)
      .map(i => [i.name, r(i.x), r(i.y), r(i.w), Math.round(i.s * 100) / 100].join(' ')).join(' | ');
    function read(v) {
      return String(v || '').split('|').map(p => p.trim().split(/\s+/)).filter(p => p.length > 3)
        .map(([name, x, y, w, s]) => ({ name, x: +x, y: +y, w: +w, s: +(s || 1) }));
    }
    const apply = list => list.forEach((p, n) => { const i = items.find(i => i.name === p.name); if (i) Object.assign(i, p, { z: n + 1 }); });
    apply(start);

    const stage = document.createElement('div');
    stage.className = 'stage';
    items.sort((a, b) => a.z - b.z).forEach((i, n) => {
      i.z = n + 1;
      i.el.append(Object.assign(document.createElement('div'), { className: 'grip' }));
      stage.append(i.el);
    });
    show.replaceChildren(stage);

    let on = null, past = [];
    const paint = () => {
      for (const i of items) {
        const st = i.el.style;
        st.setProperty('--x', i.x); st.setProperty('--y', i.y); st.setProperty('--w', i.w); st.setProperty('--s', i.s);
        st.zIndex = i.z;
        i.el.classList.toggle('on', i === on);
      }
      for (const b of bar.querySelectorAll('[data-text]')) b.disabled = !on || !isText(on);
      for (const b of bar.querySelectorAll('[data-any]')) b.disabled = !on;
      undo.disabled = !past.length;
      for (const [k, f] of Object.entries(field)) { f.disabled = !on; if (document.activeElement !== f) f.value = on ? r(on[k]) : ''; }
      if (stage.style.transform) stage.style.marginBottom = `${stage.getBoundingClientRect().height - stage.offsetHeight}px`;
      measure();
    };
    const keep = () => { try { localStorage.setItem(key, JSON.stringify({ saved, now: text() })); } catch {} };
    const mark = () => { past.push(text()); if (past.length > 100) past.shift(); };
    const say = Object.assign(document.createElement('span'), { id: 'say' });
    const hint = 'Drag to move, red corner to resize. The bars show the distance to the neighbours: green means it is exactly your gap.';
    const button = (label, fn, need, cls) => {
      const b = Object.assign(document.createElement('button'), { textContent: label, onclick: fn, className: cls || '' });
      if (need) b.dataset[need] = '';
      bar.append(b);
      return b;
    };
    const change = fn => () => { mark(); fn(); keep(); paint(); say.textContent = hint; };
    button('text −', change(() => { on.s = Math.max(.6, on.s / 1.12); }), 'text');
    button('text +', change(() => { on.s = Math.min(12, on.s * 1.12); }), 'text');
    button('bring to front', change(() => { on.z = Math.max(...items.map(i => i.z)) + 1; }), 'any');
    const undo = button('undo', () => { apply(read(past.pop())); keep(); paint(); });
    button('start over', () => { mark(); try { localStorage.removeItem(key); } catch {} apply(first); paint(); say.textContent = 'Back to how the page is now. Undo brings your changes back.'; });
    const rule = () => bar.append(document.createElement('i'));
    const labelled = (name, el) => { const l = document.createElement('label'); l.append(name, el); bar.append(l); return el; };
    const number = (name, step) => labelled(name, Object.assign(document.createElement('input'), { type: 'number', step, min: 0 }));

    // zoom
    rule();
    let Z = 1;
    const zoom = z => {
      const was = Z;
      Z = Math.min(1, Math.max(.1, z));
      stage.style.transform = Z < 1 ? `scale(${Z})` : '';
      stage.style.marginBottom = `${-stage.offsetHeight * (1 - Z)}px`;
      scrollTo(0, scrollY * Z / was);
      size.textContent = Math.round(Z * 100) + '%';
      measure();
    };
    button('zoom −', () => zoom(Z - .1));
    const size = button('100%', () => zoom(1));
    button('zoom +', () => zoom(Z + .1));
    button('whole page', () => { zoom((innerHeight - bar.offsetHeight - 80) / Math.max(...items.map(i => i.y / 100 * stage.clientWidth + i.el.offsetHeight), 200)); scrollTo(0, 0); });

    // exact place of the chosen piece, in hundredths of the page width
    rule();
    const field = { x: number('left', .5), y: number('top', .5), w: number('width', .5) };
    for (const [k, f] of Object.entries(field)) f.addEventListener('change', () => {
      if (!on || f.value === '') return;
      mark();
      if (k === 'w') on.w = Math.min(100 - on.x, Math.max(5, +f.value)); else if (k === 'x') on.x = Math.min(100 - on.w, Math.max(0, +f.value)); else on.y = Math.max(0, +f.value);
      keep(); paint();
    });

    // one distance for everything
    rule();
    const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
    const gap = number('gap', .5);
    gap.value = store('gap') || 2;
    const G = () => Math.max(0, +gap.value || 0);
    gap.addEventListener('input', () => { store('gap', G()); measure(); });
    const crosses = (a, b, axis) => axis === 'x' ? a.x < b.x + b.w - .1 && b.x < a.x + a.w - .1 : a.y < b.y + high(b) - .1 && b.y < a.y + high(a) - .1;
    button('same gaps ↕', change(() => {
      const col = items.filter(i => i === on || crosses(i, on, 'x')).sort((a, b) => a.y - b.y);
      for (let n = 1; n < col.length; n++) col[n].y = col[n - 1].y + high(col[n - 1]) + G();
    }), 'any').title = 'Everything above and below the chosen piece gets the same distance';
    button('same gaps ↔', () => {
      const row = items.filter(i => i === on || crosses(i, on, 'y')).sort((a, b) => a.x - b.x);
      const need = row.reduce((n, i) => n + i.w + G(), row[0].x - G());
      if (need > 100.1) { say.textContent = `These don't fit next to each other: they need ${r(need)} of 100. Make them narrower or the gap smaller.`; return; }
      change(() => { for (let n = 1; n < row.length; n++) row[n].x = row[n - 1].x + row[n - 1].w + G(); })();
    }, 'any').title = 'Everything beside the chosen piece gets the same distance';
    const grid = labelled('grid', document.createElement('select'));
    for (const g of [0, 1, 2, 2.5, 5, 10]) grid.append(new Option(g || 'off', g));
    const showGrid = () => { stage.classList.toggle('grid', +grid.value > 0); const px = stage.clientWidth * grid.value / 100; stage.style.backgroundSize = `${px}px ${px}px`; store('grid', grid.value); };
    addEventListener('resize', () => showGrid());
    grid.value = store('grid') || 0;
    if (grid.selectedIndex < 0) grid.value = 0;
    grid.addEventListener('change', showGrid);
    showGrid();
    rule();
    button('copy layout', async () => {
      const t = text();
      let ok = true;
      try { await navigator.clipboard.writeText(t); } catch { ok = false; }
      if (ok) say.textContent = `Copied. In the form, open ${show.dataset.title}, paste it in "Layout" and save.`;
      else prompt('Copy this line, then paste it in "Layout" in the form:', t);
    }, '', 'go');
    button('open the form', () => open('https://app.pagescms.org', '_blank', 'noopener'));
    bar.append(say);
    document.body.append(bar);
    say.textContent = hint;

    // guide lines, shown when edges or middles line up
    const lines = ['x', 'y'].map(() => document.body.appendChild(Object.assign(document.createElement('div'), { className: 'line' })));
    const hide = () => lines.forEach(l => { l.style.display = 'none'; });
    const W = () => stage.clientWidth;
    const high = i => i.el.offsetHeight / W() * 100;
    // the four bars from the chosen piece to its nearest neighbours, or to the edge of the page
    const bars = [0, 1, 2, 3].map(() => {
      const d = Object.assign(document.createElement('div'), { className: 'gap' });
      d.append(document.createElement('b'));
      return document.body.appendChild(d);
    });
    function measure() {
      if (!on) { bars.forEach(b => { b.style.display = 'none'; }); return; }
      const o = stage.getBoundingClientRect(), k = W() * Z / 100, h = high(on), others = items.filter(i => i !== on);
      const col = others.filter(i => crosses(i, on, 'x')), row = others.filter(i => crosses(i, on, 'y'));
      const best = (list, dist) => list.map(i => ({ i, d: dist(i) })).filter(v => v.d > -.05).sort((a, b) => a.d - b.d)[0];
      const up = best(col, i => on.y - i.y - high(i)) || { d: on.y }, down = best(col, i => i.y - on.y - h);
      const lft = best(row, i => on.x - i.x - i.w) || { d: on.x }, rgt = best(row, i => i.x - on.x - on.w) || { d: 100 - on.x - on.w };
      const cx = v => v?.i ? (Math.max(on.x, v.i.x) + Math.min(on.x + on.w, v.i.x + v.i.w)) / 2 : on.x + on.w / 2;
      const cy = v => v?.i ? (Math.max(on.y, v.i.y) + Math.min(on.y + h, v.i.y + high(v.i))) / 2 : on.y + h / 2;
      const put = (n, v, x, y, w, t) => {
        const b = bars[n];
        b.style.display = v && v.d > .04 ? 'block' : 'none';
        if (!v) return;
        b.style.cssText += `;left:${o.left + x * k}px;top:${o.top + y * k}px;width:${w ? w * k : 3}px;height:${t ? t * k : 3}px`;
        b.firstChild.textContent = r(v.d);
        b.classList.toggle('same', Math.abs(v.d - G()) < .06);
      };
      put(0, up, cx(up), on.y - up.d, 0, up.d);
      put(1, down, cx(down), on.y + h, 0, down?.d);
      put(2, lft, on.x - lft.d, cy(lft), lft.d, 0);
      put(3, rgt, on.x + on.w, cy(rgt), rgt.d, 0);
    }
    addEventListener('scroll', measure, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);

    // extra: pairs [point, target] that only count together, for the gap and the grid
    const snap = (axis, points, targets, extra = []) => {
      let best = null;
      const g = +grid.value;
      for (const [p, t, own] of [...points.flatMap(p => targets.map(t => [p, t])), ...extra, ...(g ? points.map(p => [p, Math.round(p / g) * g]) : [])]) {
        const d = t - p, far = Math.abs(d) - (own ? .15 : 0);
        if (Math.abs(d) * W() * Z / 100 < 7 && (!best || far < best.far)) best = { d, t, far };
      }
      const l = lines[axis === 'x' ? 0 : 1], b = stage.getBoundingClientRect();
      l.style.display = best ? 'block' : 'none';
      if (best) l.style.cssText += axis === 'x' ? `;left:${b.left + best.t / 100 * W() * Z}px;top:0;width:1px;height:100vh` : `;top:${b.top + best.t / 100 * W() * Z}px;left:0;height:1px;width:100vw`;
      return best ? best.d : 0;
    };

    stage.addEventListener('pointerdown', e => {
      const el = e.target.closest('.item');
      on = items.find(i => i.el === el) || null;
      paint();
      if (!on || e.button) return;
      e.preventDefault();
      const i = on, sizing = e.target.classList.contains('grip'), from = { ...i, px: e.pageX, py: e.pageY }, others = items.filter(o => o !== i);
      const xs = [0, 50, 100, ...others.flatMap(o => [o.x, o.x + o.w / 2, o.x + o.w])], ys = [0, ...others.flatMap(o => [o.y, o.y + high(o)])];
      let moved = false;
      el.setPointerCapture(e.pointerId);
      const move = m => {
        const dx = (m.pageX - from.px) / W() / Z * 100, dy = (m.pageY - from.py) / W() / Z * 100;
        if (!moved) { if (Math.hypot(m.pageX - from.px, m.pageY - from.py) < 3) return; moved = true; mark(); }
        if (sizing) {
          i.w = Math.min(100 - i.x, Math.max(5, from.w + dx));
          if (!m.altKey) i.w = Math.min(100 - i.x, Math.max(5, i.w + snap('x', [i.x + i.w], xs)));
        } else {
          i.x = from.x + dx; i.y = from.y + dy;
          if (!m.altKey) {
            const h = high(i);
            const beside = others.filter(o => crosses(o, i, 'y')), above = others.filter(o => crosses(o, i, 'x'));
            i.x += snap('x', [i.x, i.x + i.w / 2, i.x + i.w], xs, beside.flatMap(o => [[i.x, o.x + o.w + G(), 1], [i.x + i.w, o.x - G(), 1]]));
            i.y += snap('y', [i.y, i.y + h], ys, above.flatMap(o => [[i.y, o.y + high(o) + G(), 1], [i.y + h, o.y - G(), 1]]));
          }
          i.x = Math.min(100 - i.w, Math.max(0, i.x)); i.y = Math.max(0, i.y);
        }
        paint();
      };
      // keep scrolling while a piece is held near the top or bottom of the window
      let last = null;
      const track = m => { last = m; move(m); };
      const roll = setInterval(() => {
        if (!last || !moved) return;
        const low = innerHeight - bar.offsetHeight - 40, v = last.clientY > low ? 14 : last.clientY < 40 && scrollY > 0 ? -14 : 0;
        if (!v) return;
        if (v > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2 && !sizing) stage.style.minHeight = `${stage.offsetHeight + 60}px`;
        scrollBy(0, v);
        move({ pageX: last.clientX + scrollX, pageY: last.clientY + scrollY, altKey: last.altKey });
      }, 16);
      const end = () => {
        clearInterval(roll);
        el.removeEventListener('pointermove', track); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
        hide();
        if (moved) { keep(); say.textContent = hint; }
      };
      el.addEventListener('pointermove', track); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    });
    addEventListener('keydown', e => {
      if (e.target.matches?.('input,select')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (past.length) undo.click(); return; }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d || !on) return;
      e.preventDefault();
      if (!e.repeat) mark();
      const k = e.shiftKey ? 2 : .2;
      on.x = Math.min(100 - on.w, Math.max(0, on.x + d[0] * k)); on.y = Math.max(0, on.y + d[1] * k);
      keep(); paint();
    });

    const first = read(text());
    try {
      const d = JSON.parse(localStorage.getItem(key));
      if (d && d.saved === saved && d.now !== text()) { apply(read(d.now)); say.textContent = 'These are your changes from last time. They are not on the site yet.'; }
    } catch {}
    paint();
  }
}

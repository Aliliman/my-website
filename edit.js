// The drag page: open any show with #edit at the end of its address.
// Nothing here changes the site. "Copy layout" gives a line of text to paste in the form.
{
  const show = document.getElementById('show');
  const saved = show.dataset.layout.trim();
  const key = 'layout:' + location.pathname;
  const NAMES = { photo: 'photo', text: 'text', place: 'place', credits: 'credits' };
  const r = n => Math.round(n * 10) / 10;
  const isText = i => !i.el.querySelector('img,iframe,video,audio');

  const css = document.createElement('style');
  css.textContent = `
.item{position:relative;outline:1px dashed #666;cursor:move;touch-action:none;user-select:none}
.item::before{content:attr(data-name);position:absolute;left:0;bottom:100%;font:12px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#999;pointer-events:none}
.item.on{outline:2px solid var(--red)}.item.on::before{color:var(--red)}
.item>:not(.grip){pointer-events:none}.item img{-webkit-user-drag:none}
.grip{position:absolute;right:-9px;bottom:-9px;width:20px;height:20px;background:var(--red);cursor:nwse-resize;touch-action:none;display:none}
.item.on .grip{display:block}
.stage{min-height:calc(100svh - 60px);padding-bottom:120px}
.line{position:fixed;background:var(--red);z-index:998;pointer-events:none;display:none}
#bar{position:fixed;inset:auto 0 0 0;z-index:999;background:#000;border-top:1px solid var(--red);padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font:14px/1.4 ui-monospace,Menlo,Consolas,monospace}
#bar button{font:inherit;color:var(--red);background:#000;border:1px solid var(--red);padding:7px 10px;cursor:pointer}
#bar button:hover,#bar button:focus-visible{background:var(--red);color:#000}
#bar button:disabled{color:#777;border-color:#444;background:#000;cursor:default}
#bar .go{background:var(--red);color:#000}#bar .go:hover{background:#fff}
#say{flex:1 1 220px;color:#d6d6d6}`;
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
      i.w = i.name === 'credits' ? 35 : Math.min(i.w, 50, Math.ceil(i.el.offsetWidth / wide * 100) + 1);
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
    };
    const keep = () => { try { localStorage.setItem(key, JSON.stringify({ saved, now: text() })); } catch {} };
    const mark = () => { past.push(text()); if (past.length > 100) past.shift(); };
    const say = Object.assign(document.createElement('span'), { id: 'say' });
    const hint = 'Drag to move. Drag the red corner to resize (make big things smaller first, then move them). Arrow keys for small steps.';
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
    bar.append(say);
    button('copy layout', async () => {
      const t = text();
      let ok = true;
      try { await navigator.clipboard.writeText(t); } catch { ok = false; }
      if (ok) say.textContent = `Copied. In the form, open ${show.dataset.title}, paste it in "Layout" and save.`;
      else prompt('Copy this line, then paste it in "Layout" in the form:', t);
    }, '', 'go');
    button('open the form', () => open('https://app.pagescms.org', '_blank', 'noopener'));
    document.body.append(bar);
    say.textContent = hint;

    // guide lines, shown when edges or middles line up
    const lines = ['x', 'y'].map(() => document.body.appendChild(Object.assign(document.createElement('div'), { className: 'line' })));
    const hide = () => lines.forEach(l => { l.style.display = 'none'; });
    const W = () => stage.clientWidth;
    const high = i => i.el.offsetHeight / W() * 100;
    const snap = (axis, points, targets) => {
      let best = null;
      for (const p of points) for (const t of targets) {
        const d = t - p;
        if (Math.abs(d) * W() / 100 < 7 && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
      }
      const l = lines[axis === 'x' ? 0 : 1], b = stage.getBoundingClientRect();
      l.style.display = best ? 'block' : 'none';
      if (best) l.style.cssText += axis === 'x' ? `;left:${b.left + best.t / 100 * W()}px;top:0;width:1px;height:100vh` : `;top:${b.top + best.t / 100 * W()}px;left:0;height:1px;width:100vw`;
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
        const dx = (m.pageX - from.px) / W() * 100, dy = (m.pageY - from.py) / W() * 100;
        if (!moved) { if (Math.hypot(m.pageX - from.px, m.pageY - from.py) < 3) return; moved = true; mark(); }
        if (sizing) {
          i.w = Math.min(100 - i.x, Math.max(5, from.w + dx));
          if (!m.altKey) i.w = Math.min(100 - i.x, Math.max(5, i.w + snap('x', [i.x + i.w], xs)));
        } else {
          i.x = from.x + dx; i.y = from.y + dy;
          if (!m.altKey) {
            const h = high(i);
            i.x += snap('x', [i.x, i.x + i.w / 2, i.x + i.w], xs);
            i.y += snap('y', [i.y, i.y + h], ys);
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

/* Markups toolbar (centered) with tap-to-expand flyouts. Light + dark, scrim under light. */
(() => {
  const FLYOUT_GAP = 8;
  const EDGE = 8;
  const BAR_H = 36;

  const dark = () => window.TTG.isDark();
  const ico = (name) => `icons/tb/${dark() ? 'dark' : 'light'}/${name}.svg`;

  // kind: tool (selectable) | action (momentary)
  const ITEMS = [
    { id: 'markup', kind: 'tool', icon: 'markup', selected: true },
    { id: 'favorites', kind: 'row' },
    { id: 'squiggle', kind: 'tool', icon: 'squiggle' },
    { id: 'check', kind: 'tool', icon: 'check', hold: 'shapes' },
    { id: 'callout', kind: 'tool', icon: 'callout' },
    { id: 'square', kind: 'tool', icon: 'square', hold: 'measure' },
    { kind: 'divider' },
    { id: 'pen', kind: 'tool', icon: 'pen', special: 'pen' },
    { id: 'photos', kind: 'tool', icon: 'photos', special: 'photos' },
    { id: 'more', kind: 'action', icon: 'more' },
    { kind: 'divider' },
    { id: 'pointer', kind: 'tool', icon: 'pointer' },
    { id: 'fill', kind: 'action', special: 'fill' },
    { id: 'undo', kind: 'action', icon: 'undo' },
    { kind: 'divider', lightOnly: true },
    { id: 'caret', kind: 'action', icon: 'caret', lightOnly: true },
  ];

  // Flyouts (light/dark share the same layout)
  const FLYOUTS = {
    // checkmark icon button
    shapes: { items: ['callout', 'cloud', 'text', 'measure'] },
    // square icon button
    measure: { items: ['star', '|', 'distance', 'lineloose', 'freeform', 'polygon', 'rectarea', '|', 'rulerslide'], center: true },
  };

  let selected = 'markup';
  let collapsed = false;
  let toolbar = null;   // { wrap, el }
  let flyout = null;    // { wrap, el, owner }

  function btn(item) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tb-btn';
    b.dataset.id = item.id;
    const inner = document.createElement('span');
    inner.className = 'tb-inner';
    if (item.special === 'pen') {
      inner.innerHTML = `<span class="ic"><img class="pen" src="${ico('pen')}" alt=""></span>`;
    } else if (item.special === 'photos') {
      inner.innerHTML = `<span class="ic"><img class="photos" src="${ico('photos')}" alt=""></span>`;
    } else if (item.special === 'fill') {
      inner.innerHTML = '<span class="ic"><span class="fill-swatch"></span></span>';
    } else {
      inner.innerHTML = `<span class="ic"><img src="${ico(item.icon)}" alt=""></span>`;
    }
    b.appendChild(inner);
    if (item.hold) {
      const h = document.createElement('img');
      h.className = 'hold';
      h.src = ico('hold');
      h.alt = '';
      b.appendChild(h);
    }
    return b;
  }

  function buildToolbar() {
    if (toolbar) toolbar.wrap.remove();
    const wrap = document.createElement('div');
    wrap.className = 'tb-wrap';
    const scrim = document.createElement('div');
    scrim.className = 'menu-shadow tb-scrim';
    const el = document.createElement('div');
    el.className = 'toolbar';

    el.classList.toggle('is-collapsed', collapsed);
    for (const it of ITEMS) {
      if (it.lightOnly && dark()) continue;
      if (collapsed && it.id !== 'caret') continue;
      if (it.kind === 'divider') {
        const d = document.createElement('div');
        d.className = 'tb-divider';
        el.appendChild(d);
      } else if (it.kind === 'row') {
        const r = document.createElement('div');
        r.className = 'tb-row';
        r.innerHTML = `<img src="${ico('star-mini')}" alt=""><span class="tb-row-line"><i></i></span>`;
        el.appendChild(r);
      } else {
        const b = btn(it);
        b.dataset.kind = it.kind;
        if (it.hold) b.dataset.hold = it.hold;
        if (it.id === selected) b.classList.add('is-selected');
        el.appendChild(b);
      }
    }
    wrap.append(scrim, el);
    document.body.appendChild(wrap);
    toolbar = { wrap, el };
  }

  /* ---------- flyouts ---------- */
  function closeFlyout() {
    if (!flyout) return;
    flyout.wrap.remove();
    toolbar?.el.querySelectorAll('.tb-btn.is-open').forEach((b) => b.classList.remove('is-open'));
    flyout = null;
  }

  function openFlyout(kind, owner) {
    closeFlyout();
    const def = FLYOUTS[kind];
    const wrap = document.createElement('div');
    wrap.className = 'fly-wrap';
    const scrim = document.createElement('div');
    scrim.className = 'menu-shadow fly-scrim';
    const el = document.createElement('div');
    el.className = 'flyout' + (def.center ? ' is-center' : '');
    for (const name of def.items) {
      if (name === '|') {
        const d = document.createElement('div');
        d.className = 'fly-divider';
        el.appendChild(d);
        continue;
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tb-btn';
      b.dataset.id = name;
      b.dataset.kind = 'fly';
      b.innerHTML = `<span class="tb-inner"><span class="ic"><img src="${ico(name)}" alt=""></span></span>`;
      el.appendChild(b);
    }
    wrap.append(scrim, el);
    document.body.appendChild(wrap);

    // position: 8px to the right of the toolbar, aligned with the pressed button
    const tb = toolbar.el.getBoundingClientRect();
    const ob = owner.getBoundingClientRect();
    const fw = wrap.offsetWidth;
    const fh = wrap.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const spaceRight = vw - EDGE - (tb.right + FLYOUT_GAP);
    const spaceLeft = tb.left - FLYOUT_GAP - EDGE;
    // toolbar sits on the right edge, so prefer opening toward the left
    let side = 'left';
    if (fw > spaceLeft) side = fw <= spaceRight || spaceRight > spaceLeft ? 'right' : 'left';
    const room = side === 'right' ? spaceRight : spaceLeft;
    let width = fw;
    if (fw > room) {            // not enough room on either side: keep the 8px gap, make it scrollable
      width = Math.max(room, 88);
      el.style.maxWidth = width + 'px';
      el.style.overflowX = 'auto';
    }
    const left = side === 'right' ? tb.right + FLYOUT_GAP : tb.left - FLYOUT_GAP - width;
    let top = ob.top + (ob.height - fh) / 2;
    top = Math.max(BAR_H + EDGE, Math.min(top, vh - fh - EDGE));
    wrap.style.left = left + 'px';
    wrap.style.top = top + 'px';

    owner.classList.add('is-open');
    flyout = { wrap, el, owner, kind };
  }

  /* ---------- interactions ---------- */
  function setSelected(id) {
    selected = id;
    toolbar.el.querySelectorAll('.tb-btn[data-kind="tool"]').forEach((b) =>
      b.classList.toggle('is-selected', b.dataset.id === id));
  }

  let pressed = null;
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest?.('.tb-btn');
    // dismiss flyout on any press outside it (the owner button toggles itself)
    if (flyout && !flyout.wrap.contains(e.target) && !(b && b === flyout.owner)) closeFlyout();
    if (!b) return;
    pressed = b;
    b.classList.add('is-pressed');
  }, true);
  const release = () => { if (pressed) { pressed.classList.remove('is-pressed'); pressed = null; } };
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);

  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('.tb-btn');
    if (!b) return;
    window.TTG.bump('taps');
    const kind = b.dataset.kind;
    if (b.dataset.id === 'caret') {
      collapsed = !collapsed;
      closeFlyout();
      buildToolbar();
      return;
    }
    if (b.dataset.hold) {
      if (flyout && flyout.owner === b) closeFlyout();
      else openFlyout(b.dataset.hold, b);
      return;
    }
    if (kind === 'fly') {
        closeFlyout();
      return;
    }
    if (kind === 'tool') setSelected(b.dataset.id);
  });

  document.addEventListener('ttg-theme', () => { closeFlyout(); if (dark()) collapsed = false; buildToolbar(); });
  buildToolbar();
})();

(() => {
  const LONG_PRESS_MS = 450;
  const MOVE_TOLERANCE = 10;
  const MARGIN = 8 + 8; // keep the 8px shadow on screen too
  const BAR_H = 36;

  const stage = document.getElementById('stage');
  const hint = document.getElementById('hint');
  const segBtns = [...document.querySelectorAll('.seg-btn')];
  const stats = { opens: 0, taps: 0, dismiss: 0 };
  const statEls = {
    opens: document.getElementById('s-opens'),
    taps: document.getElementById('s-taps'),
    dismiss: document.getElementById('s-dismiss'),
  };
  const toast = document.createElement('div');
  toast.className = 'toast';
  document.body.appendChild(toast);

  let option = 'a';
  let menu = null;      // { wrap, el, more, moreBtn }
  let toastTimer = 0;

  const hero = [
    { id: 'info', label: 'Info', icon: 'info.svg' },
    { id: 'edit', label: 'Edit', icon: 'edit.svg' },
    { id: 'delete', label: 'Delete', icon: 'trash.svg' },
    { id: 'more', label: 'More', icon: 'more.svg' },
  ];

  const iconUrl = (name) => (document.body.classList.contains('theme-dark') ? 'icons/dark/' : 'icons/') + name;

  function bump(key) {
    stats[key]++;
    statEls[key].textContent = stats[key];
  }
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 900);
  }

  /* ---------- build menu ---------- */
  function row(icon, text) {
    const r = document.createElement('div');
    r.className = 'row';
    r.dataset.action = text;
    r.innerHTML = `<img src="${iconUrl(icon)}" alt=""><span>${text}</span>`;
    return r;
  }
  function title(text) {
    const t = document.createElement('div');
    t.className = 'group-title';
    t.textContent = text;
    return t;
  }
  function divider(small) {
    const d = document.createElement('div');
    d.className = 'divider' + (small ? ' divider-small' : '');
    return d;
  }

  function buildMenu(x, y) {
    const wrap = document.createElement('div');
    wrap.className = `menu-wrap opt-${option}`;

    const shadow = document.createElement('div');
    shadow.className = 'menu-shadow';

    const el = document.createElement('div');
    el.className = 'menu';

    const heroEl = document.createElement('div');
    heroEl.className = 'hero';
    let moreBtn = null;
    for (const h of hero) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hero-btn';
      b.dataset.action = h.id;
      b.innerHTML =
        `<span class="icon-btn"><img src="${iconUrl(h.icon)}" alt=""></span><span class="label">${h.label}</span>`;
      if (h.id === 'more') moreBtn = b;
      heroEl.appendChild(b);
    }

    const more = document.createElement('div');
    more.className = 'more';
    const inner = document.createElement('div');
    inner.className = 'more-inner';
    const pad = document.createElement('div');
    pad.className = 'more-pad';
    pad.append(
      divider(false),
      title('Apply to all (8)'),
      row('markup.svg', 'Markups'),
      row('duplicate.svg', 'Duplicate'),
      divider(true),
      title('Issues (6)'),
      row('copy.svg', 'Copy'),
    );
    inner.appendChild(pad);
    more.appendChild(inner);

    el.append(heroEl, more);
    wrap.append(shadow, el);
    stage.appendChild(wrap);

    // Position using the *expanded* size so the menu never jumps when it grows.
    el.classList.add('no-anim', 'is-expanded');
    const full = wrap.getBoundingClientRect();
    el.classList.remove('is-expanded');
    const small = wrap.getBoundingClientRect();
    el.classList.remove('no-anim');

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = x - small.width / 2;
    let top = y - 20;
    left = Math.max(MARGIN, Math.min(left, vw - full.width - MARGIN));
    top = Math.max(BAR_H + MARGIN, Math.min(top, vh - full.height - MARGIN));
    wrap.style.left = left + 'px';
    wrap.style.top = top + 'px';

    return { wrap, el, more, moreBtn };
  }

  function openMenu(x, y) {
    closeMenu();
    menu = buildMenu(x, y);
    bump('opens');
    hint.classList.add('is-hidden');
  }
  function closeMenu() {
    if (!menu) return;
    menu.wrap.remove();
    menu = null;
  }
  function expand() {
    if (!menu) return;
    menu.el.classList.add('is-expanded');
    menu.moreBtn.classList.add('is-open');
  }

  window.TTG = { bump, say, isDark: () => document.body.classList.contains('theme-dark') };

  /* ---------- long press on the stage ---------- */
  let lp = null;
  function cancelLP() {
    if (lp) { clearTimeout(lp.timer); lp = null; }
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button > 0) return;
    if (menu) return; // outside taps are handled by the document listener
    cancelLP();
    const { clientX: x, clientY: y } = e;
    lp = {
      id: e.pointerId, x, y,
      timer: setTimeout(() => { lp = null; openMenu(x, y); }, LONG_PRESS_MS),
    };
  });
  window.addEventListener('pointermove', (e) => {
    if (!lp || e.pointerId !== lp.id) return;
    if (Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > MOVE_TOLERANCE) cancelLP();
  });
  window.addEventListener('pointerup', cancelLP);
  window.addEventListener('pointercancel', cancelLP);
  // Desktop convenience: right click opens the menu too
  stage.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    cancelLP();
    if (!menu) openMenu(e.clientX, e.clientY);
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- dismiss on outside press ---------- */
  document.addEventListener('pointerdown', (e) => {
    if (!menu) return;
    if (menu.el.contains(e.target)) return;
    if (e.target.closest('.bar')) return; // bar handles its own clicks
    closeMenu();
    bump('dismiss');
    cancelLP(); // this press only dismisses; it does not start a new long press
    e.stopPropagation();
  }, true);

  /* ---------- menu item press / release ---------- */
  let pressed = null; // { el, id }
  document.addEventListener('pointerdown', (e) => {
    if (!menu) return;
    const t = e.target.closest('.hero-btn, .row');
    if (!t || !menu.el.contains(t)) return;
    pressed = { el: t, id: e.pointerId };
    t.classList.add('is-pressed');
    t.setPointerCapture?.(e.pointerId);
  });

  function endPress(e, commit) {
    if (!pressed || e.pointerId !== pressed.id) return;
    const { el } = pressed;
    pressed = null;
    el.classList.remove('is-pressed');
    if (!commit || !menu) return;
    // Only count if release is still over the same control
    const under = document.elementFromPoint(e.clientX, e.clientY);
    if (!under || !el.contains(under)) return;

    bump('taps');
    const action = el.dataset.action;
    if (action === 'more') {
      expand();
    } else {
      say(`${action[0].toUpperCase()}${action.slice(1)} tapped`);
      closeMenu();
    }
  }
  document.addEventListener('pointerup', (e) => endPress(e, true));
  document.addEventListener('pointercancel', (e) => endPress(e, false));

  /* ---------- option switch + reset ---------- */
  segBtns.forEach((b) => b.addEventListener('click', () => {
    option = b.dataset.option;
    segBtns.forEach((s) => {
      const on = s === b;
      s.classList.toggle('is-active', on);
      s.setAttribute('aria-selected', String(on));
    });
    closeMenu();
  }));
  document.getElementById('scrim').addEventListener('change', (e) => {
    document.body.classList.toggle('no-scrim', !e.target.checked);
  });
  document.getElementById('dark').addEventListener('change', (e) => {
    document.body.classList.toggle('theme-dark', e.target.checked);
    const scrim = document.getElementById('scrim');
    scrim.disabled = e.target.checked; // dark blue never has a scrim
    document.getElementById('scrim-label').classList.toggle('is-disabled', e.target.checked);
    closeMenu();
    document.dispatchEvent(new Event('ttg-theme'));
  });
  document.getElementById('reset').addEventListener('click', () => {
    for (const k of Object.keys(stats)) { stats[k] = 0; statEls[k].textContent = '0'; }
    closeMenu();
    hint.classList.remove('is-hidden');
  });
})();

/* Pan and zoom for the drawing sheet: pinch, wheel / trackpad, drag, and +/- buttons. */
(() => {
  const stage = document.getElementById('stage');
  const img = document.getElementById('sheet');
  const MOVE = 10;                 // matches the long-press tolerance
  let iw = 0, ih = 0;
  let s = 1, x = 0, y = 0;         // scale and translation (px, stage space)
  let minS = 0.1, maxS = 8, coverS = 1;

  const rect = () => stage.getBoundingClientRect();

  function apply() {
    const r = rect();
    const w = iw * s, h = ih * s;
    // keep the sheet covering the stage when it is bigger, centered when it is smaller
    x = w <= r.width ? (r.width - w) / 2 : Math.min(0, Math.max(r.width - w, x));
    y = h <= r.height ? (r.height - h) / 2 : Math.min(0, Math.max(r.height - h, y));
    img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  }

  function fit() {
    const r = rect();
    coverS = Math.max(r.width / iw, r.height / ih);
    minS = Math.min(r.width / iw, r.height / ih) * 0.9;
    maxS = coverS * 8;
    s = coverS;
    x = (r.width - iw * s) / 2;
    y = 0;                           // anchored to the top, as before
    apply();
  }

  function zoomAt(cx, cy, factor) {
    const ns = Math.min(maxS, Math.max(minS, s * factor));
    const k = ns / s;
    x = cx - (cx - x) * k;
    y = cy - (cy - y) * k;
    s = ns;
    apply();
  }

  /* wheel / trackpad pinch */
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = rect();
    const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
    zoomAt(e.clientX - r.left, e.clientY - r.top, f);
  }, { passive: false });

  /* pointers: one finger drags, two fingers pinch */
  const pts = new Map();
  let pinch = null;
  let dragging = null;

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  stage.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      window.TTG?.cancelLongPress?.();
      const [a, b] = [...pts.values()];
      pinch = { d: dist(a, b), m: mid(a, b) };
      dragging = null;
    } else if (pts.size === 1) {
      dragging = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, active: false };
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = rect();
    if (pts.size >= 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = dist(a, b), m = mid(a, b);
      // pan with the midpoint, zoom around it
      x += m.x - pinch.m.x;
      y += m.y - pinch.m.y;
      zoomAt(m.x - r.left, m.y - r.top, d / pinch.d);
      pinch = { d, m };
    } else if (dragging && e.pointerId === dragging.id) {
      if (!dragging.active && Math.hypot(e.clientX - dragging.sx, e.clientY - dragging.sy) > MOVE) dragging.active = true;
      if (dragging.active) {
        x += e.clientX - dragging.lx;
        y += e.clientY - dragging.ly;
        apply();
      }
      dragging.lx = e.clientX;
      dragging.ly = e.clientY;
    }
  });

  const up = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (dragging && e.pointerId === dragging.id) dragging = null;
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  /* Safari pinch gestures */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) =>
    document.addEventListener(t, (e) => e.preventDefault()));

  /* +/- buttons */
  document.getElementById('zoom-ctl').addEventListener('pointerdown', (e) => e.stopPropagation());
  document.getElementById('zoom-ctl').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const r = rect();
    zoomAt(r.width / 2, r.height / 2, b.dataset.z === 'in' ? 1.4 : 1 / 1.4);
  });

  function init() { iw = img.naturalWidth; ih = img.naturalHeight; img.style.width = iw + 'px'; img.style.height = ih + 'px'; fit(); }
  if (img.complete && img.naturalWidth) init(); else img.addEventListener('load', init);
  window.addEventListener('resize', () => { if (iw) fit(); });
})();

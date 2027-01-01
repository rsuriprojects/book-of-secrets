// The whiteboard. Drawings are kept as lines, one board per puzzle, under this game's own name.
const Board = (() => {
  const SAVE = 'book-of-secrets.boards', ONE = 120000, ALL = 400000;      // characters, to leave room for other games
  let boards = {}; try { const b = JSON.parse(localStorage.getItem(SAVE)); if (b && typeof b === 'object' && !Array.isArray(b)) boards = b; } catch (e) {}
  function keep(id, lines) {
    if (lines.length) { const t = JSON.stringify(lines); if (t.length > ONE) return false; boards[id] = { at: Date.now(), lines }; } else delete boards[id];
    let out = JSON.stringify(boards);
    while (out.length > ALL) { const old = Object.keys(boards).filter(k => k !== id).sort((a, b) => boards[a].at - boards[b].at)[0]; if (!old) return false; delete boards[old]; out = JSON.stringify(boards); }
    try { localStorage.setItem(SAVE, out); return true; } catch (e) { return false; }
  }
  const has = id => !!boards[id];

  // A line is [tool, x, y, x, y, ...]. Tools 0 to 2 are pens, 3 is the eraser, and [9] wipes the board.
  function open(canvas, id, onChange) {
    let g = canvas.getContext('2d'); const top = g, base = document.createElement('canvas'), under = base.getContext('2d'), R = Math.min(2, window.devicePixelRatio || 1), css = getComputedStyle(document.documentElement);
    const ink = ['--ink', '--red', '--green'].map(v => css.getPropertyValue(v).trim());
    let lines = boards[id] && Array.isArray(boards[id].lines) ? boards[id].lines.slice() : [], undone = [], tool = 0, scale = 1, ox = 0, oy = 0, W = 0, H = 0;
    let line = null, drawer = null, pinch = null, pen = false, saving, frame = 0, full = false;
    const fingers = new Map(), width = t => t === 3 ? 26 : 3;

    const from = () => { for (let i = lines.length - 1; i >= 0; i--) if (lines[i][0] === 9) return i + 1; return 0; };
    function style(t) { g.globalCompositeOperation = t === 3 ? 'destination-out' : 'source-over'; g.strokeStyle = g.fillStyle = ink[t] || '#000'; g.lineWidth = width(t); g.lineCap = g.lineJoin = 'round'; }
    const place = () => g.setTransform(R * scale, 0, 0, R * scale, R * ox, R * oy);
    function stroke(l) {
      style(l[0]); g.beginPath();
      if (l.length < 4) { g.arc(l[1], l[2], width(l[0]) / 2 + .6, 0, 7); g.fill(); return; }
      g.moveTo(l[1], l[2]);
      for (let i = 3; i < l.length - 2; i += 2) g.quadraticCurveTo(l[i], l[i + 1], (l[i] + l[i + 2]) / 2, (l[i + 1] + l[i + 3]) / 2);
      g.lineTo(l[l.length - 2], l[l.length - 1]); g.stroke();
    }
    // Finished lines live in a picture of their own, so drawing stays quick however full the board is.
    let seen = { scale: 1, ox: 0, oy: 0 }, stale = true;
    function rebuild() { g = under; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, base.width, base.height); place(); for (let i = from(); i < lines.length; i++) stroke(lines[i]); g = top; seen = { scale, ox, oy }; stale = false; }
    function paint() {
      frame = 0; if (stale && !pinch) rebuild();
      const k = scale / seen.scale;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, canvas.width, canvas.height);
      if (!base.width || !base.height) return;
      g.setTransform(k, 0, 0, k, R * (ox - seen.ox * k), R * (oy - seen.oy * k)); g.drawImage(base, 0, 0);
      if (line) { place(); stroke(line); }
    }
    const soon = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const flush = () => { clearTimeout(saving); saving = 0; full = !keep(id, lines.slice(from())); tell(); };
    const tell = () => onChange({ tool, undo: lines.length > 0, redo: undone.length > 0, empty: from() === lines.length, full, moved: scale !== 1 || ox || oy });
    const changed = () => { clearTimeout(saving); saving = setTimeout(flush, 400); tell(); };

    function size() {
      const b = canvas.getBoundingClientRect(); if (!b.width || !b.height) return;
      W = b.width; H = b.height; canvas.width = Math.round(W * R); canvas.height = Math.round(H * R); base.width = canvas.width; base.height = canvas.height; stale = true; paint();
    }
    // Show everything that was drawn, for example after turning the phone.
    function fit() {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = from(); i < lines.length; i++) if (lines[i][0] < 3) for (let j = 1; j < lines[i].length; j += 2) { x0 = Math.min(x0, lines[i][j]); x1 = Math.max(x1, lines[i][j]); y0 = Math.min(y0, lines[i][j + 1]); y1 = Math.max(y1, lines[i][j + 1]); }
      if (x1 < x0 || (x0 >= 0 && y0 >= 0 && x1 <= W && y1 <= H)) { scale = 1; ox = oy = 0; }
      else { scale = Math.max(.25, Math.min(1, (W - 32) / (x1 - x0 || 1), (H - 32) / (y1 - y0 || 1))); ox = W / 2 - scale * (x0 + x1) / 2; oy = H / 2 - scale * (y0 + y1) / 2; }
      stale = true; soon(); tell();
    }

    const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const world = ([x, y]) => [Math.round((x - ox) / scale), Math.round((y - oy) / scale)];
    function two() { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }; }
    function down(e) {
      if (e.button > 0) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      if (e.pointerType === 'pen') pen = true;
      if (e.pointerType === 'touch') {
        fingers.set(e.pointerId, at(e));
        if (fingers.size === 2) { if (line && e.pointerType === 'touch') { line = null; drawer = null; soon(); } pinch = { ...two(), scale, ox, oy }; return; }
        if (fingers.size > 2 || pen || pinch) return;             // once a stylus is used, a resting hand never draws
      }
      if (drawer !== null) return;
      drawer = e.pointerId; line = [tool, ...world(at(e))]; soon();
    }
    function move(e) {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, at(e));
      if (pinch && fingers.size >= 2) {
        const n = two(), s = Math.min(4, Math.max(.25, pinch.scale * n.d / pinch.d)); ox = n.x - (pinch.x - pinch.ox) * s / pinch.scale; oy = n.y - (pinch.y - pinch.oy) * s / pinch.scale; scale = s; soon(); tell(); return;
      }
      if (e.pointerId !== drawer || !line) return; e.preventDefault();
      const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; let grew = false;
      for (const p of all.length ? all : [e]) { const [x, y] = world(at(p)), n = line.length; if (Math.hypot(x - line[n - 2], y - line[n - 1]) * scale >= 2) { line.push(x, y); grew = true; } }
      if (grew) soon();
    }
    function up(e) {
      fingers.delete(e.pointerId); if (fingers.size < 2 && pinch) { if (!fingers.size) { pinch = null; stale = true; soon(); } return; }
      if (e.pointerId !== drawer) return; drawer = null;
      if (line) { lines.push(line); if (stale) line = null; else { g = under; place(); stroke(line); g = top; line = null; } undone = []; soon(); changed(); }
    }
    const stop = e => e.preventDefault(), hide = () => { if (saving) flush(); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('touchstart', stop, { passive: false }); canvas.addEventListener('touchmove', stop, { passive: false });
    addEventListener('pagehide', hide); document.addEventListener('visibilitychange', hide);
    const watch = new ResizeObserver(size); watch.observe(canvas); size(); fit();
    return {
      use(t) { tool = t; tell(); },
      undo() { if (lines.length) { undone.push(lines.pop()); stale = true; soon(); changed(); } },
      redo() { if (undone.length) { lines.push(undone.pop()); stale = true; soon(); changed(); } },
      clear() { if (from() < lines.length) { lines.push([9]); undone = []; scale = 1; ox = oy = 0; stale = true; soon(); changed(); } },
      fit,
      close() { if (line) { lines.push(line); line = null; saving = 1; } if (saving) flush(); watch.disconnect(); cancelAnimationFrame(frame); removeEventListener('pagehide', hide); document.removeEventListener('visibilitychange', hide); }
    };
  }
  return { open, has };
})();

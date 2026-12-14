(() => {
  const canvas = document.getElementById('flow');
  const home = document.getElementById('home');
  const toggle = document.getElementById('motion');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos, exp, abs, PI} = Math;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const pointer = {x: .5, y: .65, strength: 0};
  const target = {...pointer};
  let w, h, compact, columns, rows, heights, depths, sections, mask, palette;
  let paused = reduced.matches, frame, last = 0, time = 0;

  // Keep the viewport and the button's two icon states independent of the hero layout.
  const style = document.createElement('style');
  style.textContent = `
    canvas#flow { position:fixed; inset:0; width:100%; height:100%; pointer-events:none; }
    button#motion[aria-pressed="true"] svg path:only-child { d:path('M8 5L18 12 8 19Z'); }
  `;
  document.head.append(style);

  // Cache the falloff in backing pixels. Both layers and every glint share the same mask.
  function makeMask() {
    mask = document.createElement('canvas');
    mask.width = canvas.width;
    mask.height = canvas.height;
    const m = mask.getContext('2d');
    m.scale(mask.width, mask.height);
    const across = m.createLinearGradient(0, 0, 1, 0);
    const down = m.createLinearGradient(0, 0, 0, 1);
    for (let i = 0; i <= 128; i++) {
      const p = i / 128;
      const edge = Math.min(p, 1 - p);
      const focus = exp(-((p - .65) ** 2) / .022);
      across.addColorStop(p, `rgba(0,0,0,${smooth((edge - .003) / .18)})`);
      down.addColorStop(p, `rgba(0,0,0,${smooth((edge - .003) / .21) * (.42 + .58 * focus)})`);
    }
    m.fillStyle = across;
    m.fillRect(0, 0, 1, 1);
    m.globalCompositeOperation = 'destination-in';
    m.fillStyle = down;
    m.fillRect(0, 0, 1, 1);
    m.globalCompositeOperation = 'destination-out';
    m.translate(.5, .4);
    m.scale(compact ? .61 : .47, .225);
    const quiet = m.createRadialGradient(0, 0, 0, 0, 0, 1);
    quiet.addColorStop(0, '#000');
    quiet.addColorStop(.62, 'rgba(0,0,0,.98)');
    quiet.addColorStop(.82, 'rgba(0,0,0,.64)');
    quiet.addColorStop(1, 'transparent');
    m.fillStyle = quiet;
    m.fillRect(-1, -1, 2, 2);
  }

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    compact = w <= 740;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    columns = Math.max(112, Math.ceil(w / 5));
    rows = compact ? 54 : 94;
    heights = new Float32Array(columns + 1);
    depths = new Float32Array(columns + 1);
    sections = Array.from(heights, () => ({}));
    palette = null;
    makeMask();
  }

  // Mirror the light across the two sheets. Only a few fibres catch the warm reflection.
  function inks(side, light) {
    const wash = (colors) => {
      const gradient = ctx.createLinearGradient(side < 0 ? w : 0, 0, side < 0 ? 0 : w, 0);
      const stops = [0, .21, .38, .5, .64, .76, 1];
      colors.forEach((color, i) => gradient.addColorStop(stops[i], color));
      return gradient;
    };
    return {
      mist: wash(light
        ? ['#9daab2', '#627f96', '#355774', '#8193a1', '#637e91', '#405e78', '#92a1ac']
        : ['#456185', '#799fc4', '#bad9ed', '#6587aa', '#507499', '#87b1d4', '#426184']),
      rim: wash(light
        ? ['#647e95', '#1d405e', '#45627b', '#254560', '#183952', '#48657e', '#7990a3']
        : ['#749cbe', '#cae6fa', '#e3f3ff', '#9fbcd5', '#badcf3', '#93b9db', '#5d7fa4']),
      gold: wash(light
        ? ['#7891a4', '#355774', '#25465f', '#536578', '#79634b', '#314f68', '#8293a2']
        : ['#7092b8', '#bedbf5', '#aacfe9', '#f4e6cd', '#f7c47d', '#b1cadc', '#597ca4'])
    };
  }

  // Each section projects a curved cross-section, rotating as it opens away from the slit.
  function surface(side, colors) {
    const phase = time * .19 + side * 1.7;
    const lift = compact ? .77 : 1;
    for (let j = 0; j <= columns; j++) {
      const s = sections[j];
      const x = j / columns;
      const u = 2 * x - 1;
      const d = abs(u);
      const open = 1 - exp(-7 * u * u);
      const bend = (x - pointer.x) * w / Math.min(w, h);
      const pull = pointer.strength * exp(-24 * bend * bend);
      const arc = side * u * (.42 - .26 * d) - open * (.045 + .034 * u);
      s.center = .65 + side * .005 + lift * (arc + open * (.045 * sin(phase + 3 * u) - .13 * d ** 3))
        + .055 * pull * (pointer.y - .65);
      s.width = .006 + lift * open * (.22 + .062 * cos(phase - 3.6 * u) + .065 * side * u);
      const angle = side * (4.8 * u + .7 * sin(phase + 2 * u)) + .8 * open + .19 * pull;
      s.sin = sin(angle);
      s.cos = cos(angle);
    }

    const dx = w / columns;
    const spacing = compact ? 7 : Math.max(8, w / 205);
    for (let k = 0; k < rows; k++) {
      const a = 2 * k / (rows - 1) - 1;
      const seed = .5 + .5 * sin(k * 73.81 + side * 4);
      const curl = 2.8 * a + .3 * a * a + .15 * sin(phase + a * 4);
      const sy = sin(curl), cy = cos(curl);
      const bright = seed > .88;
      const ink = k % 15 === 7 ? colors.gold : bright ? colors.rim : colors.mist;
      ctx.beginPath();
      for (let j = 0; j <= columns; j++) {
        const s = sections[j];
        const fold = sy * s.cos + cy * s.sin;
        const depth = cy * s.cos - sy * s.sin;
        depths[j] = depth;
        const y = h * (s.center + s.width * (.82 * a + .55 * fold) / (1 - .17 * depth));
        heights[j] = y;
        if (j === 0) ctx.moveTo(0, y);
        else ctx.lineTo(j * dx, y);
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = bright ? .85 : .55;
      ctx.globalAlpha = (compact ? .78 : 1) * (.036 + seed * .063 + (bright ? .065 : 0));
      ctx.stroke();

      // Interpolate on the actual fibre so light never detaches from a moving fold.
      if (k % 3 !== 1) continue;
      const pitch = spacing * (.86 + .38 * seed);
      const offset = seed * 41 + time * side * (.62 + .3 * seed);
      const radius = (compact ? .46 : .57) + seed * .45;
      ctx.beginPath();
      for (let x = (offset - Math.floor(offset)) * pitch; x < w; x += pitch) {
        const q = x / dx;
        const j = Math.floor(q);
        const y = heights[j] + (heights[j + 1] - heights[j]) * (q - j);
        const depth = depths[j] + (depths[j + 1] - depths[j]) * (q - j);
        const gleam = .5 + .5 * cos(x / w * 15 - side * time * .55 + a * 5);
        const r = radius * (.86 + .46 * depth) * (.8 + .48 * gleam ** 3);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, 2 * PI);
      }
      ctx.fillStyle = ink;
      ctx.globalAlpha = .34 + seed * .49;
      ctx.fill();
      if (seed > .67) {
        ctx.globalAlpha = .048;
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
    }
  }

  function paint() {
    ctx.clearRect(0, 0, w, h);
    const light = document.documentElement.dataset.theme === 'light';
    if (!palette || palette.light !== light) {
      palette = {light, back: inks(-1, light), front: inks(1, light)};
    }
    surface(-1, palette.back);
    surface(1, palette.front);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }

  function active() {
    return !home.hidden && !document.hidden;
  }

  function animate(now) {
    if (paused || !active()) return;
    const elapsed = now - last;
    if (elapsed >= (compact ? 40 : 32)) {
      const dt = Math.min(.075, elapsed / 1000);
      last = now;
      time += dt;
      for (const key of ['x', 'y', 'strength']) {
        pointer[key] += (target[key] - pointer[key]) * (1 - exp(-5 * dt));
      }
      paint();
    }
    frame = requestAnimationFrame(animate);
  }

  function sync() {
    cancelAnimationFrame(frame);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? '播放动画' : '暂停动画');
    if (home.hidden) return;
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) resize();
    if (!w || !h) return;
    paint();
    last = performance.now();
    if (!paused) frame = requestAnimationFrame(animate);
  }

  window.addEventListener('pointermove', e => {
    if (paused || !active() || e.pointerType === 'touch') return;
    target.x = clamp(e.clientX / w);
    target.y = clamp(e.clientY / h);
    target.strength = 1;
  }, {passive: true});
  document.documentElement.addEventListener('pointerleave', () => { target.strength = 0; });
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  reduced.addEventListener('change', e => { paused = e.matches; sync(); });
  new MutationObserver(sync).observe(home, {attributes: true, attributeFilter: ['hidden']});
  new ResizeObserver(sync).observe(canvas);
  window.addEventListener('palette', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
})();

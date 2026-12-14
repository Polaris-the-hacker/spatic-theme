(() => {
  const canvas = document.getElementById('flow');
  const home = document.getElementById('home');
  const toggle = document.getElementById('motion');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos, exp, PI} = Math;
  const pointer = {x: .5, y: .65, strength: 0};
  const target = {...pointer};
  let w, h, compact, ink;
  let paused = reduced.matches, frame, last = 0, time = 0;

  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    compact = w <= 740;
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ink = null;
  }

  function pigment(light) {
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    const tones = light
      ? ['#607d90','#315573','#607b88','#957450','#1f4466','#49677b']
      : ['#5076a3','#9ec8ec','#7294bc','#f3dbb6','#b6dfff','#52779f'];
    [0,.18,.41,.62,.79,1].forEach((x,i) => gradient.addColorStop(x, tones[i]));
    return {light, gradient};
  }

  // Project a single pleated sheet. The tight folds catch light as the surface turns.
  function paint() {
    const light = document.documentElement.dataset.theme === 'light';
    if (!ink || ink.light !== light) ink = pigment(light);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ink.gradient;
    const count = compact ? 84 : 148;
    const amplitude = Math.min(h * .185, w * .23);
    const drift = time * .23;
    const bend = .2 * pointer.strength * (pointer.x - .5);
    const lift = .16 * pointer.strength * (pointer.y - .65);
    const baseline = h * .655;
    for (let i = 0; i <= count; i++) {
      const u = i / count;
      const a = u * PI;
      const twist = a * 1.65 + .45 * sin(drift) + bend;
      const sheen = (.5 + .5 * cos(2 * twist - drift * .7)) ** 5;
      const edge = sin(a) ** .65;
      const y = baseline + amplitude * (.22 * cos(twist) + .06 * sin(drift + a) + lift);
      const x = w * (.53 + .09 * cos(a) + .055 * sin(drift * .7) + bend);
      const slope = amplitude * (.42 * sin(twist) - .27);
      const reach = .16 * w;
      ctx.beginPath();
      ctx.moveTo(-.03*w, baseline + amplitude * (1.9*u - 1.25 + .22*sin(drift+a)));
      // Shared tangent keeps the two cubic segments continuous through the fold.
      ctx.bezierCurveTo(.21*w, baseline + amplitude * (1.36*sin(twist-.85) + .18),
        x-reach, y-slope, x, y);
      ctx.bezierCurveTo(x+reach, y+slope,
        w*.84, baseline - amplitude * (1.4*cos(twist-.3) + .46),
        w*1.03, baseline + amplitude * (.75 - 1.75*u + .28*cos(drift+a)));
      ctx.lineWidth = .65 + .26 * sheen;
      ctx.globalAlpha = edge * (.105 + .25 * sheen) * (light ? .84 : 1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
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
    target.x = e.clientX / w;
    target.y = e.clientY / h;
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

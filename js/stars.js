/* 滑鼠星星粒子：樣式與星希羽頁相同（同色光暈、半透明淡出、支援手機觸控），顏色是森爾四色，取自 css/jelly.css 的 --suner-*。沒有星星時停止繪製。 */
(() => {
  const canvas = document.getElementById('cursor-canvas');
  if (!canvas || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d'), css = getComputedStyle(document.documentElement);
  const MIN = 6, MAX = 14, PAD = 12, LIMIT = 300, stars = [];
  let dpr = 1, sprites = [], frame = 0, last = 0;

  // 每種顏色與大小先畫成一張圖，移動時只需貼圖，不必每幀重算光暈。
  function sprite(color, size) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), half = size + PAD;
    c.width = c.height = half * 2 * dpr;
    g.scale(dpr, dpr); g.translate(half, half); g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? size * .5 : size, a = i * Math.PI / 5 - Math.PI / 2;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath(); g.fillStyle = g.shadowColor = color; g.shadowBlur = 10; g.fill();
    return { image: c, half };
  }
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    sprites = ['yellow', 'cream', 'blue', 'mint'].map(n => {
      const color = css.getPropertyValue('--suner-' + n).trim();
      return Array.from({ length: MAX - MIN + 1 }, (_, i) => sprite(color, MIN + i));
    });
  }
  function draw(now) {
    const step = Math.min((now - last) / (1000 / 60), 3); last = now;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i]; s.life += step;
      if (s.life >= s.end) { stars.splice(i, 1); continue; }
      s.vy += .05 * step; s.x += s.vx * step; s.y += s.vy * step; s.turn += s.spin * step;
      const cos = Math.cos(s.turn), sin = Math.sin(s.turn), { image, half } = sprites[s.color][s.size];
      ctx.globalAlpha = .8 * (1 - s.life / s.end);
      ctx.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, s.x * dpr, s.y * dpr);
      ctx.drawImage(image, -half, -half, half * 2, half * 2);
    }
    frame = stars.length ? requestAnimationFrame(draw) : 0;
  }
  const spread = n => (Math.random() - .5) * n;
  const drift = wave => wave(Math.random() * Math.PI * 2) * Math.random() * 1.5;
  function add(x, y) {
    for (let i = 0; i < 2 && stars.length < LIMIT; i++) stars.push({
      x: x + spread(10), y: y + spread(10), vx: drift(Math.cos), vy: drift(Math.sin) - .5,
      size: Math.random() * (MAX - MIN + 1) | 0, color: Math.random() * 4 | 0, life: 0, end: Math.random() * 40 + 40,
      turn: Math.random() * 6.28, spin: spread(.1)
    });
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); }
  }
  addEventListener('mousemove', e => add(e.clientX, e.clientY), { passive: true });
  addEventListener('touchmove', e => { if (e.touches.length) add(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  addEventListener('resize', resize); resize();
})();

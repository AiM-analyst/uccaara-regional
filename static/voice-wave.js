(() => {
  const figure = document.querySelector('.voice-visual');
  if (!figure) return;
  const canvas = figure.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  const states = [...figure.querySelectorAll('.voice-states li')];
  const motionRoot = document.documentElement;
  const rotation = 14000;
  const phaseLevels = [.7, 1, .87, .58];
  const colours = ['55, 93, 219', '63, 77, 213', '89, 67, 212', '120, 68, 211'];
  let seed = 1173;
  let width = 0;
  let height = 0;
  let visible = !('IntersectionObserver' in window);
  let frame = 0;
  let previous = 0;
  let elapsed = rotation / 4;
  let lastPaint = -50;
  let current = 0;

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const points = Array.from({length: 1800}, () => {
    const x = random() * 2 - 1;
    const envelope = Math.pow(1 - Math.abs(x), .76);
    const radius = (random() + random()) * .5;
    return {
      x,
      envelope,
      radius,
      angle: random() * Math.PI * 2,
      size: .35 + random() * .75,
      opacity: .11 + random() * .42,
      colour: colours[Math.min(colours.length - 1, Math.floor((x + 1) * colours.length / 2))],
    };
  });

  function draw(time) {
    if (!width || !height) return;
    const fraction = (time % rotation) / rotation;
    const phase = Math.floor(fraction * states.length);
    const blend = fraction * states.length - phase;
    const level = phaseLevels[phase] + (phaseLevels[(phase + 1) % states.length] - phaseLevels[phase]) * blend;
    const clock = fraction * Math.PI * 2;
    const centerX = width * .5;
    const centerY = height * .5;
    const amplitude = Math.min(height * .38, width * .32);
    const stride = width < 420 ? 2 : 1;
    context.clearRect(0, 0, width, height);
    for (let index = 0; index < points.length; index += stride) {
      const point = points[index];
      const angle = point.angle + clock + point.x * 4;
      const ridge = .72 + .28 * Math.sin(point.x * 13 - clock * 2);
      const drift = Math.sin(point.x * 11 - clock * 2) * point.envelope;
      const x = centerX + point.x * width * .485 + Math.cos(angle) * point.envelope * width * .025;
      const y = centerY + drift * amplitude * .24 +
        Math.sin(angle) * point.envelope * point.radius * amplitude * level * ridge;
      const depth = .75 + Math.cos(angle) * .23;
      context.fillStyle = `rgba(${point.colour}, ${point.opacity * depth})`;
      context.beginPath();
      context.arc(x, y, point.size * depth, 0, Math.PI * 2);
      context.fill();
    }
    if (phase !== current) {
      states[current].removeAttribute('data-active');
      states[phase].setAttribute('data-active', '');
      current = phase;
    }
    canvas.dataset.ready = 'true';
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.max(1, Math.round(height * density));
    context.setTransform(density, 0, 0, density, 0, 0);
    draw(elapsed);
  }

  function tick(time) {
    if (previous) elapsed += Math.min(time - previous, 80);
    previous = time;
    if (time - lastPaint >= 32) {
      draw(elapsed);
      lastPaint = time;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const animate = visible && !document.hidden && motionRoot.dataset.motion === 'on';
    if (animate && !frame) {
      previous = 0;
      frame = requestAnimationFrame(tick);
    } else if (!animate && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(figure);
  }
  new MutationObserver(sync).observe(motionRoot, {attributes: true, attributeFilter: ['data-motion']});
  document.addEventListener('visibilitychange', sync);
  resize();
  sync();
})();

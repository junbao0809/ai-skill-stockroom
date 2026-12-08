(() => {
  const canvas = document.getElementById('particles');
  if (!canvas) return;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = motionPreference.matches;
  const points = [];
  const shapes = [];
  const palettes = [
    { glow: 'rgba(103, 232, 249, .9)', halo: 'rgba(103, 232, 249, .08)', dot: 'rgba(151, 244, 255, .9)', line: '91, 208, 238' },
    { glow: 'rgba(139, 135, 255, .82)', halo: 'rgba(139, 135, 255, .07)', dot: 'rgba(190, 183, 255, .9)', line: '139, 135, 255' },
  ];
  let width = 0;
  let height = 0;
  let frame = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(68, Math.max(22, Math.round(width * height / 16500)));
    points.length = 0;
    for (let i = 0; i < count; i++) points.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - .5) * .24,
      vy: (Math.random() - .5) * .24,
      r: Math.random() * 1.5 + .8,
      palette: palettes[Math.random() < .72 ? 0 : 1],
    });

    const shapeCount = Math.min(10, Math.max(5, Math.round(width * height / 230000)));
    shapes.length = 0;
    for (let i = 0; i < shapeCount; i++) shapes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - .5) * .12,
      vy: (Math.random() - .5) * .12,
      radius: 24 + Math.random() * 34,
      sides: [3, 4, 6][Math.floor(Math.random() * 3)],
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - .5) * .0018,
      palette: palettes[Math.random() < .5 ? 0 : 1],
    });
  }

  function drawLinks() {
    const linkDistance = 142;
    const triangleDistance = 112;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      let first = null;
      let second = null;
      let firstDistance = triangleDistance;
      let secondDistance = triangleDistance;

      for (let j = i + 1; j < points.length; j++) {
        const q = points[j];
        const distance = Math.hypot(p.x - q.x, p.y - q.y);
        if (distance < linkDistance) {
          const alpha = (1 - distance / linkDistance) * .3;
          ctx.strokeStyle = `rgba(${p.palette.line}, ${alpha})`;
          ctx.lineWidth = .8;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
        if (distance < firstDistance) {
          second = first;
          secondDistance = firstDistance;
          first = j;
          firstDistance = distance;
        } else if (distance < secondDistance) {
          second = j;
          secondDistance = distance;
        }
      }

      if (first == null || second == null || i > first || i > second) continue;
      const a = points[first];
      const b = points[second];
      if (Math.hypot(a.x - b.x, a.y - b.y) > triangleDistance * 1.35) continue;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(95, 122, 230, .035)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(121, 174, 255, .11)';
      ctx.lineWidth = .65;
      ctx.stroke();
    }
  }

  function drawShapes() {
    for (const shape of shapes) {
      shape.x += shape.vx;
      shape.y += shape.vy;
      shape.rotation += shape.spin;
      if (shape.x < -shape.radius || shape.x > width + shape.radius) shape.vx *= -1;
      if (shape.y < -shape.radius || shape.y > height + shape.radius) shape.vy *= -1;

      ctx.save();
      ctx.translate(shape.x, shape.y);
      ctx.rotate(shape.rotation);
      ctx.beginPath();
      for (let i = 0; i < shape.sides; i++) {
        const angle = (Math.PI * 2 * i) / shape.sides - Math.PI / 2;
        const x = Math.cos(angle) * shape.radius;
        const y = Math.sin(angle) * shape.radius;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${shape.palette.line}, .3)`;
      ctx.lineWidth = .9;
      ctx.shadowColor = shape.palette.glow;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(0, 0, shape.radius * .58, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${shape.palette.line}, .14)`;
      ctx.lineWidth = .65;
      ctx.stroke();
      for (let i = 0; i < shape.sides; i += 2) {
        const angle = (Math.PI * 2 * i) / shape.sides - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * shape.radius, Math.sin(angle) * shape.radius);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPoints() {
    for (const p of points) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 4.6, 0, Math.PI * 2);
      ctx.fillStyle = p.palette.halo;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.palette.dot;
      ctx.shadowColor = p.palette.glow;
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawLinks();
    drawShapes();
    drawPoints();
    if (!reduceMotion) frame = requestAnimationFrame(draw);
  }

  resize();
  draw();
  window.addEventListener('resize', () => {
    resize();
    if (reduceMotion) draw();
  }, { passive: true });
  motionPreference.addEventListener('change', (event) => {
    reduceMotion = event.matches;
    cancelAnimationFrame(frame);
    draw();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(frame);
    else draw();
  });
})();

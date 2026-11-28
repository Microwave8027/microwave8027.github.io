(function () {
  'use strict';

  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let animationId = null;
  let resizeTimer = null;

  const pointer = {
    x: -9999,
    y: -9999,
    active: false
  };

  function createParticles() {
    const targetCount = Math.min(62, Math.max(28, Math.floor((width * height) / 26000)));
    const next = [];
    for (let i = 0; i < targetCount; i += 1) {
      next.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.24,
        vy: (Math.random() - 0.5) * 0.24,
        radius: Math.random() * 1.6 + 0.6,
        alpha: Math.random() * 0.35 + 0.12
      });
    }
    particles = next;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    createParticles();
    if (prefersReducedMotion) {
      renderFrame(false);
    }
  }

  function renderFrame(shouldStep) {
    ctx.clearRect(0, 0, width, height);

    if (pointer.active) {
      const glow = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 240);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }

    const linkDist = 135;
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];

      if (shouldStep) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -10) p.x = width + 10;
        else if (p.x > width + 10) p.x = -10;

        if (p.y < -10) p.y = height + 10;
        else if (p.y > height + 10) p.y = -10;
      }

      // Fade particle intensity from subtle top glow toward deep black below
      const verticalFactor = 0.55 + 0.45 * (1 - p.y / Math.max(height, 1));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (p.alpha * verticalFactor).toFixed(3) + ')';
      ctx.fill();

      for (let j = i + 1; j < particles.length; j += 1) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const dist = Math.hypot(dx, dy);
        if (dist < linkDist) {
          const lineAlpha = (1 - dist / linkDist) * 0.075 * verticalFactor;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = 'rgba(255, 255, 255, ' + lineAlpha.toFixed(3) + ')';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }
  }

  function tick() {
    renderFrame(true);
    animationId = window.requestAnimationFrame(tick);
  }

  function start() {
    if (prefersReducedMotion || animationId !== null) return;
    animationId = window.requestAnimationFrame(tick);
  }

  function stop() {
    if (animationId !== null) {
      window.cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 120);
  });

  window.addEventListener('mousemove', function (e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }, { passive: true });

  window.addEventListener('mouseleave', function () {
    pointer.active = false;
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  });

  resize();
  if (prefersReducedMotion) {
    renderFrame(false);
  } else {
    start();
  }
})();

type Star = {
  x: number;
  y: number;
  baseYOffset: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  scattered: boolean;
  life: number;
  maxLife: number;
};

function initAboutStars() {
  const wrap = document.getElementById("about-silk");
  const canvas = document.getElementById("silk-canvas") as HTMLCanvasElement | null;
  if (!wrap || !canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  let width = 1;
  let height = 1;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId: number | null = null;
  let inView = false;
  let lastTime = performance.now();
  let clock = 0;
  let stars: Star[] = [];

  // Gaussian-like spread so stars cluster gently through the middle and thin out naturally with no hard cutoff.
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

  // Undulating center spine so stars never travel in one flat rigid line.
  const bandCenterY = (x: number, t: number) => {
    const u = x / Math.max(1, width);
    return (
      height * 0.5 +
      Math.sin(u * Math.PI * 2.1 + t * 0.14) * height * 0.1 +
      Math.cos(u * Math.PI * 4.3 - t * 0.09) * height * 0.045
    );
  };

  const spawnStar = (randomX: boolean, forceScattered?: boolean): Star => {
    const scattered = forceScattered ?? Math.random() < 0.32;
    // Scattered stars always spawn anywhere across the sky so they never pile up at the left edge.
    const x = randomX || scattered ? Math.random() * width : -10 - Math.random() * 140;
    const spread = scattered ? height * 0.48 : height * 0.32;
    const baseYOffset = gauss() * spread;
    const cy = bandCenterY(x, clock);
    const maxLife = scattered ? 5.2 + Math.random() * 5.4 : 16 + Math.random() * 12;

    return {
      x,
      y: cy + baseYOffset,
      baseYOffset,
      // Very small faraway stars travel steadily to the right at varied depth speeds.
      vx: scattered ? 10 + Math.random() * 20 : 28 + Math.random() * 34,
      vy: scattered ? (baseYOffset >= 0 ? 1 : -1) * (2.5 + Math.random() * 6.5) : (Math.random() - 0.5) * 2.4,
      size: scattered ? 0.6 + Math.random() * 1.0 : 0.7 + Math.random() * 1.25,
      alpha: scattered ? 0.36 + Math.random() * 0.46 : 0.42 + Math.random() * 0.56,
      twinkleSpeed: 0.9 + Math.random() * 1.9,
      phase: Math.random() * Math.PI * 2,
      scattered,
      life: randomX ? Math.random() * maxLife : 0,
      maxLife,
    };
  };

  const populate = () => {
    const count = Math.max(260, Math.min(540, Math.round((width * height) / 680)));
    stars = Array.from({ length: count }, () => spawnStar(true));
  };

  const resize = () => {
    const rect = wrap.getBoundingClientRect();
    width = Math.max(1, rect.width || window.innerWidth);
    height = Math.max(1, rect.height || 260);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const stepAndDraw = (dt: number) => {
    clock += dt;
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];

      if (!reduced.matches) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life += dt;

        // Core stream stars gently drift along the curving band instead of locking to one rigid line.
        if (!s.scattered) {
          const targetY = bandCenterY(s.x, clock) + s.baseYOffset;
          s.y += (targetY - s.y) * Math.min(1, dt * 0.65);
        }

        if (s.x > width + 24 || s.life >= s.maxLife) {
          stars[i] = spawnStar(false, s.scattered);
          continue;
        }
      }

      // Vertical soft feather so top and bottom edges never cut off abruptly.
      const distNorm = Math.abs(s.y - height * 0.5) / (height * 0.5);
      const edgeFade = Math.max(0, 1 - Math.pow(Math.min(1, distNorm), 2.1));
      if (edgeFade <= 0.01) continue;

      // Scattered stars fade away slowly over their lifetime.
      const lifeRatio = s.life / s.maxLife;
      const lifeFade = s.scattered
        ? lifeRatio < 0.14
          ? lifeRatio / 0.14
          : Math.pow(Math.max(0, 1 - (lifeRatio - 0.14) / 0.86), 1.45)
        : lifeRatio < 0.1
          ? lifeRatio / 0.1
          : lifeRatio > 0.86
            ? Math.max(0, (1 - lifeRatio) / 0.14)
            : 1;

      const twinkle = reduced.matches ? 1 : 0.72 + 0.28 * Math.sin(clock * s.twinkleSpeed + s.phase);
      const a = s.alpha * edgeFade * lifeFade * twinkle;
      if (a <= 0.015) continue;

      ctx.fillStyle = `rgba(234, 220, 200, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    stepAndDraw(dt);
    if (inView && !reduced.matches) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  };

  const start = () => {
    resize();
    if (stars.length === 0) populate();
    stepAndDraw(0);
    if (!reduced.matches && rafId === null && inView) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };

  const syncScrollVisibility = () => {
    const y = window.scrollY;
    // Keep the initial landing hero completely clear; fade stars in as soon as the user scrolls.
    if (y > 40) wrap.classList.add("is-shown");
    else if (y < 20) wrap.classList.remove("is-shown");
  };

  resize();
  populate();
  stepAndDraw(0);
  syncScrollVisibility();

  window.addEventListener("scroll", syncScrollVisibility, { passive: true });

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        inView = entry.isIntersecting;
        if (inView) {
          start();
        } else if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    },
    { threshold: 0 },
  );
  io.observe(wrap);

  window.addEventListener(
    "resize",
    () => {
      resize();
      populate();
      if (!inView || reduced.matches) stepAndDraw(0);
    },
    { passive: true },
  );
}

initAboutStars();

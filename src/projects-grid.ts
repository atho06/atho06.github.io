function initProjectsGrid() {
  const stage = document.getElementById("projects");
  const canvas = document.getElementById("projects-grid-canvas") as HTMLCanvasElement | null;
  if (!stage || !canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const COLS = 30;
  const ROWS = 18;
  const SPACING_X = 2.6;
  const SPACING_Z = 2.4;
  const FOV_SCALE = 0.72;
  const CAMERA_Z = -2.2;
  const PLANE_OFFSET_Y = 5.4;
  const SPEED = 1.65;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId: number | null = null;
  let inView = false;
  let startTime = performance.now();

  const resize = () => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    width = Math.max(1, rect.width || window.innerWidth);
    height = Math.max(1, rect.height || window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const waveHeight = (worldX: number, worldZ: number, t: number) => {
    return (
      Math.sin(worldX * 0.24 + t * 0.55) * Math.cos(worldZ * 0.22 - t * 0.35) * 1.45 +
      Math.sin((worldX + worldZ * 0.6) * 0.14 + t * 0.4) * 0.85
    );
  };

  const drawPlane = (sign: 1 | -1, t: number) => {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const fov = Math.min(width, height) * FOV_SCALE;
    const zMax = ROWS * SPACING_Z;
    const scrollZ = (t * SPEED) % SPACING_Z;

    // Project all grid points once for both wireframe edges and intersection dots.
    const projX: number[][] = [];
    const projY: number[][] = [];
    const projA: number[][] = [];
    const projS: number[][] = [];

    for (let r = 0; r <= ROWS; r++) {
      const pxRow: number[] = [];
      const pyRow: number[] = [];
      const paRow: number[] = [];
      const psRow: number[] = [];
      const relZ = r * SPACING_Z - scrollZ;
      const z = relZ - CAMERA_Z;
      const worldZ = r * SPACING_Z - scrollZ + t * SPEED;
      const depthT = Math.max(0, Math.min(1, relZ / zMax));
      // Smoothly dissolve lines and dots into the #0A0F14 horizon void.
      const fog = Math.pow(1 - depthT, 1.65);
      // Also ease out the very nearest row so lines never pop abruptly at the camera edge.
      const nearFade = Math.min(1, Math.max(0, (relZ + 0.6) / 2.2));
      const alpha = fog * nearFade;

      const scale = z > 0.35 ? fov / z : 0;

      for (let c = 0; c <= COLS; c++) {
        const worldX = (c - COLS * 0.5) * SPACING_X;
        const h = waveHeight(worldX, worldZ, t) * (0.45 + depthT * 0.9);
        const worldY = sign * (PLANE_OFFSET_Y + h * 0.65);

        const sx = cx + worldX * scale;
        const sy = cy + worldY * scale;

        pxRow.push(sx);
        pyRow.push(sy);
        paRow.push(alpha);
        psRow.push(scale);
      }

      projX.push(pxRow);
      projY.push(pyRow);
      projA.push(paRow);
      projS.push(psRow);
    }

    // Horizontal lines (grouped by row for constant alpha per row).
    ctx.lineWidth = 1;
    for (let r = 0; r <= ROWS; r++) {
      const a = projA[r][0];
      if (a < 0.025) continue;
      ctx.strokeStyle = `rgba(234, 220, 200, ${(a * 0.34).toFixed(3)})`;
      ctx.beginPath();
      for (let c = 0; c <= COLS; c++) {
        const x = projX[r][c];
        const y = projY[r][c];
        if (c === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Longitudinal receding lines.
    for (let r = 0; r < ROWS; r++) {
      const a = (projA[r][0] + projA[r + 1][0]) * 0.5;
      if (a < 0.025) continue;
      ctx.strokeStyle = `rgba(234, 220, 200, ${(a * 0.34).toFixed(3)})`;
      ctx.beginPath();
      for (let c = 0; c <= COLS; c++) {
        ctx.moveTo(projX[r][c], projY[r][c]);
        ctx.lineTo(projX[r + 1][c], projY[r + 1][c]);
      }
      ctx.stroke();
    }

    // Bright vertex dots at every grid intersection.
    for (let r = 0; r <= ROWS; r++) {
      const a = projA[r][0];
      if (a < 0.03) continue;
      const dotR = Math.max(0.7, Math.min(2.6, projS[r][0] * 0.038));
      ctx.fillStyle = `rgba(234, 220, 200, ${(Math.min(1, a * 0.85)).toFixed(3)})`;
      ctx.beginPath();
      for (let c = 0; c <= COLS; c++) {
        const x = projX[r][c];
        const y = projY[r][c];
        if (x < -10 || x > width + 10 || y < -10 || y > height + 10) continue;
        ctx.moveTo(x + dotR, y);
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  };

  const render = (now: number) => {
    const t = reduced.matches ? 0 : (now - startTime) * 0.001;
    ctx.clearRect(0, 0, width, height);

    // Top ceiling grid and mirrored bottom floor grid with dark horizon band between.
    drawPlane(-1, t);
    drawPlane(1, t);
  };

  const loop = (now: number) => {
    const parent = canvas.parentElement;
    if (parent && (Math.abs(parent.clientWidth - width) > 2 || Math.abs(parent.clientHeight - height) > 2)) {
      resize();
    }
    render(now);
    if (inView && !reduced.matches) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  };

  const start = () => {
    if (reduced.matches) {
      resize();
      render(performance.now());
      return;
    }
    if (rafId === null && inView) {
      rafId = requestAnimationFrame(loop);
    }
  };

  resize();
  render(performance.now());

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        inView = entry.isIntersecting;
        if (inView) {
          resize();
          start();
        } else if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
    },
    { threshold: 0 },
  );
  io.observe(stage);

  window.addEventListener(
    "resize",
    () => {
      resize();
      if (!inView || reduced.matches) render(performance.now());
    },
    { passive: true },
  );
}

initProjectsGrid();

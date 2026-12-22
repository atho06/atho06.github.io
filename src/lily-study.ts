type Cell = {
  col: number;
  row: number;
  lum: number;
  phase: number;
};

type TrackBox = {
  col: number;
  row: number;
  w: number;
  h: number;
  label: string;
  conf: number;
  life: number;
  maxLife: number;
  phase: number;
};

type StudyPatch = {
  col: number;
  row: number;
  span: number;
  mode: "mosaic" | "invert";
  life: number;
  maxLife: number;
};

const LABELS = [
  "petal",
  "stamen",
  "anther",
  "filament",
  "tip",
  "stem",
  "pollen",
];

function initLilyStudy() {
  const section = document.getElementById("about");
  const canvas = document.getElementById("lily-canvas") as HTMLCanvasElement | null;
  if (!section || !canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const img = new Image();
  img.src = "./assets/images/lily-source.jpg";

  const COLS = 74;
  let rows = 50;
  let cells: Cell[] = [];
  let lumGrid: Float32Array = new Float32Array(0);
  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let cellW = 1;
  let cellH = 1;
  let gridOffsetX = 0;
  let gridOffsetY = 0;
  let rafId: number | null = null;
  let inView = false;
  let loaded = false;
  let lastTime = performance.now();
  let clock = 0;

  const tracks: TrackBox[] = [];
  let patch: StudyPatch | null = null;
  let patchCooldown = 1.6;
  let labelCounter = 12;

  const pickDenseRegion = (minW: number, maxW: number, minH: number, maxH: number) => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const w = minW + Math.floor(Math.random() * (maxW - minW + 1));
      const h = minH + Math.floor(Math.random() * (maxH - minH + 1));
      const col = 2 + Math.floor(Math.random() * Math.max(1, COLS - w - 4));
      const row = 2 + Math.floor(Math.random() * Math.max(1, rows - h - 4));
      let sum = 0;
      for (let ry = 0; ry < h; ry++) {
        for (let cx = 0; cx < w; cx++) {
          sum += lumGrid[(row + ry) * COLS + (col + cx)] || 0;
        }
      }
      if (sum / (w * h) > 0.28) {
        return { col, row, w, h };
      }
    }
    return { col: Math.floor(COLS * 0.4), row: Math.floor(rows * 0.4), w: minW, h: minH };
  };

  const spawnTrack = (initial = false): TrackBox => {
    const r = pickDenseRegion(5, 11, 4, 8);
    const base = LABELS[Math.floor(Math.random() * LABELS.length)];
    labelCounter = (labelCounter + 7) % 89 + 10;
    const maxLife = 2.8 + Math.random() * 2.8;
    return {
      ...r,
      label: `${base}_${labelCounter}`,
      conf: 0.86 + Math.random() * 0.13,
      life: initial ? Math.random() * maxLife : 0,
      maxLife,
      phase: Math.random() * Math.PI * 2,
    };
  };

  const sampleImage = () => {
    if (!loaded || !img.naturalWidth) return;
    const aspect = img.naturalHeight / img.naturalWidth;
    rows = Math.max(36, Math.round(COLS * aspect));

    const off = document.createElement("canvas");
    off.width = COLS;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    if (!octx) return;

    octx.fillStyle = "#000";
    octx.fillRect(0, 0, COLS, rows);
    octx.drawImage(img, 0, 0, COLS, rows);
    const data = octx.getImageData(0, 0, COLS, rows).data;

    cells = [];
    lumGrid = new Float32Array(COLS * rows);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = (r * COLS + c) * 4;
        const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;
        // Clean noise threshold so background stays pure transparent over #0A0F14.
        const norm = lum > 0.09 ? Math.min(1, (lum - 0.07) / 0.88) : 0;
        lumGrid[r * COLS + c] = norm;
        if (norm > 0.06) {
          cells.push({
            col: c,
            row: r,
            lum: norm,
            phase: c * 0.17 + r * 0.13 + Math.random() * 0.8,
          });
        }
      }
    }

    tracks.length = 0;
    for (let i = 0; i < 7; i++) {
      tracks.push(spawnTrack(true));
    }
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padX = width * 0.06;
    const padY = height * 0.08;
    const availW = Math.max(10, width - padX * 2);
    const availH = Math.max(10, height - padY * 2);
    const scale = Math.min(availW / COLS, availH / rows);
    cellW = scale;
    cellH = scale;
    gridOffsetX = (width - COLS * cellW) * 0.5;
    gridOffsetY = (height - rows * cellH) * 0.5;
  };

  const update = (dt: number) => {
    clock += dt;

    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      tr.life += dt;
      if (Math.random() < 0.02) {
        tr.conf = Math.max(0.84, Math.min(0.99, tr.conf + (Math.random() - 0.5) * 0.03));
      }
      if (tr.life >= tr.maxLife) {
        tracks[i] = spawnTrack(false);
      }
    }

    if (patch) {
      patch.life += dt;
      if (patch.life >= patch.maxLife) {
        patch = null;
        patchCooldown = 1.8 + Math.random() * 1.9;
      }
    } else {
      patchCooldown -= dt;
      if (patchCooldown <= 0 && cells.length > 0) {
        const span = 5 + Math.floor(Math.random() * 3);
        const r = pickDenseRegion(span, span, span, span);
        patch = {
          col: r.col,
          row: r.row,
          span,
          mode: Math.random() < 0.55 ? "mosaic" : "invert",
          life: 0,
          maxLife: 1.05 + Math.random() * 0.55,
        };
      }
    }
  };

  const render = () => {
    ctx.clearRect(0, 0, width, height);
    if (cells.length === 0) return;

    const gap = Math.max(0.75, cellW * 0.2);
    const sqW = Math.max(1, cellW - gap);
    const sqH = Math.max(1, cellH - gap);

    // Gentle living sway so the flower feels alive while keeping every petal firmly attached.
    const swayBase = reduced.matches ? 0 : Math.sin(clock * 0.65) * cellW * 0.35;

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];

      // Skip normal cells underneath an active localized zoom/invert patch.
      if (
        patch &&
        cell.col >= patch.col &&
        cell.col < patch.col + patch.span &&
        cell.row >= patch.row &&
        cell.row < patch.row + patch.span
      ) {
        continue;
      }

      const heightRatio = 1 - cell.row / rows;
      const swayX = swayBase * (0.25 + heightRatio * 0.75);
      const shimmer = reduced.matches ? 0 : Math.sin(clock * 1.55 + cell.phase) * 0.06;
      const alpha = Math.max(0.08, Math.min(1, Math.pow(cell.lum, 0.85) + shimmer));

      const x = gridOffsetX + cell.col * cellW + swayX;
      const y = gridOffsetY + cell.row * cellH;
      ctx.fillStyle = `rgba(234, 220, 200, ${alpha.toFixed(3)})`;
      ctx.fillRect(x, y, sqW, sqH);
    }

    // Active localized pixel-study zoom / cutout box.
    if (patch && !reduced.matches) {
      const px = gridOffsetX + patch.col * cellW + swayBase * (1 - patch.row / rows) * 0.8;
      const py = gridOffsetY + patch.row * cellH;
      const pw = patch.span * cellW;
      const ph = patch.span * cellH;

      const fade =
        patch.life < 0.14
          ? patch.life / 0.14
          : patch.life > patch.maxLife - 0.18
            ? Math.max(0, (patch.maxLife - patch.life) / 0.18)
            : 1;

      if (patch.mode === "mosaic") {
        // Coarser crisp pixel tiles magnifying the sampled region inside the square.
        const step = 1;
        for (let ry = 0; ry < patch.span; ry += step) {
          for (let cx = 0; cx < patch.span; cx += step) {
            const lum = lumGrid[(patch.row + ry) * COLS + (patch.col + cx)] || 0;
            const a = Math.max(0.06, Math.min(1, lum * 1.05)) * fade;
            ctx.fillStyle = `rgba(234, 220, 200, ${a.toFixed(3)})`;
            ctx.fillRect(px + cx * cellW, py + ry * cellH, Math.max(1, cellW - 0.4), Math.max(1, cellH - 0.4));
          }
        }
      } else {
        // Soft inverse frame echoing the dark cutout boxes in the study video.
        ctx.fillStyle = `rgba(10, 15, 20, ${(0.88 * fade).toFixed(3)})`;
        ctx.fillRect(px, py, pw, ph);
        for (let ry = 0; ry < patch.span; ry++) {
          for (let cx = 0; cx < patch.span; cx++) {
            const lum = lumGrid[(patch.row + ry) * COLS + (patch.col + cx)] || 0;
            if (lum > 0.55) {
              ctx.fillStyle = `rgba(234, 220, 200, ${(0.9 * fade).toFixed(3)})`;
              ctx.fillRect(px + cx * cellW, py + ry * cellH, sqW, sqH);
            }
          }
        }
      }

      ctx.strokeStyle = `rgba(234, 220, 200, ${(0.62 * fade).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(px - 0.5, py - 0.5, pw + 1, ph + 1);
    }

    // Subtle hairline tracking boxes with tiny monospace labels.
    ctx.lineWidth = 1;
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.textBaseline = "bottom";

    for (let i = 0; i < tracks.length; i++) {
      const tr = tracks[i];
      const lifeRatio = tr.life / tr.maxLife;
      const fade = reduced.matches
        ? 0.72
        : lifeRatio < 0.16
          ? lifeRatio / 0.16
          : lifeRatio > 0.84
            ? Math.max(0, (1 - lifeRatio) / 0.16)
            : 1;
      if (fade < 0.04) continue;

      const bx = gridOffsetX + tr.col * cellW + swayBase * (1 - tr.row / rows) * 0.7;
      const by = gridOffsetY + tr.row * cellH;
      const bw = tr.w * cellW;
      const bh = tr.h * cellH;

      ctx.strokeStyle = `rgba(234, 220, 200, ${(0.34 * fade).toFixed(3)})`;
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = `rgba(234, 220, 200, ${(0.78 * fade).toFixed(3)})`;
      ctx.fillText(`${tr.label} ${tr.conf.toFixed(2)}`, bx, by - 3);
    }
  };

  const loop = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    update(dt);
    render();
    if (inView && !reduced.matches) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  };

  const start = () => {
    if (!loaded) return;
    if (reduced.matches) {
      resize();
      render();
      return;
    }
    if (rafId === null && inView) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };

  img.addEventListener("load", () => {
    loaded = true;
    sampleImage();
    resize();
    render();
    if (inView) start();
  });

  if (img.complete && img.naturalWidth > 0) {
    loaded = true;
    sampleImage();
    resize();
    render();
  }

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
  io.observe(section);

  window.addEventListener(
    "resize",
    () => {
      resize();
      if (!inView || reduced.matches) render();
    },
    { passive: true },
  );
}

initLilyStudy();

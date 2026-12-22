type Particle = {
  hx: number;
  hy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  returnLerp: number;
  hold: number;
  size: number;
  jitter: number;
  active: boolean;
};

type Layer = {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  sharp: HTMLCanvasElement;
  particles: Particle[];
  step: number;
};

const INK_COLOR = "#EADCC8";
const PAD = 160;
const FILL_MAX = 8200;
const STROKE_MAX = 4200;

function renderSharpLayer(
  el: HTMLElement,
  heroRect: DOMRect,
  mode: "fill" | "stroke",
  boxW: number,
  boxH: number,
  offsetX: number,
  offsetY: number,
  dpr: number,
): HTMLCanvasElement {
  const st = getComputedStyle(el);
  const spans = Array.from(el.querySelectorAll<HTMLElement>(".hero-char"));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(boxW * dpr));
  canvas.height = Math.max(1, Math.round(boxH * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = INK_COLOR;
  ctx.strokeStyle = INK_COLOR;

  const strokeW = parseFloat(st.webkitTextStrokeWidth) || 2;
  ctx.lineWidth = strokeW;
  ctx.lineJoin = "miter";

  const drawGlyph = (text: string, x: number, y: number) => {
    if (mode === "fill") ctx.fillText(text, x, y);
    else ctx.strokeText(text, x, y);
  };

  if (spans.length > 0) {
    for (const span of spans) {
      const ch = span.textContent || "";
      if (!ch) continue;
      const r = span.getBoundingClientRect();
      const metrics = ctx.measureText(ch);
      const ascent = metrics.fontBoundingBoxAscent || metrics.actualBoundingBoxAscent || r.height * 0.8;
      const descent = metrics.fontBoundingBoxDescent || metrics.actualBoundingBoxDescent || r.height * 0.2;
      const gx = r.left - heroRect.left - offsetX;
      const gy = r.top - heroRect.top - offsetY + (r.height - (ascent + descent)) / 2 + ascent;
      drawGlyph(ch, gx, gy);
    }
  } else {
    const text = (el.textContent || "").trim();
    const r = el.getBoundingClientRect();
    const metrics = ctx.measureText(text);
    const ascent = metrics.fontBoundingBoxAscent || metrics.actualBoundingBoxAscent || r.height * 0.8;
    const descent = metrics.fontBoundingBoxDescent || metrics.actualBoundingBoxDescent || r.height * 0.2;
    const gx = r.left - heroRect.left - offsetX;
    const gy = r.top - heroRect.top - offsetY + (r.height - (ascent + descent)) / 2 + ascent;
    drawGlyph(text, gx, gy);
  }

  return canvas;
}

function sampleFromSharp(
  sharp: HTMLCanvasElement,
  el: HTMLElement,
  mode: "fill" | "stroke",
  boxW: number,
  boxH: number,
): { particles: Particle[]; step: number } {
  // Sample at 1x CSS pixels for fine, uniform micro-dots across any display DPR.
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = Math.max(1, Math.ceil(boxW));
  sampleCanvas.height = Math.max(1, Math.ceil(boxH));
  const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!sctx) return { particles: [], step: 2 };

  sctx.drawImage(sharp, 0, 0, sampleCanvas.width, sampleCanvas.height);
  const img = sctx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height);
  const data = img.data;

  const rect = el.getBoundingClientRect();
  const estRatio = mode === "fill" ? 0.36 : 0.1;
  const estPixels = Math.max(1, rect.width * rect.height * estRatio);
  const maxDots = mode === "fill" ? FILL_MAX : STROKE_MAX;
  const step = Math.max(2, Math.round(Math.sqrt(estPixels / maxDots)));

  const particles: Particle[] = [];
  for (let y = 0; y < sampleCanvas.height; y += step) {
    const row = y * sampleCanvas.width * 4;
    for (let x = 0; x < sampleCanvas.width; x += step) {
      if (data[row + x * 4 + 3] > 20) {
        particles.push({
          hx: x + step * 0.5,
          hy: y + step * 0.5,
          x: x + step * 0.5,
          y: y + step * 0.5,
          vx: 0,
          vy: 0,
          // Fast, clean lerp back into the crisp vector letter once the scatter burst peaks.
          returnLerp: 0.24 + Math.random() * 0.08,
          hold: 0,
          size: mode === "fill" ? 1.0 + Math.random() * 0.75 : 0.95 + Math.random() * 0.65,
          jitter: (Math.random() - 0.5) * 1.15,
          active: false,
        });
      }
    }
  }

  return { particles, step };
}

function initNameParticles() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const heroFocal = document.querySelector<HTMLElement>(".hero-focal");
  const fillEl = document.getElementById("hero-name-fill");
  const strokeEl = document.getElementById("hero-name-stroke");
  if (!heroFocal || !fillEl || !strokeEl) return;

  const makeCanvas = (className: string, zIndex: string) => {
    const c = document.createElement("canvas");
    c.className = `hero-particles ${className}`;
    c.style.zIndex = zIndex;
    c.setAttribute("aria-hidden", "true");
    heroFocal.appendChild(c);
    return c;
  };

  const fillCanvas = makeCanvas("hero-particles-fill", "1");
  const strokeCanvas = makeCanvas("hero-particles-stroke", "3");
  const fillCtx = fillCanvas.getContext("2d");
  const strokeCtx = strokeCanvas.getContext("2d");
  if (!fillCtx || !strokeCtx) return;

  const layers: Layer[] = [
    { el: fillEl, canvas: fillCanvas, ctx: fillCtx, sharp: document.createElement("canvas"), particles: [], step: 2 },
    { el: strokeEl, canvas: strokeCanvas, ctx: strokeCtx, sharp: document.createElement("canvas"), particles: [], step: 2 },
  ];

  let offsetX = 0;
  let offsetY = 0;
  let boxW = 0;
  let boxH = 0;
  let nameLeft = 0;
  let nameTop = 0;
  let nameRight = 0;
  let nameBottom = 0;
  let pushRadius = 56;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId: number | null = null;
  let canvasShowing = false;
  let pointerX = -9999;
  let pointerY = -9999;
  let prevPX = -9999;
  let prevPY = -9999;
  let pointerVelX = 0;
  let pointerVelY = 0;
  let pointerOverName = false;
  let lastClientX = -9999;
  let lastClientY = -9999;
  let hasClientPos = false;
  let ready = false;
  let resizeTimer: number | null = null;

  const setCanvasShowing = (show: boolean) => {
    if (canvasShowing === show) return;
    canvasShowing = show;
    const domOpacity = show ? "0" : "";
    fillEl.style.opacity = domOpacity;
    strokeEl.style.opacity = domOpacity;
    fillCanvas.classList.toggle("is-active", show);
    strokeCanvas.classList.toggle("is-active", show);
  };

  const build = () => {
    const heroRect = heroFocal.getBoundingClientRect();
    const fillRect = fillEl.getBoundingClientRect();
    if (fillRect.width < 10 || fillRect.height < 10) return;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    offsetX = Math.floor(fillRect.left - heroRect.left - PAD);
    offsetY = Math.floor(fillRect.top - heroRect.top - PAD);
    boxW = Math.ceil(fillRect.width + PAD * 2);
    boxH = Math.ceil(fillRect.height + PAD * 2);

    nameLeft = fillRect.left - heroRect.left;
    nameTop = fillRect.top - heroRect.top;
    nameRight = nameLeft + fillRect.width;
    nameBottom = nameTop + fillRect.height;

    const fontSize = parseFloat(getComputedStyle(fillEl).fontSize) || 120;
    // Tight scatter radius so letters break only where the cursor actually touches them.
    pushRadius = Math.max(38, Math.min(68, fontSize * 0.4));

    for (const layer of layers) {
      const mode = layer.el === fillEl ? "fill" : "stroke";
      layer.canvas.style.left = `${offsetX}px`;
      layer.canvas.style.top = `${offsetY}px`;
      layer.canvas.style.width = `${boxW}px`;
      layer.canvas.style.height = `${boxH}px`;
      layer.canvas.width = Math.max(1, Math.round(boxW * dpr));
      layer.canvas.height = Math.max(1, Math.round(boxH * dpr));
      layer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layer.sharp = renderSharpLayer(layer.el, heroRect, mode, boxW, boxH, offsetX, offsetY, dpr);
      const sampled = sampleFromSharp(layer.sharp, layer.el, mode, boxW, boxH);
      layer.particles = sampled.particles;
      layer.step = sampled.step;
    }

    setCanvasShowing(false);
  };

  const touchesAnyInk = (localX: number, localY: number) => {
    const r2 = pushRadius * pushRadius;
    for (const layer of layers) {
      const list = layer.particles;
      for (let i = 0; i < list.length; i++) {
        const dx = list[i].hx - localX;
        const dy = list[i].hy - localY;
        if (dx * dx + dy * dy <= r2) return true;
      }
    }
    return false;
  };

  const tick = () => {
    let anyActive = false;
    const localPX = pointerX - offsetX;
    const localPY = pointerY - offsetY;
    const r2 = pushRadius * pushRadius;

    for (const layer of layers) {
      const ctx = layer.ctx;
      const list = layer.particles;
      const isStroke = layer.el === strokeEl;
      const holeFar = layer.step + (isStroke ? 2.4 : 2.0);
      const halfFar = holeFar * 0.5;
      const holeNear = layer.step + (isStroke ? 1.4 : 1.0);
      const halfNear = holeNear * 0.5;
      const farDots: Particle[] = [];
      const nearDots: { p: Particle; t: number }[] = [];

      // 1) Update physics: free outward scatter burst, then fast clean reform back into the letter.
      for (let i = 0; i < list.length; i++) {
        const p = list[i];

        if (pointerOverName) {
          const dx = p.x - localPX;
          const dy = p.y - localPY;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2 && d2 > 0.001) {
            const dist = Math.sqrt(d2);
            const force = 1 - dist / pushRadius;
            const nx = dx / dist;
            const ny = dy / dist;
            const kick = 10.5 * force;
            p.vx += nx * kick - ny * p.jitter * 2.4 * force + pointerVelX * 0.44 * force;
            p.vy += ny * kick + nx * p.jitter * 2.4 * force + pointerVelY * 0.44 * force;
            p.hold = 6 + Math.floor(Math.random() * 3);
            p.active = true;
          }
        }

        if (p.active) {
          if (p.hold > 0) {
            // Phase 1: free outward scatter burst.
            p.hold--;
            p.vx *= 0.86;
            p.vy *= 0.86;
            p.x += p.vx;
            p.y += p.vy;
          } else {
            // Phase 2: damp remaining velocity and pull straight back home fast with zero bounce.
            p.vx *= 0.64;
            p.vy *= 0.64;
            p.x += p.vx + (p.hx - p.x) * p.returnLerp;
            p.y += p.vy + (p.hy - p.y) * p.returnLerp;
          }

          const disp = Math.hypot(p.x - p.hx, p.y - p.hy);
          if (p.hold > 0 || disp > 1.5 || Math.abs(p.vx) > 0.25 || Math.abs(p.vy) > 0.25) {
            anyActive = true;
            if (disp >= 12) {
              farDots.push(p);
            } else {
              // t goes 0 (home) -> 1 (12px out): smoothly fades hole and dot back into crisp text.
              nearDots.push({ p, t: Math.min(1, disp / 12) });
            }
          } else {
            // Seamlessly lock dot back into the crisp vector letter.
            p.x = p.hx;
            p.y = p.hy;
            p.vx = 0;
            p.vy = 0;
            p.active = false;
          }
        }
      }

      // 2) Draw the razor-sharp vector text base (untouched letters stay 100% crisp).
      ctx.clearRect(0, 0, boxW, boxH);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(layer.sharp, 0, 0, boxW, boxH);

      // 3) Punch full clean holes where dots have scattered far away (no ghost outline).
      if (farDots.length > 0) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 1;
        ctx.beginPath();
        for (let i = 0; i < farDots.length; i++) {
          const p = farDots[i];
          ctx.rect(p.hx - halfFar, p.hy - halfFar, holeFar, holeFar);
        }
        ctx.fill();
      }

      // 4) Softly heal holes for dots returning close home so no black static checkerboard appears.
      if (nearDots.length > 0) {
        ctx.globalCompositeOperation = "destination-out";
        for (let i = 0; i < nearDots.length; i++) {
          const { p, t } = nearDots[i];
          if (t < 0.08) continue;
          ctx.globalAlpha = t * t;
          ctx.fillRect(p.hx - halfNear, p.hy - halfNear, holeNear, holeNear);
        }
      }

      // 5) Draw scattered micro-dots on top as clean, fine #EADCC8 specks.
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = INK_COLOR;

      if (farDots.length > 0) {
        ctx.globalAlpha = 1;
        for (let i = 0; i < farDots.length; i++) {
          const p = farDots[i];
          const s = p.size;
          ctx.fillRect(p.x - s * 0.5, p.y - s * 0.5, s, s);
        }
      }

      if (nearDots.length > 0) {
        for (let i = 0; i < nearDots.length; i++) {
          const { p, t } = nearDots[i];
          ctx.globalAlpha = Math.min(1, t * 1.15);
          const s = p.size;
          ctx.fillRect(p.x - s * 0.5, p.y - s * 0.5, s, s);
        }
      }

      ctx.globalAlpha = 1;
    }

    pointerVelX *= 0.62;
    pointerVelY *= 0.62;

    if (anyActive) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      setCanvasShowing(false);
    }
  };

  const evaluatePointer = (clientX: number, clientY: number) => {
    if (!ready || layers[0].particles.length === 0) return;
    const heroRect = heroFocal.getBoundingClientRect();
    if (heroRect.bottom < 0 || heroRect.top > window.innerHeight) {
      pointerOverName = false;
      prevPX = -9999;
      prevPY = -9999;
      pointerVelX = 0;
      pointerVelY = 0;
      return;
    }

    const hx = clientX - heroRect.left;
    const hy = clientY - heroRect.top;

    if (prevPX > -9000) {
      pointerVelX = Math.max(-26, Math.min(26, hx - prevPX));
      pointerVelY = Math.max(-26, Math.min(26, hy - prevPY));
    }
    prevPX = hx;
    prevPY = hy;
    pointerX = hx;
    pointerY = hy;

    const inBox =
      hx >= nameLeft - 12 &&
      hx <= nameRight + 12 &&
      hy >= nameTop - 12 &&
      hy <= nameBottom + 12;

    const hittingInk = inBox && touchesAnyInk(hx - offsetX, hy - offsetY);
    pointerOverName = hittingInk;

    if (hittingInk) {
      setCanvasShowing(true);
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    }
  };

  const onMove = (event: MouseEvent) => {
    lastClientX = event.clientX;
    lastClientY = event.clientY;
    hasClientPos = true;
    evaluatePointer(lastClientX, lastClientY);
  };

  const onScroll = () => {
    if (!hasClientPos) return;
    evaluatePointer(lastClientX, lastClientY);
  };

  const onLeave = () => {
    pointerOverName = false;
    hasClientPos = false;
    prevPX = -9999;
    prevPY = -9999;
    pointerVelX = 0;
    pointerVelY = 0;
  };

  const onResize = () => {
    if (!ready) return;
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      build();
    }, 150);
  };

  const startWhenReady = () => {
    if (ready) return;
    ready = true;
    const run = () => requestAnimationFrame(() => build());
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(run);
    } else {
      run();
    }
  };

  window.addEventListener("hero-name-ready", startWhenReady, { once: true });
  window.setTimeout(startWhenReady, 2600);

  window.addEventListener("mousemove", onMove, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("mouseleave", onLeave);
}

initNameParticles();

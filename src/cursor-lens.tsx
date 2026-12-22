import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";

import { GlassLayer, type GlassOptics } from "./components/liquid-glass/glass-layer";

const CLICKABLE_SELECTOR =
  "a, button, [role='radio'], [role='button'], [role='tab'], input, select, textarea, summary, [onclick]";

const LENS_OPTICS: GlassOptics = {
  bendMode: "bezel",
  // Full dome: bevel reaches all the way to the center like a convex magnifying lens.
  bendDepth: 1,
  // Curved refraction toward the rim so page edges warp cleanly around the circle.
  refraction: 1.55,
  // Real magnification inside the lens fill.
  zoom: 1.65,
  // Subtle RGB glass dispersion along the bent rim.
  dispersion: 0.75,
  // Lit upper-left and lower-right glass edge highlights.
  rimShine: 0.9,
  // Keep magnified center crisp; only a faint optical softness at the outer curve.
  clearBlur: 0,
  clearBlurEdge: 0.15,
  saturation: 1.25,
  tintColor: "#78ceff",
  borderColor: "#c8ecff",
  borderAlpha: 0.38,
  borderWidth: 1,
  // No outer drop shadow.
  shadow: 0,
  cursorLight: true,
};

function CursorLens() {
  const scopeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = scopeRef.current;
    if (!scope) return;

    const footerEl = document.getElementById("frosted-footer");
    const ctaPanelEl = document.querySelector<HTMLElement>(".cta-panel");

    let targetX = -200;
    let targetY = -200;
    let currentX = -200;
    let currentY = -200;
    let hasPointer = false;
    let pointerInside = false;
    let isScrolling = false;
    let lastScrollY = window.scrollY;
    let mountTime = performance.now();
    let suppressScrollUntil = 0;
    let rafId: number | null = null;
    let moveIdleTimer: number | null = null;
    let scrollIdleTimer: number | null = null;
    let parkTimer: number | null = null;

    const applyPos = (x: number, y: number) => {
      scope.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    };

    // Keep dom-snapshot from painting the sticky solid #0A0F14 CTA panel on top of the frosted footer.
    const syncFooterMask = (x: number, y: number) => {
      if (!footerEl || !ctaPanelEl) return;
      const fr = footerEl.getBoundingClientRect();
      const overFooter = y >= fr.top && y <= fr.bottom && x >= fr.left && x <= fr.right;
      if (overFooter) {
        if (!ctaPanelEl.hasAttribute("data-glass-skip")) {
          ctaPanelEl.setAttribute("data-glass-skip", "");
        }
      } else if (ctaPanelEl.hasAttribute("data-glass-skip")) {
        ctaPanelEl.removeAttribute("data-glass-skip");
      }
    };

    const syncClickable = (x: number, y: number, fallbackTarget?: EventTarget | null) => {
      const hit = document.elementFromPoint(x, y) ?? (fallbackTarget instanceof Element ? fallbackTarget : null);
      const isClickable = !!hit && !!hit.closest(CLICKABLE_SELECTOR);
      scope.classList.toggle("is-clickable", isClickable);
      if (!isClickable) scope.classList.remove("is-pressing");
    };

    const parkOffscreen = () => {
      hasPointer = false;
      currentX = -200;
      currentY = -200;
      targetX = -200;
      targetY = -200;
      applyPos(-200, -200);
      ctaPanelEl?.removeAttribute("data-glass-skip");
    };

    const hideAndPark = () => {
      scope.classList.remove(
        "is-visible",
        "is-moving",
        "is-scrolling",
        "scroll-up",
        "scroll-down",
        "is-clickable",
        "is-pressing",
      );
      document.documentElement.classList.remove("nv-active");
      if (parkTimer !== null) window.clearTimeout(parkTimer);
      // Park after fade-out so GlassLayer's IntersectionObserver sleeps at 0% GPU when hidden.
      parkTimer = window.setTimeout(parkOffscreen, 240);
    };

    const step = () => {
      currentX += (targetX - currentX) * 0.48;
      currentY += (targetY - currentY) * 0.48;
      applyPos(currentX, currentY);
      syncFooterMask(currentX, currentY);

      if (Math.abs(targetX - currentX) > 0.2 || Math.abs(targetY - currentY) > 0.2) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = null;
      }
    };

    const onMove = (event: MouseEvent) => {
      const entering = !pointerInside;
      pointerInside = true;
      targetX = event.clientX;
      targetY = event.clientY;

      if (parkTimer !== null) {
        window.clearTimeout(parkTimer);
        parkTimer = null;
      }

      if (!hasPointer || entering) {
        currentX = targetX;
        currentY = targetY;
        applyPos(currentX, currentY);
        hasPointer = true;
      }

      syncFooterMask(targetX, targetY);
      syncClickable(targetX, targetY, event.target);

      scope.classList.add("is-visible", "is-moving");
      document.documentElement.classList.add("nv-active");

      if (rafId === null) {
        rafId = requestAnimationFrame(step);
      }

      if (moveIdleTimer !== null) window.clearTimeout(moveIdleTimer);
      moveIdleTimer = window.setTimeout(() => {
        scope.classList.remove("is-moving");
      }, 360);
    };

    const onScroll = () => {
      const nextY = window.scrollY;
      const deltaY = nextY - lastScrollY;
      lastScrollY = nextY;

      if (pointerInside) {
        syncFooterMask(targetX, targetY);
        syncClickable(targetX, targetY);
      }

      // Ignore scroll caused by pressing a button or in-page link.
      if (performance.now() < suppressScrollUntil) return;
      // Ignore synthetic scroll-to-top resets right on page load or sub-pixel noise.
      if (performance.now() - mountTime < 150 && nextY === 0) return;
      if (Math.abs(deltaY) < 1) return;

      if (parkTimer !== null) {
        window.clearTimeout(parkTimer);
        parkTimer = null;
      }

      // If user scrolls without a mouse (keyboard, trackpad, scrollbar), anchor at right center.
      if (!pointerInside) {
        const fx = Math.max(40, window.innerWidth - 40);
        const fy = window.innerHeight * 0.5;
        currentX = fx;
        currentY = fy;
        targetX = fx;
        targetY = fy;
        applyPos(fx, fy);
        syncFooterMask(fx, fy);
      }

      isScrolling = true;
      scope.classList.add("is-visible", "is-scrolling");
      scope.classList.toggle("scroll-down", deltaY > 0);
      scope.classList.toggle("scroll-up", deltaY < 0);

      if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        isScrolling = false;
        scope.classList.remove("is-scrolling", "scroll-up", "scroll-down");
        if (!pointerInside && !scope.classList.contains("is-moving")) {
          hideAndPark();
        }
      }, 420);
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !target.closest(CLICKABLE_SELECTOR)) return;
      scope.classList.add("is-clickable", "is-pressing");
    };

    const onPointerUp = () => {
      scope.classList.remove("is-pressing");
    };

    const onControlClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || !target.closest(CLICKABLE_SELECTOR)) return;

      suppressScrollUntil = performance.now() + 1200;
      if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
      isScrolling = false;
      scope.classList.remove("is-scrolling", "scroll-up", "scroll-down");
    };

    const clearSuppression = () => {
      suppressScrollUntil = 0;
    };

    const onManualScrollKey = (event: KeyboardEvent) => {
      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        event.key === "PageUp" ||
        event.key === "PageDown" ||
        event.key === "Home" ||
        event.key === "End" ||
        event.key === " "
      ) {
        clearSuppression();
      }
    };

    const onLeave = () => {
      pointerInside = false;
      if (moveIdleTimer !== null) window.clearTimeout(moveIdleTimer);
      scope.classList.remove("is-moving", "is-clickable", "is-pressing");
      document.documentElement.classList.remove("nv-active");
      if (!isScrolling) {
        hideAndPark();
      }
    };

    const onResize = () => {
      if (isScrolling && !pointerInside) {
        const fx = Math.max(40, window.innerWidth - 40);
        const fy = window.innerHeight * 0.5;
        currentX = fx;
        currentY = fy;
        targetX = fx;
        targetY = fy;
        applyPos(fx, fy);
        syncFooterMask(fx, fy);
      }
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", clearSuppression, { passive: true });
    window.addEventListener("wheel", clearSuppression, { passive: true });
    window.addEventListener("touchmove", clearSuppression, { passive: true });
    window.addEventListener("keydown", onManualScrollKey, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    window.addEventListener("click", onControlClick, { capture: true, passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("blur", onPointerUp);
    document.addEventListener("mouseleave", onLeave);

    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", clearSuppression);
      window.removeEventListener("wheel", clearSuppression);
      window.removeEventListener("touchmove", clearSuppression);
      window.removeEventListener("keydown", onManualScrollKey);
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("click", onControlClick, { capture: true });
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", onPointerUp);
      document.removeEventListener("mouseleave", onLeave);
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (moveIdleTimer !== null) window.clearTimeout(moveIdleTimer);
      if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
      if (parkTimer !== null) window.clearTimeout(parkTimer);
      ctaPanelEl?.removeAttribute("data-glass-skip");
      document.documentElement.classList.remove("nv-active");
    };
  }, []);

  return (
    <div ref={scopeRef} id="nv-scope" className="nv-scope" aria-hidden="true">
      <div className="nv-track" data-glass-skip="" aria-hidden="true" />
      <div className="nv-knob" data-glass-host="">
        <GlassLayer
          material="clear"
          live={true}
          tint={0.07}
          blur={0}
          swell={false}
          pull={false}
          optics={LENS_OPTICS}
        />
        <span className="nv-static-fill" aria-hidden="true" />
      </div>
    </div>
  );
}

const mount = document.getElementById("cursor-lens-root");
if (mount) {
  createRoot(mount).render(<CursorLens />);
}

function initProjectsStage() {
  const stage = document.getElementById("projects");
  const portal = document.getElementById("projects-portal");
  if (!stage || !portal) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const applySizes = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    portal.style.setProperty("--portal-start-w", `${Math.max(290, Math.min(520, vw * 0.38)).toFixed(0)}px`);
    portal.style.setProperty("--portal-start-h", `${Math.max(220, Math.min(320, vh * 0.34)).toFixed(0)}px`);
  };

  if (reduced.matches) {
    stage.classList.add("is-reduced");
    return;
  }

  applySizes();

  let ticking = false;
  const check = () => {
    ticking = false;
    const rect = stage.getBoundingClientRect();
    const vh = window.innerHeight;
    // Open once Projects is centered; keep it fully pinned and open across the entire 220svh stage,
    // then smoothly zoom back down into the compact box only as you actually leave the section.
    const inActiveZone = rect.top <= vh * 0.16 && rect.bottom >= vh * 0.84;
    stage.classList.toggle("is-open", inActiveZone);
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(check);
    }
  };

  const onResize = () => {
    applySizes();
    check();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  check();
}

initProjectsStage();

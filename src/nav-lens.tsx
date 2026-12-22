import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";

import { GlassLens } from "./components/liquid-glass/glass-lens";

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
  { id: "contact", label: "Contact Me" },
] as const;

type SectionId = (typeof NAV_ITEMS)[number]["id"];

function GlassNav() {
  const [active, setActive] = useState<SectionId>("home");
  const lockUntilRef = useRef(0);
  const trackRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLSpanElement>(null);
  const slideTimerRef = useRef<number | null>(null);
  const itemRefs = useRef<Partial<Record<SectionId, HTMLAnchorElement | null>>>({});

  const triggerGlassSlide = () => {
    const track = trackRef.current;
    if (!track) return;
    track.classList.add("is-sliding");
    if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
    slideTimerRef.current = window.setTimeout(() => {
      track.classList.remove("is-sliding");
      slideTimerRef.current = null;
    }, 760);
  };

  const moveSlider = (id: SectionId, instant = false) => {
    const track = trackRef.current;
    const slider = sliderRef.current;
    const item = itemRefs.current[id];
    if (!track || !slider || !item) return;

    const tr = track.getBoundingClientRect();
    const ir = item.getBoundingClientRect();
    const x = ir.left - tr.left;
    const w = ir.width;

    if (instant) {
      slider.style.transition = "none";
      slider.style.transform = `translate3d(${x}px, 0, 0)`;
      slider.style.width = `${w}px`;
      void slider.offsetWidth;
      slider.style.transition = "";
    } else {
      slider.style.transform = `translate3d(${x}px, 0, 0)`;
      slider.style.width = `${w}px`;
    }
  };

  useLayoutEffect(() => {
    moveSlider(active, true);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => moveSlider(active, true));
    }
    // Initial positioning only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isMountedRef = useRef(false);
  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      moveSlider(active, true);
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) triggerGlassSlide();
    moveSlider(active, reduced);
  }, [active]);

  useEffect(() => {
    return () => {
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onResize = () => moveSlider(active, true);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, [active]);

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (!sections.length) return;

    let ticking = false;
    const syncFromScroll = () => {
      ticking = false;
      if (performance.now() < lockUntilRef.current) return;

      const marker = window.scrollY + window.innerHeight * 0.35;
      let current: SectionId = sections[0].id as SectionId;

      for (const section of sections) {
        const top = section.getBoundingClientRect().top + window.scrollY;
        if (top <= marker) current = section.id as SectionId;
      }

      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) {
        current = sections[sections.length - 1].id as SectionId;
      }

      setActive((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(syncFromScroll);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", syncFromScroll);
    syncFromScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", syncFromScroll);
    };
  }, []);

  const handleSelect = (id: SectionId, event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const target = document.getElementById(id);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    lockUntilRef.current = performance.now() + (reduced ? 0 : 1250);
    if (id !== active && !reduced) triggerGlassSlide();
    setActive(id);
    moveSlider(id, reduced);

    if (target) {
      target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      window.history.replaceState(null, "", `#${id}`);
    }
  };

  return (
    <div
      ref={trackRef}
      role="radiogroup"
      aria-label="Primary navigation"
      data-glass-host=""
      className="glass-nav-track"
    >
      <GlassLens value={active} orientation="horizontal" />
      <span ref={sliderRef} className="glass-nav-slider" aria-hidden="true" />
      {NAV_ITEMS.map((item) => {
        const selected = item.id === active;
        return (
          <a
            key={item.id}
            ref={(el) => {
              itemRefs.current[item.id] = el;
            }}
            role="radio"
            aria-checked={selected}
            aria-current={selected ? "page" : undefined}
            href={`#${item.id}`}
            className={`glass-nav-item${selected ? " is-active" : ""}`}
            onClick={(event) => handleSelect(item.id, event)}
          >
            {selected && <span aria-hidden="true" data-glass-highlight="" className="glass-nav-highlight" />}
            <span className="glass-nav-label">{item.label}</span>
          </a>
        );
      })}
    </div>
  );
}

const mount = document.getElementById("nav-wrap");
if (mount) {
  createRoot(mount).render(<GlassNav />);
}

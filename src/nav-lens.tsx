import { useEffect, useRef, useState } from "react";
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

    lockUntilRef.current = performance.now() + (reduced ? 0 : 750);
    setActive(id);

    if (target) {
      target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      window.history.replaceState(null, "", `#${id}`);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Primary navigation"
      data-glass-host=""
      className="glass-nav-track"
    >
      <GlassLens value={active} orientation="horizontal" />
      {NAV_ITEMS.map((item) => {
        const selected = item.id === active;
        return (
          <a
            key={item.id}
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

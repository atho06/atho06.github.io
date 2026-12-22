export {};

const WIPE_FLAG = "page-wipe-in";
const WIPE_MS = 460;

declare global {
  interface Window {
    navigateWithWipe?: (href: string, isExternal?: boolean) => void;
  }
}

function getWipeElements() {
  let overlay = document.getElementById("page-wipe");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "page-wipe";
    overlay.className = "page-wipe";
    overlay.setAttribute("aria-hidden", "true");
    overlay.setAttribute("data-glass-skip", "");

    const curtain = document.createElement("div");
    curtain.className = "page-wipe-curtain";
    const line = document.createElement("div");
    line.className = "page-wipe-line";

    overlay.appendChild(curtain);
    overlay.appendChild(line);
    document.body.appendChild(overlay);
  }
  return overlay;
}

function isModifiedClick(event: MouseEvent) {
  return event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

function initPageTransitions() {
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const overlay = getWipeElements();
  let navigating = false;

  const navigateWithWipe = (href: string, isExternal = false) => {
    if (navigating) return;
    if (reduced()) {
      window.location.href = href;
      return;
    }

    navigating = true;
    // Only flag reveal wipe for our own origin; third-party sites cannot run our reveal script.
    if (!isExternal) {
      try {
        sessionStorage.setItem(WIPE_FLAG, "1");
      } catch {
        // Ignore storage failures in restricted contexts.
      }
    }

    overlay.classList.remove("is-revealing");
    void overlay.offsetWidth;
    overlay.classList.add("is-covering");

    window.setTimeout(() => {
      window.location.href = href;
    }, WIPE_MS);
  };

  window.navigateWithWipe = navigateWithWipe;

  // Reveal seamlessly if arriving from another page that triggered the line wipe.
  let shouldReveal = false;
  try {
    shouldReveal = sessionStorage.getItem(WIPE_FLAG) === "1";
    if (shouldReveal) sessionStorage.removeItem(WIPE_FLAG);
  } catch {
    shouldReveal = false;
  }

  if (shouldReveal && !reduced()) {
    overlay.classList.add("is-held");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        overlay.classList.remove("is-held");
        overlay.classList.add("is-revealing");
        window.setTimeout(() => {
          overlay.classList.remove("is-revealing");
        }, WIPE_MS + 40);
      });
    });
  }

  // Clear stuck overlay if restored from browser back/forward cache.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      navigating = false;
      overlay.classList.remove("is-covering", "is-held", "is-revealing");
    }
  });

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || isModifiedClick(event)) return;
    const el = event.target instanceof Element ? event.target : null;
    const link = el?.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;

    // Nav bar links manage their own smooth scroll + scrollspy lock.
    if (link.closest(".nav-wrap")) return;
    if (link.hasAttribute("download") || link.hasAttribute("data-no-wipe")) return;

    const rawHref = (link.getAttribute("href") || "").trim();
    if (!rawHref) return;
    if (/^(mailto:|tel:|javascript:)/i.test(rawHref)) return;

    // Same-page hash link: smooth scroll to section instead of jumping.
    if (rawHref.startsWith("#")) {
      const id = rawHref.slice(1);
      const target = id ? document.getElementById(id) : null;
      if (!target && rawHref !== "#") return;

      event.preventDefault();
      if (target) {
        target.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
      }
      window.history.replaceState(null, "", rawHref);
      return;
    }

    // Any http(s) URL (same-origin or external website): transition out with the line wipe.
    let url: URL;
    try {
      url = new URL(link.href, window.location.href);
    } catch {
      return;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    const isExternal = url.origin !== window.location.origin;

    // Same page with hash: smooth scroll instead of reloading.
    if (!isExternal && url.pathname === window.location.pathname && url.search === window.location.search) {
      if (url.hash) {
        const target = document.getElementById(url.hash.slice(1));
        if (target) {
          event.preventDefault();
          target.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
          window.history.replaceState(null, "", url.hash);
        }
      }
      return;
    }

    event.preventDefault();
    navigateWithWipe(url.href, isExternal);
  });
  // Enlarge each section heading smoothly when scrolling into view.
  const sectionTitles = Array.from(document.querySelectorAll<HTMLElement>(".band, .cta-footer-stage"))
    .map((section) => ({ section, title: section.querySelector<HTMLElement>(".band-title") }))
    .filter((pair): pair is { section: HTMLElement; title: HTMLElement } => pair.title !== null);

  if (sectionTitles.length > 0) {
    if (reduced() || !("IntersectionObserver" in window)) {
      for (const { title } of sectionTitles) title.classList.add("is-active");
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const match = sectionTitles.find((pair) => pair.section === entry.target);
            if (!match) continue;
            match.title.classList.toggle("is-active", entry.isIntersecting);
          }
        },
        { rootMargin: "-15% 0px -25% 0px", threshold: 0.05 },
      );

      for (const { section } of sectionTitles) observer.observe(section);
    }
  }
}

initPageTransitions();

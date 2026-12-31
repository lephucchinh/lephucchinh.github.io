// CT Mobile Studio — small progressive enhancements (site works without JS)
(() => {
  const nav = document.querySelector(".nav");
  const toggle = document.getElementById("nav-toggle");
  const links = document.getElementById("nav-links");

  // Solid nav background once the page is scrolled
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mobile menu
  const setOpen = (open) => {
    links.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
  links.addEventListener("click", (e) => {
    if (e.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
  // tap outside the menu closes it; rotating to a wide layout resets it
  document.addEventListener("click", (e) => {
    if (links.classList.contains("is-open") && !e.target.closest("#nav-links, #nav-toggle")) setOpen(false);
  });
  window.matchMedia("(min-width: 861px)").addEventListener("change", (e) => {
    if (e.matches) setOpen(false);
  });

  // App pager: endless, auto-advancing, at most 3 apps in view with the middle one highlighted
  const AUTO_MS = 3000;
  const pager = document.getElementById("pager");
  const track = pager.querySelector(".pager__track");
  const controls = pager.querySelector(".pager__controls");
  const dots = controls.querySelector(".dots");
  const playBtn = controls.querySelector("[data-play]");
  const originals = [...track.children];
  const count = originals.length;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // One extra copy on each side; we silently jump back to the real set after each move
  const copy = () =>
    originals.map((li) => {
      const c = li.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      c.querySelector("a").tabIndex = -1;
      return c;
    });
  track.prepend(...copy());
  track.append(...copy());
  const slides = [...track.children];

  let current = count;
  let userPaused = reduceMotion.matches;
  let hovering = false;
  let touching = false;
  let inView = false;
  let timer = 0;
  let settleTimer = 0;

  const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
  const leftOf = (i) => slides[i].offsetLeft + slides[i].offsetWidth / 2 - track.clientWidth / 2;
  const goTo = (i, smooth = true) =>
    track.scrollTo({ left: leftOf(i), behavior: smooth && !reduceMotion.matches ? "smooth" : "instant" });

  const paint = () => {
    const pos = (track.scrollLeft - leftOf(0)) / step();
    slides.forEach((s, i) => s.style.setProperty("--d", Math.min(Math.abs(i - pos), 2).toFixed(3)));
    current = Math.max(0, Math.min(slides.length - 1, Math.round(pos)));
    [...dots.children].forEach((d, i) => d.setAttribute("aria-current", String(i === current % count)));
  };

  const settle = () => {
    if (touching) return;
    if (current < count || current >= 2 * count) {
      goTo(count + (current % count), false);
      paint();
    }
  };

  const schedule = () => {
    clearTimeout(timer);
    const focused = pager.querySelector(":focus-visible");
    if (userPaused || hovering || touching || focused || !inView || document.hidden) return;
    timer = setTimeout(() => {
      settle();
      goTo(current + 1);
      schedule();
    }, AUTO_MS);
  };

  const move = (delta) => {
    settle();
    goTo(current + delta);
    schedule();
  };

  originals.forEach((li, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Show ${li.querySelector(".card__name").textContent}`);
    b.addEventListener("click", () => {
      goTo(count + i);
      schedule();
    });
    dots.append(b);
  });
  controls.querySelector("[data-prev]").addEventListener("click", () => move(-1));
  controls.querySelector("[data-next]").addEventListener("click", () => move(1));

  const showPlayState = () => {
    playBtn.classList.toggle("is-paused", userPaused);
    playBtn.setAttribute("aria-label", userPaused ? "Start auto-scroll" : "Pause auto-scroll");
  };
  playBtn.addEventListener("click", () => {
    userPaused = !userPaused;
    showPlayState();
    schedule();
  });
  showPlayState();

  // Tapping a side app brings it to the middle; tapping the middle one opens Google Play
  track.addEventListener("click", (e) => {
    const i = slides.indexOf(e.target.closest(".slide"));
    if (i < 0 || i === current || e.detail === 0) return;
    e.preventDefault();
    goTo(i);
    schedule();
  });

  track.addEventListener(
    "scroll",
    () => {
      paint();
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 140);
    },
    { passive: true }
  );
  track.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "mouse") return;
    hovering = true;
    schedule();
  });
  track.addEventListener("pointerleave", () => {
    hovering = false;
    schedule();
  });
  track.addEventListener(
    "touchstart",
    () => {
      touching = true;
      schedule();
    },
    { passive: true }
  );
  ["touchend", "touchcancel"].forEach((type) =>
    track.addEventListener(type, (e) => {
      touching = e.touches.length > 0;
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 140);
      schedule();
    })
  );
  pager.addEventListener("focusin", (e) => {
    const i = slides.indexOf(e.target.closest(".slide"));
    if (i >= 0 && e.target.matches(":focus-visible")) goTo(i);
    schedule();
  });
  pager.addEventListener("focusout", () => setTimeout(schedule));
  document.addEventListener("visibilitychange", schedule);

  new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      schedule();
    },
    { threshold: 0.3 }
  ).observe(track);
  // Off-screen slides would otherwise only start loading as they slide in
  const preload = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      track.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
      preload.disconnect();
    },
    { rootMargin: "800px" }
  );
  preload.observe(track);

  new ResizeObserver(() => {
    goTo(current, false);
    paint();
  }).observe(track);
  controls.hidden = false;

  // Footer year
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();

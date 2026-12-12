(() => {
  const mobile = matchMedia("(max-width: 767.98px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  for (const controls of document.querySelectorAll("[data-rail-controls]")) {
    const rail = document.getElementById(controls.dataset.railControls);
    const buttons = [...controls.querySelectorAll("button")];
    const slides = [...rail.querySelectorAll(".day-panel, .day-night__shot")];
    let settleTimer;
    let touching = false;

    function update() {
      const max = rail.scrollWidth - rail.clientWidth;
      controls.hidden = !mobile.matches || max < 2;
      buttons[0].disabled = rail.scrollLeft <= 1;
      buttons[1].disabled = rail.scrollLeft >= max - 1;
    }

    function settle() {
      if (!mobile.matches || touching) return;
      const frame = rail.getBoundingClientRect();
      const max = rail.scrollWidth - rail.clientWidth;
      const centered = getComputedStyle(slides[0]).scrollSnapAlign === "center";
      const padding = parseFloat(getComputedStyle(rail).scrollPaddingInlineStart) || 0;
      const current = rail.scrollLeft;
      const positions = slides.map(slide => {
        const rect = slide.getBoundingClientRect();
        const offset = centered ? (rect.width - frame.width) / 2 : -padding;
        return Math.max(0, Math.min(max, current + rect.left - frame.left + offset));
      });
      const nearest = positions.reduce((first, second) =>
        Math.abs(current - first) <= Math.abs(current - second) ? first : second);
      // Some touch browsers stop between native snap points during a reversed flick.
      if (Math.abs(current - nearest) > 1) {
        rail.scrollTo({ left: nearest, behavior: reduced.matches ? "instant" : "smooth" });
      }
    }

    function queueSettle() {
      clearTimeout(settleTimer);
      if (!touching) settleTimer = setTimeout(settle, 180);
    }

    for (const button of buttons) {
      button.addEventListener("click", () => {
        const slideDistance = slides[1].offsetLeft - slides[0].offsetLeft;
        rail.scrollBy({
          left: Number(button.dataset.railStep) * slideDistance,
          behavior: reduced.matches ? "instant" : "smooth",
        });
      });
    }
    rail.addEventListener("touchstart", () => { touching = true; clearTimeout(settleTimer); }, { passive: true });
    function release() { touching = false; queueSettle(); }
    rail.addEventListener("touchend", release, { passive: true });
    rail.addEventListener("touchcancel", release, { passive: true });
    rail.addEventListener("scroll", () => { update(); queueSettle(); }, { passive: true });
    mobile.addEventListener("change", update);
    new ResizeObserver(update).observe(rail);
    update();
  }
})();


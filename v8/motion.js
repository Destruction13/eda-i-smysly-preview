window.StandMotion = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

  function onScroll(render, ...targets) {
    if (targets.length) window.StandMobile?.observe(targets,render);
    let pending = 0;
    function schedule() {
      if (!window.StandMobile?.active && !pending) pending = requestAnimationFrame(update);
    }
    function update() {
      pending = 0;
      render();
    }

    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule, { passive: true });
    reduced.addEventListener("change", schedule);
    update();
  }

  return { reduced, clamp, onScroll };
})();

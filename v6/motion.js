window.StandMotion = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = matchMedia("(max-width:767.98px)");
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

  // Stop making geometry queries for a scene that is several screens away.
  // Run once more on exit, so jumping in either direction leaves its end state.
  function onScroll(render, ...targets) {
    let pending = 0;
    const visible = new Set();
    function schedule() {
      if (!pending) pending = requestAnimationFrame(update);
    }
    function update() {
      pending = 0;
      render();
    }

    const observer = new IntersectionObserver(records => {
      const wasVisible = visible.size > 0;
      records.forEach(({target, isIntersecting}) => {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      });
      if (wasVisible === (visible.size > 0)) return;
      if (visible.size) addEventListener("scroll", schedule, {passive:true});
      else removeEventListener("scroll", schedule);
      schedule();
    }, {rootMargin:"320px 0px"});
    targets.forEach(target => observer.observe(target));
    addEventListener("resize", () => { if (visible.size) schedule(); }, {passive:true});
    reduced.addEventListener("change", schedule);
    mobile.addEventListener("change", schedule);
    update();
  }

  // Scroll-linked animations run on the compositor where available. Build each
  // group atomically so a partial implementation uses the same GSAP fallback.
  function linkToView(subject, build, inset = "0px") {
    if (!window.ViewTimeline || !("rangeStart" in Animation.prototype) ||
        !CSS.supports("animation-range:contain 0px contain 100lvh")) return null;
    const players = [];
    const dispose = () => players.forEach(player => player.cancel());
    try {
      const timeline = new ViewTimeline({subject, axis:"block", inset});
      build((target, frames, rangeStart, rangeEnd, easing = "linear") => {
        const player = target.animate(frames, {
          timeline, rangeStart, rangeEnd, easing, fill:"both", duration:"auto"
        });
        players.push(player);
        if (player.timeline !== timeline || player.rangeEnd === "normal") throw new Error("Unsupported view range");
      });
      return dispose;
    } catch {
      dispose();
      return null;
    }
  }

  return { reduced, mobile, clamp, onScroll, linkToView };
})();

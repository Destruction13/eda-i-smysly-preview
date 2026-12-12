/* Mobile keeps native vertical scrolling. The previous and next photographs
   are positions on the page, so stopping or reversing never starts a timer. */
(() => {
  const media = gsap.matchMedia();
  const reels = document.querySelector(".day-reels");
  const pin = reels.querySelector(".day-reels__pin");
  const track = reels.querySelector(".day-reels__track");
  const night = reels.querySelector(".day-night__column");
  const chapters = [...reels.querySelectorAll(".day-stories__rail > .day-panel:not(.day-full)")];
  const shots = [...night.children];
  const headings = [...chapters, reels.querySelector(".day-night")];
  const count = chapters.length + shots.length;
  const frameNumber = reels.querySelector("[data-frame-index]");
  const progressLine = reels.querySelector(".day-reels__line span");

  media.add("(max-width:767.98px) and (prefers-reduced-motion:no-preference)", () => {
    reels.classList.add("is-tracking");
    const width = () => pin.clientWidth;
    const splits = [];
    let current = 0;
    function frame(t) {
      const index = Math.round(t.progress * (count - 1)) + 1;
      if (current === index) return;
      current = index;
      frameNumber.textContent = String(index).padStart(2, "0");
    }
    const move = gsap.timeline({
      defaults:{ease:"none"},
      scrollTrigger:{
        id:"mobile-reels", trigger:reels, start:"top top",
        end:() => "+=" + Math.max(1, reels.offsetHeight - pin.offsetHeight),
        scrub:true, invalidateOnRefresh:true, onUpdate:frame, onRefresh:frame,
      }
    });
    // The title of the evening scene stays in place over its three photos.
    move.to(track, {x:() => -chapters.length * width(), duration:chapters.length}, 0)
      .to(night, {x:() => -(shots.length - 1) * width(), duration:shots.length - 1}, chapters.length)
      .fromTo(progressLine,{scaleX:1/count},{scaleX:1,duration:count-1},0);

    // Every shot has 6% horizontal overscan. Stay within that crop.
    [...chapters, ...shots].forEach((panel, i) => {
      const mediaEls = panel.matches(".day-night__shot")
        ? panel.querySelectorAll("img")
        : panel.querySelectorAll(".day-shot__inner");
      const start = Math.max(0,i-1);
      const stop = Math.min(count-1,i+1);
      move.fromTo(mediaEls, {xPercent:i === 0 ? 0 : -5},
        {xPercent:i === count-1 ? 0 : 5,duration:stop-start},start);
    });
    headings.forEach((panel,i) => {
      if (!i) return;
      const title = panel.querySelector(".day-pair .display");
      const script = panel.querySelector(".day-pair .script");
      const split = SplitText.create(title,{type:"chars",tag:"span"});
      splits.push(split);
      move.fromTo(split.chars,{opacity:0,yPercent:32},
        {opacity:1,yPercent:0,duration:.40,ease:"power2.out",stagger:{amount:.22,from:"center"}},i-.75);
      move.fromTo(script,{clipPath:"circle(0% at 0% 80%)"},
        {clipPath:"circle(160% at 0% 80%)",duration:.7,ease:"power2.out"},i-.75);
    });
    const prepare = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      prepare.disconnect();
      for (const img of reels.querySelectorAll(".day-panel:not(.day-full) img")) {
        img.loading = "eager";
      }
    }, {rootMargin:"110% 0px"});
    prepare.observe(reels);

    // Keep the end mark visible even when the scroll jumps past the trigger.
    const end = document.querySelector(".day-end");
    gsap.fromTo(end.querySelector(".day-end__logo"), {scale:.92,opacity:.8}, {
      scale:1,opacity:1,ease:"none",
      scrollTrigger:{trigger:end,start:"top 80%",end:"top 20%",scrub:true}
    });
    gsap.fromTo(end.querySelector(".day-end__sink"),{yPercent:0},{
      yPercent:20,ease:"none",
      scrollTrigger:{trigger:end,start:"top top",end:"bottom top",scrub:true}
    });

    return () => {
      prepare.disconnect();
      splits.forEach(s => s.revert());
      reels.classList.remove("is-tracking");
    };
  });
})();

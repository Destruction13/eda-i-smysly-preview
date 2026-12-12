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
    // The stylesheets can still be loading at startup on iOS. Use a single
    // step length for layout and native scroll offsets, without a style read.
    const step = "calc(clamp(295px,54svh,510px) + 22svh / 7)";
    reels.style.setProperty("--reel-step",step);
    reels.classList.add("is-tracking");
    const splits = [];
    const sequence = [...chapters, ...shots].map((panel, i) => ({
      elements:panel.querySelectorAll(i >= chapters.length ? "img" : ".day-shot__inner"),
      from:i === 0 ? 0 : -5, to:i === count - 1 ? 0 : 5,
      start:Math.max(0,i - 1), end:Math.min(count - 1,i + 1)
    }));
    const labels = headings.slice(1).map((panel, i) => {
      const title = panel.querySelector(".day-pair .display");
      const script = panel.querySelector(".day-pair .script");
      const ink = document.createElement("span");
      ink.className = "day-word__ink";
      ink.append(...script.childNodes);
      script.append(ink);
      script.classList.add("day-word");
      const split = SplitText.create(title,{type:"chars",tag:"span"});
      splits.push(split);
      return {ink, script, chars:split.chars, start:i + .25};
    });
    let current = Number(frameNumber.textContent);
    function frame(t) {
      const index = Math.round(t.progress * (count - 1)) + 1;
      if (current === index) return;
      current = index;
      frameNumber.firstChild.data = String(index).padStart(2, "0");
    }

    // A length measured from the top of the sticky runway stays constant
    // through toolbar movement, independently of the visible viewport height.
    const native = StandMotion.linkToView(reels, animate => {
      const range = n => "contain calc(" + step + " * " + n + ")";
      const slide = (target, from, to, start, end, ease) => animate(target,
        {transform:[from,to].map(p => "translate3d(" + p + "%,0,0)")},range(start),range(end),ease);
      slide(track,0,-100 * chapters.length,0,chapters.length);
      slide(night,0,-100 * (shots.length - 1),chapters.length,count - 1);
      animate(progressLine,{transform:["scaleX(" + 1/count + ")","scaleX(1)"]},range(0),range(count-1));
      for (const {elements,from,to,start,end} of sequence) {
        elements.forEach(el => slide(el,from,to,start,end));
      }
      const ease = "cubic-bezier(.333333,1,.666667,1)";
      for (const {ink,script,chars,start} of labels) {
        slide(script,-100,0,start,start+.7,ease);
        slide(ink,100,0,start,start+.7,ease);
        const middle = (chars.length-1)/2;
        chars.forEach((char,i) => {
          const begin = start + .22 * (Math.abs(i-middle) - middle%1) / Math.max(1,Math.floor(middle));
          animate(char,{opacity:[0,1],transform:["translate3d(0,32%,0)","translate3d(0,0,0)"]},
            range(begin),range(begin+.4),ease);
        });
      }
    });

    let move;
    if (!native) {
      // Older iOS: use percentage transforms only. No scroll-time measurements
      // or tweens that continue playing once the finger stops.
      move = gsap.timeline({paused:true,defaults:{ease:"none",force3D:true}});
      move.fromTo(track,{xPercent:0},{xPercent:-100 * chapters.length,duration:chapters.length},0)
          .fromTo(night,{xPercent:0},{xPercent:-100 * (shots.length-1),duration:shots.length-1},chapters.length)
          .fromTo(progressLine,{scaleX:1/count},{scaleX:1,duration:count-1},0);
      for (const {elements,from,to,start,end} of sequence) {
        move.fromTo(elements,{xPercent:from},{xPercent:to,duration:end-start},start);
      }
      for (const {ink,script,chars,start} of labels) {
        move.fromTo(chars,{opacity:0,yPercent:32},
          {opacity:1,yPercent:0,duration:.4,ease:"power2.out",stagger:{amount:.22,from:"center"}},start);
        move.fromTo([script,ink],{xPercent:i=>i ? 100 : -100},
          {xPercent:0,duration:.7,ease:"power2.out"},start);
      }
    }
    ScrollTrigger.create({
      id:"mobile-reels", trigger:reels, start:"top top",
      end:() => "+=" + Math.max(1, reels.offsetHeight - pin.offsetHeight),
      animation:move, scrub:true, onUpdate:frame, onRefresh:frame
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
      native?.();
      labels.forEach(({ink,script}) => {
        script.classList.remove("day-word");
        ink.replaceWith(...ink.childNodes);
      });
      splits.forEach(s => s.revert());
      reels.classList.remove("is-tracking");
      reels.style.removeProperty("--reel-step");
    };
  });
})();

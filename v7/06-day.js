(() => {
  if (!window.gsap || !window.SplitText || !window.CustomEase) return;
  StandDesktop.mount(() => {
    gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
    CustomEase.create("scene-title", ".29,.52,.5,1");
    CustomEase.create("scene-ui", ".7,0,.3,1");
    const day = document.querySelector(".screen-day");
    const intro = day.querySelector("[data-day-intro]");
    const expansive = day.querySelector(".day-expansive");
    const slider = day.querySelector(".day-slider");
    const track = day.querySelector(".day-track");
    const card = day.querySelector(".day-card");
    const arc = card.querySelector(".day-card__arc");
    const arcChars = [...arc.children];
    const photo = card.querySelector(".day-card__video");
    const copy = card.querySelector(".day-card__text");
    const accents = [...day.querySelectorAll("[data-card-fade]")];
    const nightFrame = day.querySelector("[data-night-frame]");
    const nightColumn = day.querySelector("[data-night-column]");
    const sink = day.querySelector("[data-night-sink]");
    const context = gsap.matchMedia();
    const metrics = document.createElement("canvas").getContext("2d");

    function arcRotations() {
      const font = getComputedStyle(arc.parentElement);
      const tracking = parseFloat(font.letterSpacing) || 0;
      metrics.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
      const width = card.offsetWidth;
      const letterHeight = arcChars[0].offsetHeight;
      const radius = width * .45 - letterHeight;
      let prefix = "";
      let prior = 0;
      const positions = arcChars.map((glyph, index) => {
        prefix += glyph.textContent;
        const end = metrics.measureText(prefix).width + tracking * (index + 1);
        const center = prior + (end - prior - tracking) / 2;
        prior = end;
        return center;
      });
      const textWidth = prior - tracking;
      arc.style.top = `${width / 2}px`;
      return arcChars.map((glyph, index) => {
        const halfway = (glyph.offsetWidth - tracking) / 2;
        gsap.set(glyph, {x:-halfway,y:-(radius + letterHeight),transformOrigin:`${halfway}px ${radius + letterHeight}px`});
        return (positions[index] - textWidth / 2) / radius * 180 / Math.PI;
      });
    }

    function buildTitleText(element) {
      let timeline;
      let hasStarted = false;
      const split = SplitText.create(element, {type:"lines,chars",autoSplit:true,onSplit(parts){
        timeline = gsap.timeline({paused:true});
        parts.lines.forEach((line,index)=>{
          const glyphs = parts.chars.filter(glyph=>line.contains(glyph));
          if (!glyphs.length) return;
          const left = Math.min(...glyphs.map(glyph=>glyph.offsetLeft));
          const right = Math.max(...glyphs.map(glyph=>glyph.offsetLeft + glyph.offsetWidth));
          const center = (left + right) / 2;
          const size = parseFloat(getComputedStyle(element).fontSize);
          for (const glyph of glyphs) {
            const offset = glyph.offsetLeft + glyph.offsetWidth / 2 - center;
            const x = -Math.sign(offset) * Math.min(.63 * size,.5 * Math.abs(offset));
            timeline.fromTo(glyph,{opacity:0,x,y:.245*size},{opacity:1,x:0,y:0,duration:1,ease:"power2.out"},.1*index + .85*Math.abs(offset)/((right-left)/2 || 1));
          }
        });
        if (hasStarted) timeline.progress(1);
        return timeline;
      }});
      return {start(){hasStarted=true;timeline?.restart();},stop(){hasStarted=false;timeline?.pause(0);},dispose(){split.revert();}};
    }

    function watchText(horizontal) {
      const observers = [];
      const elements = day.querySelectorAll("[data-reveal]");
      for (const element of elements) {
        const script = element.dataset.reveal === "script";
        const target = script ? element.parentElement : element;
        const masking = script ? gsap.fromTo(element,{clipPath:"circle(29.5% at -100% 250%)",scale:1.5,rotate:2,transformOrigin:"0% 75%"},{
          clipPath:"circle(80% at 50% 50%)",scale:1,rotate:0,duration:1.4,ease:"scene-title",paused:true,onComplete:()=>gsap.set(element,{clearProps:"clipPath"}),
        }) : element.dataset.reveal === "fade" ? gsap.fromTo(element,{opacity:0},{opacity:1,duration:1.6,ease:"scene-ui",paused:true}) : null;
        const clip = masking ? {start:()=>masking.restart(),stop:()=>masking.pause(0),dispose:()=>masking.revert()} : buildTitleText(element);
        let active = false;
        const enter = new IntersectionObserver(([entry])=>{
          if (!active && (entry.isIntersecting || entry.boundingClientRect.top < 0 || entry.boundingClientRect.right <= 0)) {active=true;clip.start();}
        },{rootMargin:horizontal?"0px -8% 0px 0px":"0px 0px -100px 0px"});
        const reset = new IntersectionObserver(([entry])=>{
          if (active && !entry.isIntersecting && (entry.boundingClientRect.top >= (entry.rootBounds?.bottom ?? innerHeight) || entry.boundingClientRect.left >= (entry.rootBounds?.right ?? innerWidth))) {active=false;clip.stop();}
        });
        enter.observe(target);reset.observe(target);
        observers.push(()=>{enter.disconnect();reset.disconnect();clip.dispose();});
      }
      return ()=>observers.forEach(stop=>stop());
    }

    context.add("(min-width:768px) and (prefers-reduced-motion:no-preference)",()=>{
      const backdrop = day.querySelector(".day-curtain__photo");
      gsap.fromTo(backdrop,{yPercent:0},{yPercent:-25,ease:"none",scrollTrigger:{trigger:day.querySelector(".day-curtain__pin"),start:"top top",end:"bottom bottom",scrub:true}});
      function grow(progress) {
        const shaped = progress < .5 ? 2 * progress ** 2 : 1 - 2 * (1 - progress) ** 2;
        card.style.transform = `translateY(-50%) scale(${1/3 + 2*shaped/3})`;
        copy.style.transform = `scale(${1 - 2*shaped/3})`;
        photo.style.clipPath = `inset(0% ${(26.66*(1-shaped)).toFixed(3)}%)`;
        photo.style.transform = `scale(${1.25-.25*shaped})`;
        for (const part of accents) part.style.opacity = gsap.utils.clamp(0,1,(progress-.5)/.5);
        intro.style.background = progress >= .999 ? "var(--cream)" : "";
      }
      const expand = ScrollTrigger.create({trigger:expansive,start:"top top",end:"top -100%",onUpdate:self=>grow(self.progress),onRefresh:self=>grow(self.progress)});
      grow(expand.progress);
      let angles = arcRotations();
      const updateArc = ()=>{ angles = arcRotations(); };
      ScrollTrigger.addEventListener("refreshInit",updateArc);
      gsap.timeline({scrollTrigger:{trigger:expansive,start:"top 76%",end:"top 6%",scrub:.6,invalidateOnRefresh:true}})
        .fromTo(card,{"--round":0},{"--round":1,ease:"power2.inOut",duration:1},0)
        .fromTo(arcChars,{opacity:0,rotation:0},{opacity:1,rotation:index=>angles[index]??0,ease:"power3.out",duration:.6,stagger:{each:.05,from:"center"}},.35);

      let travel;
      function resizeTrack() {
        travel = Math.max(0,track.scrollWidth - track.clientWidth);
        slider.style.minHeight = `calc(${travel}px + 200svh)`;
      }
      resizeTrack();
      ScrollTrigger.addEventListener("refreshInit",resizeTrack);
      const advance = gsap.to(track,{x:()=>-travel,ease:"none",scrollTrigger:{trigger:slider,start:"top -100%",end:()=>`+=${travel}`,scrub:true,invalidateOnRefresh:true}});
      for (const frame of day.querySelectorAll(".day-shot")) {
        const target = frame.firstElementChild;
        gsap.fromTo(target,{xPercent:-16.667},{xPercent:0,ease:"none",scrollTrigger:{trigger:frame,containerAnimation:advance,start:"left right",end:frame.hasAttribute("data-night-last")?"left left":"right left",scrub:true}});
      }
      if (nightFrame && nightColumn) {
        gsap.fromTo(nightColumn,{y:0},{y:()=>Math.min(0,nightFrame.offsetHeight-nightColumn.offsetHeight),ease:"none",
          scrollTrigger:{trigger:nightFrame,containerAnimation:advance,start:"left right",end:"right left",scrub:true,invalidateOnRefresh:true}});
      }
      if (sink) gsap.fromTo(sink,{yPercent:0},{yPercent:30,ease:"none",scrollTrigger:{trigger:slider,start:"bottom bottom",end:"bottom top",scrub:true}});
      const stop = watchText(true);
      function focusPanel(event) {
        const panel = event.target.closest(".day-panel");
        if (!panel || panel.parentElement !== track || !event.target.matches(":focus-visible")) return;
        const bounds = event.target.getBoundingClientRect();
        if (bounds.left >= 0 && bounds.right <= innerWidth && bounds.top >= 0 && bounds.bottom <= innerHeight) return;
        window.scrollTo(0,slider.getBoundingClientRect().top + scrollY + innerHeight + Math.min(travel,panel.offsetLeft));
      }

      track.addEventListener("focusin",focusPanel);
      document.fonts.ready.then(()=>{ if (StandDesktop.active) ScrollTrigger.refresh(); });
      return ()=>{
        ScrollTrigger.removeEventListener("refreshInit",updateArc);
        ScrollTrigger.removeEventListener("refreshInit",resizeTrack);
        track.removeEventListener("focusin",focusPanel);
        stop();
        slider.style.minHeight="";
        [card,copy,photo].forEach(element=>element.style.transform="");
        photo.style.clipPath="";
        intro.style.background="";
        accents.forEach(element=>element.style.opacity="");
      };
    });

    context.add({stacked:"(max-width:767.98px),(prefers-reduced-motion:reduce)",reduced:"(prefers-reduced-motion:reduce)"},({conditions})=>{
      if (!conditions.stacked || window.StandMobile?.active) return;
      let frame = 0, alive = true;
      function layout() {
        if (!alive) return;
        const angles = arcRotations();
        arcChars.forEach((glyph,index)=>gsap.set(glyph,{rotation:angles[index],opacity:1}));
        const height = intro.offsetHeight + "px";
        if (day.style.getPropertyValue("--intro-height") !== height)
          day.style.setProperty("--intro-height",height);
      }
      function scheduleLayout() {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(layout);
      }
      layout();
      document.fonts.ready.then(() => { if (alive) scheduleLayout(); });
      const resize = new ResizeObserver(scheduleLayout);
      resize.observe(card);resize.observe(intro);
      return ()=>{
        alive=false;
        cancelAnimationFrame(frame);
        resize.disconnect();
        day.style.removeProperty("--intro-height");
      };
    });
    return () => context.revert();
  });
})();

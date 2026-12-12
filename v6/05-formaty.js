(() => {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const scope = document.querySelector(".formats");
  const heading = scope.querySelector("#formats-title");
  const rows = [...scope.querySelectorAll("[data-row]")];
  const list = scope.querySelector(".formats__rows");
  const pin = scope.querySelector(".formats__pin");
  const names = [...scope.querySelectorAll(".format-name")];
  const centerName = scope.querySelector(".format-name-accessible");
  const detail = scope.querySelector(".format-detail-summary");
  const summaries = [...scope.querySelectorAll(".format-summary")].map(summary => summary.textContent);
  const link = scope.querySelector(".format-link");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  function fit() {
    names.forEach(name => {
      const ratio = Math.min(1, name.parentElement.clientWidth / (name.offsetWidth || 1));
      name.style.setProperty("--name-scale", ratio);
    });
  }

  const context = gsap.matchMedia();
  context.add({
    desktop:"(min-width:768px)",
    reduced:"(prefers-reduced-motion:reduce)",
  }, ({ conditions }) => {
    if (!conditions.desktop) return;
    fit();
    const chars = names.map(() => []);
    const splits = names.map((name, index) => SplitText.create(name, {
      type:"lines,chars", mask:"lines", linesClass:"name-line", autoSplit:true,
      onSplit: split => { chars[index] = split.chars; },
    }));
    let current = 0;
    gsap.set(names, {autoAlpha:index => Number(index === current)});

    function setName(index) {
      if (current === index) return;
      const previous = current;
      current = index;
      const row = rows[index];
      centerName.textContent = row.dataset.title;
      if (detail) detail.textContent = summaries[index] ?? "";
      link.href = row.dataset.url;
      link.setAttribute("aria-label", `Перейти на страницу — ${row.dataset.title}`);

      gsap.killTweensOf([...names, ...chars.flat()]);
      if (conditions.reduced) {
        gsap.set(names, {autoAlpha:i => Number(i === index)});
        gsap.set(chars.flat(), {yPercent:0});
        return;
      }
      names.forEach((name, i) => { if (i !== index && i !== previous) gsap.set(name, {autoAlpha:0}); });
      gsap.to(chars[previous], {yPercent:-110,duration:.32,ease:"power2.in",stagger:.006});
      gsap.to(names[previous], {autoAlpha:0,duration:.32,ease:"power2.in"});
      gsap.set(names[index], {autoAlpha:1});
      gsap.fromTo(chars[index], {yPercent:110}, {yPercent:0,duration:.8,ease:"expo.out",stagger:.02,delay:.26});
    }

    rows.forEach((row, index) => {
      ScrollTrigger.create({trigger:row,start:"top center",end:"bottom center",onEnter:()=>setName(index),onEnterBack:()=>setName(index)});
    });
    gsap.fromTo(pin, {yPercent:0}, {
      yPercent:()=>(list.offsetHeight - pin.offsetHeight) / pin.offsetHeight * 100,
      ease:"none",
      scrollTrigger:{trigger:pin,start:"bottom+=10% bottom",endTrigger:list,end:"bottom bottom-=10%",scrub:conditions.reduced || .5,invalidateOnRefresh:true},
    });

    if (!conditions.reduced) {
      for (const tile of scope.querySelectorAll("[data-parallax]")) {
        gsap.fromTo(tile, {y:()=>-.25 * innerHeight}, {
          y:()=>.25 * innerHeight,
          ease:"none",
          scrollTrigger:{trigger:tile.parentElement,start:()=>`top-=${.1 * innerHeight} bottom`,end:()=>`bottom+=${.1 * innerHeight} top`,scrub:true,invalidateOnRefresh:true},
        });
      }
    }

    addEventListener("resize", fit);
    document.fonts.ready.then(() => {fit();ScrollTrigger.refresh();});
    return () => {
      removeEventListener("resize",fit);
      splits.forEach(split => split.revert());
      names.forEach(name => name.style.removeProperty("--name-scale"));
    };
  });

  context.add("(max-width:767.98px) and (prefers-reduced-motion:no-preference)",() => {
    const cleanup = [];
    rows.forEach(row => {
      const gallery = row.querySelector(".formats__gallery");
      const primary = row.querySelector(".formats__tile--left .media");
      const detailTile = row.querySelector(".formats__tile--right");
      const secondary = detailTile.querySelector(".media");
      const title = row.querySelector(".formats__mobile h3");
      const split = SplitText.create(title,{type:"chars",tag:"span"});
      cleanup.push(() => split.revert());

      // The former animated bottom mask was below the viewport until it was
      // fully open. Let the viewport crop the tiles, leaving only parallax.
      const native = StandMotion.linkToView(gallery, animate => {
        for (const [image,y] of [[primary,-7],[secondary,7],[detailTile,14]]) {
          animate(image,{transform:[y,-y].map(v => "translate3d(0," + v + "%,0)")},
            "entry 0%","exit 100%");
        }
      });
      if (native) cleanup.push(native);
      else gsap.timeline({defaults:{ease:"none",force3D:true},scrollTrigger:{
        trigger:gallery,start:"top bottom",end:"bottom top",scrub:true
      }})
        .fromTo(primary,{yPercent:-7},{yPercent:7,duration:1},0)
        .fromTo(secondary,{yPercent:7},{yPercent:-7,duration:1},0)
        .fromTo(detailTile,{yPercent:14},{yPercent:-14,duration:1},0);

      const letters = StandMotion.linkToView(title, animate => {
        const duration = .64 + .027 * (split.chars.length - 1);
        const point = t => "entry " + (1 + 28 * t / duration) + "svh";
        split.chars.forEach((char,i) => {
          animate(char,{opacity:[0,1],transform:["translate3d(0,54%,0)","translate3d(0,0,0)"]},
            point(.027*i),point(.027*i+.64),"cubic-bezier(.333333,1,.666667,1)");
        });
      });
      if (letters) cleanup.push(letters);
      else gsap.fromTo(split.chars,{opacity:0,yPercent:54},{
        opacity:1,yPercent:0,duration:.64,ease:"power2.out",stagger:.027,force3D:true,
        scrollTrigger:{trigger:title,start:"top 99%",end:"top 71%",scrub:true}
      });
    });
    return () => cleanup.reverse().forEach(fn => fn());
  });

  if (reduced.matches) return;
  let timeline;
  let started = false;
  SplitText.create(heading, {
    type:"lines,chars", autoSplit:true,
    onSplit(split) {
      timeline = gsap.timeline({paused:true,delay:.03});
      split.lines.forEach((line, index) => {
        const glyphs = split.chars.filter(glyph => line.contains(glyph));
        const first = Math.min(...glyphs.map(glyph => glyph.offsetLeft));
        const last = Math.max(...glyphs.map(glyph => glyph.offsetLeft + glyph.offsetWidth));
        const midpoint = (first + last) / 2;
        const radius = (last - first) / 2 || 1;
        const size = parseFloat(getComputedStyle(heading).fontSize);
        for (const glyph of glyphs) {
          const distance = glyph.offsetLeft + glyph.offsetWidth / 2 - midpoint;
          timeline.fromTo(glyph, {
            opacity:0,x:-Math.sign(distance)*Math.min(.63*size,.5*Math.abs(distance)),y:.245*size,
          }, {opacity:1,x:0,y:0,duration:1,ease:"power2.out"}, .1*index + .85*Math.abs(distance)/radius);
        }
      });
      if (started) timeline.progress(1);
      return timeline;
    },
  });
  new IntersectionObserver(([entry]) => {
    if (!started && (entry.isIntersecting || entry.boundingClientRect.top < 0)) {started = true;timeline?.restart(true);}
  }, {rootMargin:"0px 0px -100px"}).observe(heading);
  new IntersectionObserver(([entry])=>{
    if (!entry.isIntersecting && entry.boundingClientRect.top >= (entry.rootBounds?.bottom ?? innerHeight)) {started = false;timeline?.pause(0);}
  }).observe(heading);
})();

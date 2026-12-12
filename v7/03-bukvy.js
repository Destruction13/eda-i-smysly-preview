(() => {
  const section = document.querySelector(".pass");
  const facade = section.querySelector(".facade-zone");
  const frame = section.querySelector(".scene__crop");
  const photo = section.querySelector(".scene__photo");
  const sides = [section.querySelector(".note--left"), section.querySelector(".note--right")];
  const collage = [...document.querySelectorAll(".quote__frame")];
  const timelineSupported = CSS.supports("animation-timeline: view()");
  const { clamp, onScroll, reduced } = StandMotion;

  let desktopTransforms = false;
  function parallax(y, boxes, vh) {
    const mobile = innerWidth <= 767.98;
    if (reduced.matches || mobile) {
      if (desktopTransforms) {
        frame.style.transform = "";
        photo.style.transform = "";
        sides.forEach(note => { note.style.transform = ""; });
        collage.forEach(card => { card.firstElementChild.style.transform = ""; });
        desktopTransforms = false;
      }
      if (mobile && !reduced.matches && !timelineSupported) {
        const top = boxes ? boxes[0].top - y : facade.getBoundingClientRect().top;
        if (top <= innerHeight * .4 && !facade.hasAttribute("data-grown")) facade.setAttribute("data-grown", "");
        if (top > innerHeight * .6) facade.removeAttribute("data-grown");
      }
      return;
    }

    desktopTransforms = true;
    const wrap = section.getBoundingClientRect();
    const progress = clamp((innerHeight * .65 - wrap.top) / (innerHeight * .65 + wrap.height));
    const spread = progress < .5 ? 2 * progress ** 2 : 1 - 2 * (1 - progress) ** 2;
    const squeeze = 1 - .2 * spread;
    const grow = 1 + .15 * spread;
    frame.style.transform = `scale(${grow.toFixed(5)}, ${(grow * squeeze).toFixed(5)})`;
    photo.style.transform = `scaleY(${(1 / squeeze).toFixed(5)})`;
    const sideOffset = spread * innerWidth * .03;
    sides[0].style.transform = `translateX(${-sideOffset}px)`;
    sides[1].style.transform = `translateX(${sideOffset}px)`;

    for (const card of collage) {
      const area = card.getBoundingClientRect();
      const p = clamp((innerHeight - area.top) / (innerHeight + area.height));
      const overscan = parseFloat(getComputedStyle(card).getPropertyValue("--overscan"));
      card.firstElementChild.style.transform = `translateY(${(p - 1) * area.height * overscan}px)`;
    }
  }

  onScroll(parallax, facade, ...collage);
  if (!window.IntersectionObserver) return;

  const group = document.querySelector("[data-reveal-group]");
  const heading = group.querySelector(".display");
  const accent = group.querySelector("[data-quote-accent]");
  const lineNodes = [...heading.querySelectorAll(".quote__line")];
  const lines = lineNodes.map(line => {
    const label = line.textContent.trim();
    const glyphs = [];
    const words = label.split(/\s+/).map(word => {
      const span = document.createElement("span");
      span.className = "quote__word";
      for (const char of Array.from(word)) {
        const glyph = document.createElement("span");
        glyph.className = "quote__glyph";
        glyph.textContent = char;
        span.append(glyph);
        glyphs.push(glyph);
      }
      return span;
    });
    line.replaceChildren();
    words.forEach((word, index) => {
      if (index) line.append(" ");
      line.append(word);
    });
    line.setAttribute("aria-hidden", "true");
    return { label, glyphs };
  });

  heading.setAttribute("aria-label", lines.map(line => line.label).join(" "));
  const glyphs = lines.flatMap(line => line.glyphs);
  const titleStart = "circle(29.5% at -100% 250%)";
  const titleEnd = "circle(80% at 50% 50%)";
  const groupDelay = 60;
  const power2Out = "cubic-bezier(.333333,1,.666667,1)";
  const titleEase = "cubic-bezier(.29,.52,.5,1)";
  let players = [];
  let generation = 0;
  let active = false;
  let plan = [];

  function measure() {
    const rows = new Map();
    for (const glyph of glyphs) {
      const top = Math.round(glyph.getBoundingClientRect().top + scrollY);
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push(glyph);
    }
    const size = parseFloat(getComputedStyle(heading).fontSize);
    return [...rows.values()].flatMap((row, index) => {
      const left = Math.min(...row.map(glyph => glyph.offsetLeft));
      const right = Math.max(...row.map(glyph => glyph.offsetLeft + glyph.offsetWidth));
      const center = (left + right) / 2;
      const half = (right - left) / 2 || 1;
      return row.map(glyph => {
        const offset = glyph.offsetLeft + glyph.offsetWidth / 2 - center;
        return {
          glyph,
          x: -Math.sign(offset) * Math.min(.63 * size, .5 * Math.abs(offset)),
          y: .245 * size,
          delay: groupDelay + 100 * index + 850 * Math.abs(offset) / half,
        };
      });
    });
  }

  function cancel() {
    generation += 1;
    players.forEach(player => player.cancel());
    players = [];
    active = false;
    glyphs.forEach(glyph => { glyph.style.transform = ""; glyph.style.opacity = ""; });
    accent.style.transform = "";
    accent.style.clipPath = "";
  }

  function reset() {
    cancel();
    if (reduced.matches) {
      group.dataset.state = "reduced";
      return;
    }

    plan = measure();
    for (const { glyph, x, y } of plan) {
      glyph.style.opacity = 0;
      glyph.style.transform = `translate(${x}px,${y}px)`;
    }
    accent.style.clipPath = titleStart;
    accent.style.transform = "rotate(2deg) scale(1.5)";
    group.dataset.state = "waiting";
  }

  function reveal() {
    if (active || reduced.matches) return;
    active = true;
    const version = ++generation;
    group.dataset.state = "playing";
    players = plan.map(({ glyph, x, y, delay }) => glyph.animate([
      { opacity:0, transform:`translate(${x}px,${y}px)` },
      { opacity:1, transform:"translate(0px,0px)" },
    ], { delay, duration:1000, easing:power2Out, fill:"both" }));
    const script = accent.animate([
      { clipPath:titleStart, transform:"rotate(2deg) scale(1.5)" },
      { clipPath:titleEnd, transform:"none" },
    ], { delay:groupDelay, duration:1400, easing:titleEase, fill:"both" });
    players.push(script);
    script.finished.then(() => {
      if (version !== generation) return;
      accent.style.clipPath = "none";
      accent.style.transform = "none";
      script.cancel();
    }).catch(() => {});
    Promise.allSettled(players.map(player => player.finished)).then(() => {
      if (version === generation) group.dataset.state = "visible";
    });
  }

  function watch(target, ratio, enter, leave) {
    const trigger = new IntersectionObserver(records => {
      for (const entry of records) {
        const box = entry.boundingClientRect;
        if ((entry.isIntersecting && entry.intersectionRatio >= ratio) || box.top < 0 || box.right <= 0) enter();
      }
    }, { rootMargin:"0px 0px -100px", threshold:ratio ? [0,.25,.5,.75,1] : [0] });
    const reverse = new IntersectionObserver(([entry]) => {
      const box = entry.boundingClientRect;
      const view = entry.rootBounds;
      if (!entry.isIntersecting && (box.top >= (view?.bottom ?? innerHeight) || box.left >= (view?.right ?? innerWidth))) leave();
    });
    trigger.observe(target);
    reverse.observe(target);
    return () => { trigger.disconnect(); reverse.disconnect(); };
  }

  document.fonts.ready.then(() => {
    reset();
    let stop = watch(group, .5, reveal, () => { if (active) reset(); });
    reduced.addEventListener("change", () => {
      stop();
      reset();
      stop = watch(group, .5, reveal, () => { if (active) reset(); });
    });
    let width = innerWidth;
    addEventListener("resize", () => {
      if (width === innerWidth && window.StandMobile?.active) return;
      width = innerWidth;
      if (!active) reset();
    }, {passive:true});

    for (const note of sides) {
      const parts = [...note.querySelectorAll("[data-note]")];
      let animations = [];
      const hide = () => {
        animations.forEach(animation => animation.cancel());
        animations = [];
        for (const part of parts) part.style.opacity = reduced.matches ? 1 : 0;
      };
      hide();
      watch(note, 0, () => {
        if (animations.length || reduced.matches) return;
        animations = parts.map((part, index) => part.animate([{ opacity:0 }, { opacity:1 }], {
          duration:1000, delay:index === 0 ? 30 : 100 + (index - 1) * 40,
          easing:"cubic-bezier(.7,0,.3,1)", fill:"both",
        }));
      }, hide);
      reduced.addEventListener("change", hide);
    }
  });
})();

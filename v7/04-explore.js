(() => {
  const section = document.querySelector(".explore");
  const dome = document.querySelector(".explore-zone__dome");
  const title = section.querySelector(".explore__title");
  const rise = section.querySelector(".explore__rise");
  const label = section.querySelector("#explore-title").textContent;
  const { clamp, reduced, onScroll } = StandMotion;

  const glyphs = Array.from(label, char => {
    const glyph = document.createElement("span");
    glyph.className = "explore__glyph";
    glyph.textContent = char;
    return glyph;
  });
  title.replaceChildren(...glyphs);
  const arch = section.querySelector(".explore__arch");
  const zoom = section.querySelector(".explore__zoom");
  const metrics = document.createElement("canvas").getContext("2d");
  let widths = [];
  let advanceCenters = [];
  let titleWidth = 0;
  let glyphHeight = 0;
  let curveWidth = 1;
  let curveHeight = 1;
  let outerFraction = .2;

  let lastTitle, lastArch;
  function measure() {
    lastTitle = lastArch = undefined;
    if (!metrics || !glyphs.length) return;
    curveWidth = Math.max(1, title.offsetWidth);
    curveHeight = Math.max(1, title.offsetHeight);
    outerFraction = window.StandMobile?.active ? .6 : .2;
    const style = getComputedStyle(glyphs[0]);
    const tracking = parseFloat(style.letterSpacing) || 0;
    metrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    let prefix = "";
    let prior = 0;
    advanceCenters = glyphs.map((glyph, i) => {
      prefix += glyph.textContent;
      const end = metrics.measureText(prefix).width + tracking * (i + 1);
      const center = prior + (end - prior - tracking) / 2;
      prior = end;
      return center;
    });
    titleWidth = prior - tracking;
    glyphHeight = glyphs[0].offsetHeight;
    widths = glyphs.map(glyph => {
      const halfway = (glyph.offsetWidth - tracking) / 2;
      glyph.style.transformOrigin = `${halfway}px ${glyphHeight}px`;
      return halfway;
    });
  }

  function progressBetween(start, end, position) {
    const a = Math.round(start);
    const b = Math.round(end);
    return clamp((position - a) / (b - a || 1));
  }

  function placeLetters(progress) {
    if (!advanceCenters.length) return;
    const height = curveHeight;
    const span = (1 + 2 * outerFraction) * curveWidth;
    const bend = 1.5 * (1 + progress);
    const baselineGap = Math.max(18, height * .1);
    // For y = vertex + k*x²/2, arc distance from the centre is
    // (q*sqrt(1+q²)+asinh(q))/(2*k), q=k*x. Invert it per visible glyph
    // instead of rebuilding a 240-segment length table on every sample.
    const k = 2*height*bend/(span*span);
    const vertex = height*(.75-bend*.25);
    glyphs.forEach((glyph, index) => {
      const offset = advanceCenters[index] - titleWidth / 2;
      const radius = Math.abs(offset) / (titleWidth / 2 || 1);
      const reveal = reduced.matches ? 1 : 1 - (1 - clamp((progress - .2 - radius * .14) / .16)) ** 3;
      const converge = Math.sign(offset) * (1 - reveal) * Math.min(glyphHeight * .9, Math.abs(offset) * .5);
      const opacity = String(Math.round(reveal*1000)/1000);
      if (glyph.style.opacity !== opacity) glyph.style.opacity = opacity;
      if (reveal === 0) return;
      const d = (offset-converge)*k;
      let q = d / Math.sqrt(1+.5*Math.abs(d));
      for (let j=0;j<3;j++) {
        const length = Math.sqrt(1+q*q);
        q += (2*d-q*length-Math.asinh(q))/(2*length);
      }
      const horizontal = q/k;
      const tangentX = 1/Math.sqrt(1+q*q);
      const gap = baselineGap + glyphHeight + (1-reveal)*glyphHeight*.35;
      const x = curveWidth/2 + horizontal - q*tangentX*gap - widths[index];
      const y = vertex + .5*q*horizontal + tangentX*gap - glyphHeight;
      const rotation = Math.atan(q)*180/Math.PI;
      glyph.style.transform = "translate("+x.toFixed(1)+"px,"+y.toFixed(1)+"px) rotate("+rotation.toFixed(2)+"deg)";
    });
  }

  function render(y = scrollY, boxes, vh = innerHeight) {
    const top = boxes ? boxes[0].top : title.getBoundingClientRect().top + y;
    const photoTop = boxes ? boxes[1].top : rise.getBoundingClientRect().top + y;
    const titleProgress = reduced.matches ? 1 : progressBetween(top - vh, top + curveHeight, y);
    const archProgress = reduced.matches ? 1 : progressBetween(photoTop - .92 * vh, photoTop - .22 * vh, y);
    if (lastTitle !== titleProgress) {
      lastTitle = titleProgress;
      dome.style.transform = "scaleY("+((1+titleProgress)/2).toFixed(5)+")";
      placeLetters(titleProgress);
    }
    if (lastArch !== archProgress) {
      lastArch = archProgress;
      if (window.StandMobile?.active) {
        arch.style.transform = "scale("+(.86+.14*archProgress).toFixed(5)+")";
        zoom.style.transform = "scale("+(1.12-.12*archProgress).toFixed(5)+")";
      } else {
        arch.style.transform = zoom.style.transform = "";
        rise.style.setProperty("--progress",archProgress.toFixed(4));
      }
    }
  }

  document.fonts.ready.then(() => { measure(); render(); });
  if (window.ResizeObserver) new ResizeObserver(() => { measure(); render(); }).observe(title);
  onScroll(render, title, rise);
  if (!window.IntersectionObserver) return;

  const lamp = section.querySelector(".explore__lamp");
  const light = lamp.firstElementChild;
  const wall = section.querySelector(".explore__wall");
  const lampAvailable = matchMedia("(min-width:1024px) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  let visible = false;
  let pointer = null;
  let lightPosition = null;
  let lastScroll = scrollY;
  let textureShift = 0;
  let lampFrame = 0;

  function lightFrame() {
    lampFrame = 0;
    if (!visible || !lampAvailable.matches) return;
    const box = lamp.getBoundingClientRect();
    const photo = arch.getBoundingClientRect();
    const insidePhoto = pointer && pointer.x >= photo.left && pointer.x <= photo.right && pointer.y >= photo.top && pointer.y <= photo.bottom;
    const insideLamp = pointer && pointer.y >= box.top && pointer.y <= box.bottom;
    const delta = scrollY - lastScroll;
    lastScroll = scrollY;
    textureShift += delta * (Math.abs(box.top) < 1 ? .5 : .25);
    light.style.backgroundPosition = `0 ${(-textureShift % 1228.8).toFixed(1)}px`;
    if (!insideLamp || insidePhoto) {
      lightPosition = null;
      light.style.setProperty("--light-x", "-50%");
      light.style.setProperty("--light-y", "-50%");
      return;
    }

    const x = pointer.x - box.left;
    const y = pointer.y - box.top;
    lightPosition ??= { x, y };
    lightPosition.x += (x - lightPosition.x) * .12;
    lightPosition.y += (y - lightPosition.y) * .12;
    light.style.setProperty("--light-x", `${lightPosition.x.toFixed(1)}px`);
    light.style.setProperty("--light-y", `${lightPosition.y.toFixed(1)}px`);
    if (Math.hypot(x - lightPosition.x, y - lightPosition.y) > .05) scheduleLight();
  }

  function scheduleLight() {
    if (!lampFrame && visible && lampAvailable.matches) lampFrame = requestAnimationFrame(lightFrame);
  }

  function enableLamp() {
    lamp.toggleAttribute("data-fallback-active", lampAvailable.matches);
    lastScroll = scrollY;
    scheduleLight();
  }

  lampAvailable.addEventListener("change", enableLamp);
  enableLamp();
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastScroll = scrollY;
    scheduleLight();
  }).observe(wall);
  window.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    pointer = { x:event.clientX, y:event.clientY };
    scheduleLight();
  }, { passive:true });
  document.documentElement.addEventListener("mouseleave", () => { pointer = null; scheduleLight(); });
  window.addEventListener("scroll", scheduleLight, { passive:true });
})();

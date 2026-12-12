/* This file is first in the defer queue. The mobile journey must be usable
   while the desktop animation libraries are still in flight. */
(() => {
  const mobile = matchMedia("(max-width:767.98px), (max-width:999.98px) and (max-height:539.98px) and (pointer:coarse)");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const all = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const clamp = (x, max = 1) => Math.min(max, Math.max(0, x));
  const ease = t => 1 - (1 - clamp(t)) ** 3;
  const tx = n => "translate3d(" + n.toFixed(4) + "%,0,0)";
  const ty = n => "translate3d(0," + n.toFixed(4) + "%,0)";
  const scale = n => "scale(" + n.toFixed(4) + ")";
  const sx = n => "scaleX(" + n.toFixed(4) + ")";
  const active = {passive:true};
  // Freeze the native small and large viewport units once per width.
  // Safari's toolbar can change innerHeight while the finger is moving.
  let lockedWidth = 0;
  function lockViewport() {
    if (!mobile.matches) {
      if (!lockedWidth) return;
      lockedWidth = 0;
      for (const unit of ["svh","lvh","vh"]) root.style.removeProperty("--eda-"+unit);
      return;
    }
    const w = innerWidth;
    if (w === lockedWidth) return;
    lockedWidth = w;
    const probe = document.createElement("i");
    probe.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;width:100svh;height:100lvh";
    document.body.appendChild(probe);
    const box = probe.getBoundingClientRect();
    probe.remove();
    const small = (box.width || innerHeight)/100 + "px";
    const large = (box.height || innerHeight)/100 + "px";
    root.style.setProperty("--eda-svh",small);
    root.style.setProperty("--eda-lvh",large);
    root.style.setProperty("--eda-vh",large);
  }

  const backgrounds = [];
  let controller, routesReady = false, previousY = 0;
  window.StandMobile = {
    query:mobile,
    get active() { return !!controller; },
    settle() { if (controller) controller.settle(); },
    routesReady() { routesReady = true; },
    observe(targets, render) {
      backgrounds.push({targets,render});
      if (controller) controller.refresh();
    }
  };

  // With scripts still downloading (or unavailable), a format link should
  // open its existing service template. Normal navigation takes over later.
  function fallbackRoute() {
    if (routesReady || !mobile.matches) return;
    const hash = location.hash.slice(1);
    const template = all("template[data-route]").find(t => t.dataset.route === hash);
    const home = $("#home"), service = $("#service");
    if (template) {
      if (service.hidden) previousY = window.scrollY;
      service.replaceChildren(template.content.cloneNode(true));
      service.hidden = false;
      home.setAttribute("inert","");
      window.scrollTo(0,0);
    } else if (!service.hidden) {
      service.hidden = true;
      service.replaceChildren();
      home.removeAttribute("inert");
      const target = document.getElementById(hash);
      if (target && hash !== "formats") target.scrollIntoView();
      else window.scrollTo(0,previousY);
      if (controller) controller.settle();
    }
  }

  function build(quiet) {
    const home = $("#home"), day = $(".screen-day"), intro = $(".day-intro");
    const stage = $(".hero-live__stage"), hero = $(".hero-live__pin");
    const facade = $(".facade-zone"), facadeImage = $(".scene__photo");
    const finale = $(".outro"), dome = $(".outro__dome"), zone = $(".outro__zone");
    const mark = $(".outro__mark"), cardHeader = $(".day-card__heading");
    const card = $(".day-card"), arc = $(".day-card__arc"), glyphs = Array.from(arc.children);
    const posterFrame = $(".day-card__video"), poster = $(".day-card__poster");
    const copy = all(".day-card__pair [data-card-fade], .day-card__text");
    const reels = $(".day-reels"), pin = $(".day-reels__pin");
    const track = $(".day-reels__track"), night = $(".day-night__column");
    const chapters = all(".day-stories__rail > .day-panel:not(.day-full)");
    const panels = chapters.concat(Array.from(night.children));
    const nightTitle = $(".day-night__text");
    const steps = panels.length - 1;
    const labelIndex = $("[data-frame-index]"), line = $(".day-reels__line span");
    const end = $(".day-end"), logo = $(".day-end__logo"), sink = $(".day-end__sink");
    const curtain = $(".curtain"), windowBox = $(".frame",curtain);
    const layers = all(".layer",windowBox), photos = all(".layer__drift",windowBox);
    const sinkImage = $("img",sink), curtainImages = photos.map(photo => $("img",photo));
    const titles = all(".titles h2",curtain), numbers = all(".count__active i",curtain);
    const routes = all("template[data-route]").map(t => "#" + t.dataset.route);
    const bar = $(".progress span",curtain), cta = $(".format-action a",curtain);
    const fullLink = $(".hit",curtain);
    const cleanup = [];
    if (!quiet) {
      const images = all(".day-reels img, .curtain .layer img");
      for (const img of images) img.draggable = false;
      cleanup.push(() => images.forEach(img => img.removeAttribute("draggable")));
    }
    const originals = all(".hero-live__stage, .scene__photo, .outro__dome, .outro__mark, .day-card__heading, .day-card, .day-card__arc span, .day-card__video, .day-card__poster, [data-card-fade], .day-card__text, .day-reels__track, .day-night__text, .day-reels__line span, .day-reels .day-shot__inner, .day-night__shot img, .day-reels .script, .day-end__logo, .day-end__sink, .formats__gallery .media, .formats__tile--right, .curtain .layer, .curtain .layer__drift, .curtain .progress span")
      .map(node => [node,node.getAttribute("style")]);
    function listen(target,name,fn) {
      target.addEventListener(name,fn,active);
      cleanup.push(() => target.removeEventListener(name,fn));
    }
    function split(el) {
      if (quiet) return [];
      const label = el.textContent;
      const spans = Array.from(label, char => {
        const part = document.createElement("span");
        part.style.display = "inline-block";
        part.setAttribute("aria-hidden","true");
        part.textContent = char;
        return part;
      });
      el.setAttribute("aria-label",label);
      el.replaceChildren(...spans);
      cleanup.push(() => { el.textContent = label; el.removeAttribute("aria-label"); });
      return spans;
    }
    const rows = all(".formats__row[data-row]").map(row => ({
      gallery:$(".formats__gallery",row), main:$(".formats__tile--left .media",row),
      detail:$(".formats__tile--right",row), inset:$(".formats__tile--right .media",row),
      label:$(".formats__mobile h3",row), letters:split($(".formats__mobile h3",row))
    }));
    const shots = panels.map((panel,i) => ({
      pictures:all("img",panel),
      items:all(i < chapters.length ? ".day-shot__inner" : "img",panel)
    }));
    const labels = chapters.concat($(".day-night")).slice(1).map(panel => {
      const letters = split($(".day-pair .display",panel));
      const middle = (letters.length-1)/2;
      // Opposite letters have identical centre-out timing. Update only the
      // pairs currently moving, leaving the hidden and settled ones alone.
      const pairs = [];
      letters.forEach((letter,j) => {
        const rank = Math.floor(Math.abs(j-middle));
        if (!pairs[rank]) pairs[rank] = {
          delay:.22*rank/Math.max(1,Math.floor(middle)), nodes:[]
        };
        pairs[rank].nodes.push(letter);
      });
      return {script:$(".day-pair .script",panel), pairs};
    });
    const panelOffsets = [];
    let titleOffset;
    let viewport, width, reelTop, travel, endTop, curtainTop, height, introTop, sectors;
    let currentFrame = -1, currentFormat = -1, lastReel, lastCurtain, lastCard, lastEnd;
    let raf = 0, lastPosition, scrollEpoch = 0;
    let heroTop, heroTravel, facadeTop, facadeHeight, facadeWidth;
    let zoneTop, zoneHeight, finaleTop, ctaCenter, curveAtLink, curtainEnd;
    let lastHero, lastFacade, lastDome, lastMark;
    let resizeNeeded = false, ready = false;
    const prepared = new Set();
    let preparedFrame = -1, preparedCurtain = false;

    function prepare(img) {
      if (prepared.has(img)) return;
      prepared.add(img);
      // WebKit can block a scroll frame when explicitly decoding a large photo.
      img.decoding = "async";
      img.loading = "eager";
    }
    // Only the first three frames. One cover crop per idle slot; scrolling
    // continues to move the original wrappers, never a drawing surface.
    function prepareStrip() {
      const images = shots.slice(0,3).flatMap(shot => shot.pictures);
      let jobs = [], timer = 0, idle = 0, batchWidth = 0, pixels = 0;
      function release(job) {
        const {img,canvas} = job;
        if (!canvas) return;
        img.parentElement.classList.remove("has-crop");
        canvas.remove();
        pixels -= canvas.width*canvas.height;
        canvas.width = canvas.height = 0;
        job.canvas = null;
      }
      function clear() {
        clearTimeout(timer);
        if (idle) cancelIdleCallback(idle);
        jobs.forEach(release);
        jobs = [];
        timer = idle = batchWidth = pixels = 0;
      }
      function crop(job) {
        const {img,w,h} = job;
        const sw = img.naturalWidth, sh = img.naturalHeight;
        if (!sw || !sh || !w || !h) return;
        // Limit to the source pixels inside the visible crop, 1.4 MP each
        // and at most 24 MiB of RGBA pixels for all six surfaces together.
        const cover = Math.min(sw/w,sh/h);
        const density = Math.min(3,devicePixelRatio || 1,cover);
        const cw = Math.floor(w*density), ch = Math.floor(h*density);
        // Keep the original image instead of stretching a low-budget crop.
        if (Math.min(cw,ch) < 48 || cw*ch > Math.min(1400000,6*1024*1024-pixels)) return;
        const canvas = job.canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        pixels += canvas.width*canvas.height;
        try {
          const ctx = canvas.getContext("2d",{alpha:false});
          if (!ctx) return release(job);
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img,(sw-w*cover)/2,(sh-h*cover)/2,w*cover,h*cover,0,0,canvas.width,canvas.height);
          if (ctx.isContextLost?.()) return release(job);
          canvas.setAttribute("aria-hidden","true");
          canvas.addEventListener("contextlost",() => release(job),{once:true});
          img.before(canvas);
          img.parentElement.classList.add("has-crop");
        } catch { release(job); }
      }
      function schedule() {
        if (timer || idle || document.hidden || !jobs.some(j => !j.done && j.img.complete)) return;
        // A reversal can return to the same scrollY within one idle slot.
        const epoch = scrollEpoch;
        const run = () => {
          idle = 0;
          if (document.hidden) return;
          const job = jobs.find(j => !j.done && j.img.complete);
          if (job && epoch === scrollEpoch && root.dataset.phase === "idle") {
            job.done = true;
            crop(job);
          }
          schedule();
        };
        timer = setTimeout(() => {
          timer = 0;
          if (window.requestIdleCallback && window.cancelIdleCallback) idle = requestIdleCallback(run);
          else run();
        },64);
      }
      images.forEach(img => { listen(img,"load",schedule); prepare(img); });
      listen(window,"load",refresh);
      if (window.ResizeObserver) {
        const observer = new ResizeObserver(entries => {
          if (entries.some(({target,contentRect}) => {
            const job = jobs.find(j => j.img.parentElement === target);
            return !job || job.w !== Math.round(contentRect.width) || job.h !== Math.round(contentRect.height);
          })) refresh();
        });
        images.forEach(img => observer.observe(img.parentElement));
        cleanup.push(() => observer.disconnect());
      }
      listen(window,"pagehide",clear);
      listen(document,"visibilitychange",() => document.hidden ? clear() : refresh());
      cleanup.push(clear);
      return () => {
        if (document.hidden) return;
        // Read layout boxes only at measurement time. Ignore pre-stylesheet
        // placeholders and transforms from the page entrance animation.
        const next = images.map(img => ({
          img,w:img.parentElement.offsetWidth,h:img.parentElement.offsetHeight
        }));
        if (batchWidth === width && next.every(({w,h},i) => jobs[i]?.w === w && jobs[i]?.h === h)) return;
        clear();
        if (next.some(({w,h}) => Math.min(w,h) < 40) ||
            Math.abs(next[0].h-viewport) > 1 ||
            Math.abs(next[1].h+next[2].h+4-viewport) > 2 ||
            Math.abs(next[4].h+next[5].h+4-viewport) > 2) return;
        jobs = next;
        batchWidth = width;
        schedule();
      };
    }
    const sizeStrip = quiet ? null : prepareStrip();

    function measure(y) {
      // Only stable layout measurements here. A Safari toolbar resize does
      // not move the stops or recalculate the letters.
      const top = node => node.getBoundingClientRect().top + y;
      viewport = pin.offsetHeight || innerHeight;
      width = window.innerWidth;
      heroTop = top(hero);
      heroTravel = Math.max(1,hero.offsetHeight-viewport);
      facadeTop = top(facade);
      facadeHeight = facade.offsetHeight;
      facadeWidth = facadeImage.offsetWidth || width;
      reelTop = top(reels);
      travel = Math.max(1,reels.offsetHeight - pin.offsetHeight);
      endTop = top(end);
      curtainTop = top(curtain);
      height = windowBox.offsetHeight || viewport;
      curtainEnd = curtainTop + curtain.offsetHeight;
      introTop = top(intro) + card.offsetTop;
      zoneTop = top(zone);
      zoneHeight = zone.offsetHeight;
      finaleTop = top(finale);
      // The SVG is M0 .75 Q.5 -.75 1 .75. Precompute its height at the
      // link's centre, so no hit testing or layout reads occur during scroll.
      const bounds = cta.getBoundingClientRect(), curve = dome.getBoundingClientRect();
      ctaCenter = bounds.top + bounds.height*.5 - windowBox.getBoundingClientRect().top;
      const x = (bounds.left + bounds.width*.5 - curve.left) / (curve.width || width);
      curveAtLink = 3*(x-.5)*(x-.5);
      const introHeight = intro.offsetHeight + "px";
      const w = card.clientWidth;
      const radius = w * .385;
      const half = glyphs.map(el =>
        Math.atan2(el.offsetWidth * .5 + w * .004, Math.max(1, radius - el.offsetHeight / 2)));
      const span = half.reduce((v,n) => v + n*2, 0);
      const fit = Math.min(1, 1.84 / (span || 1));
      let angle = -span / 2;
      sectors = half.map(value => {
        angle += value;
        const center = angle * fit;
        angle += value;
        return {center,fit,radius,w};
      });
      rows.forEach(row => {
        row.top = top(row.gallery);
        row.height = row.gallery.offsetHeight;
        row.labelTop = top(row.label);
        row.last = row.typed = undefined;
      });
      for (const scene of backgrounds) {
        scene.boxes = scene.targets.map(node => {
          const start = top(node);
          return {top:start, bottom:start+node.offsetHeight};
        });
        scene.active = true;
      }
      sizeStrip?.();
      if (card.style.getPropertyValue("--arch-height") !== w*.5 + "px")
        card.style.setProperty("--arch-height",w*.5 + "px");
      if (day.style.getPropertyValue("--intro-height") !== introHeight)
        day.style.setProperty("--intro-height",introHeight);
      lastCard = lastReel = lastCurtain = lastEnd = undefined;
      shots.forEach(s => { s.last = undefined; });
      labels.forEach(label => { label.last = undefined; });
      lastHero = lastFacade = lastDome = lastMark = lastPosition = undefined;
      ready = w > 0 && span > 0;
      resizeNeeded = false;
    }

    function drawOpening(y) {
      if (quiet) return;
      const travel = clamp((y-heroTop)/heroTravel);
      if (lastHero !== travel) {
        stage.style.transform = travel ? ty(-10*travel) : "";
        lastHero = travel;
      }
      // Match the existing facade opening over the last 38.889% of entry.
      const progress = clamp(((y+viewport-facadeTop)/facadeHeight-.61111)/.38889);
      if (lastFacade === progress) return;
      lastFacade = progress;
      let a = 0, b = 1;
      for (let i=0; i<10; i++) {
        const t = (a+b)/2;
        const x = 3*t*(1-t)*(.45+.1*t)+t*t*t;
        if (x < progress) a=t; else b=t;
      }
      const t = (progress === 0 || progress === 1) ? progress : (a+b)/2;
      const remaining = 1-t*t*(3-2*t);
      const shift = (facadeWidth*.56 - width/2)*remaining;
      facadeImage.style.transform = remaining ? "translate3d("+shift.toFixed(2)+"px,0,0) " +
        scale(1-(1-width/facadeWidth)*remaining) : "none";
    }

    function drawFinale(y) {
      const curve = quiet ? 1 : .5+.5*clamp((y+viewport-zoneTop)/(viewport+zoneHeight));
      if (lastDome !== curve) {
        dome.style.transform = "scaleY("+curve.toFixed(5)+")";
        lastDome = curve;
      }
      const logo = quiet ? 1 : clamp((y+viewport-finaleTop)/(.4*viewport));
      if (lastMark !== logo) {
        mark.style.transform = logo < 1 ? scale(.92+.08*logo) : "";
        mark.style.opacity = (.76+.24*logo).toFixed(3);
        lastMark = logo;
      }
      const pinned = Math.min(Math.max(curtainTop-y,0),curtainEnd-y-height);
      const center = pinned + ctaCenter;
      const cover = zoneTop-y+zoneHeight*(.75 + curve*(curveAtLink-.75));
      const obscured = center < 0 || center > height || center >= cover;
      const tab = obscured ? -1 : 0;
      if (cta.tabIndex !== tab) cta.tabIndex = tab;
      if (obscured && document.activeElement === cta) cta.blur();
    }

    function drawCard(y) {
      if (!ready) return;
      const p = quiet ? 1 : clamp((y - introTop + .96*viewport) / (.72*viewport));
      if (p === lastCard) return;
      lastCard = p;
      const shape = p < .5 ? 2*p*p : 1 - 2*(1-p)*(1-p);
      const fan = ease((p-.095)/.9);
      card.style.transform = scale(.62 + shape*.38);
      cardHeader.style.borderTopLeftRadius = cardHeader.style.borderTopRightRadius = (shape*sectors[0].w/2) + "px";
      // Centre and projected character width grow together, keeping each
      // letter in its own angular sector, including during reverse motion.
      glyphs.forEach((glyph,i) => {
        const {center,fit,radius,w} = sectors[i];
        const angle = center * fan;
        const x = Math.sin(angle)*radius, top = w*.5 - Math.cos(angle)*radius;
        const t = ease((p - .095 - .063*Math.abs(i - 3)) / .3);
        glyph.style.opacity = t.toFixed(3);
        glyph.style.transform = "translate(-50%,-50%) translate(" + x.toFixed(2) + "px," +
          top.toFixed(2) + "px) rotate(" + angle.toFixed(5) + "rad) " + scale(fit*fan);
      });
      card.classList.add("has-arc");
      const aperture = .54 + .46*shape, zoom = 1.25 - .25*shape;
      posterFrame.style.transform = sx(aperture);
      poster.style.transform = "scale(" + (zoom / aperture).toFixed(4) + "," + zoom.toFixed(4) + ")";
      copy.forEach((node,i) => { node.style.opacity = clamp((p-.4-.08*i)/.39).toFixed(3); });
    }

    function drawFormats(y) {
      if (quiet) return;
      rows.forEach(row => {
        const t = clamp((y + viewport - row.top)/(viewport+row.height));
        if (row.last !== t) {
          row.last = t;
          const drift = t*14 - 7;
          row.main.style.transform = ty(drift);
          row.inset.style.transform = ty(-drift);
          row.detail.style.transform = ty(-2*drift);
        }
        const u = clamp((y + viewport*.99 - row.labelTop)/(.28*viewport));
        if (row.typed === u) return;
        row.typed = u;
        row.letters.forEach((char,i) => {
          const value = ease((u*(.64+.027*(row.letters.length-1))-.027*i)/.64);
          char.style.opacity = value.toFixed(3);
          char.style.transform = value === 1 ? "" : ty(54*(1-value));
        });
      });
    }

    let reelButtons, formatButtons;
    function navigation(container, name, jump) {
      const nav = document.createElement("div");
      nav.className = "still-controls";
      const buttons = [-1,1].map((dir,index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = dir < 0 ? "←" : "→";
        button.setAttribute("aria-label",(dir < 0 ? "Предыдущий " : "Следующий ") + name);
        listen(button,"click",() => jump(dir));
        nav.append(button);
        return button;
      });
      container.append(nav);
      cleanup.push(() => nav.remove());
      return (index,last) => {
        buttons[0].disabled = index <= 0;
        buttons[1].disabled = index >= last;
      };
    }
    function frameNumber(n) {
      const i = clamp(Math.round(n),steps);
      if (currentFrame === i) return;
      currentFrame = i;
      labelIndex.firstChild.data = String(i+1).padStart(2,"0");
      if (reelButtons) reelButtons(i,steps);
    }
    function drawReels(y) {
      const t = clamp((y-reelTop)*steps/travel,steps);
      if (quiet || t === lastReel) return;
      lastReel = t;
      frameNumber(t);
      track.style.transform = tx(-100*t);
      const offset = Math.max(0,t-chapters.length);
      if (titleOffset !== offset) {
        titleOffset = offset;
        nightTitle.style.transform = tx(100*offset);
      }
      line.style.transform = sx((1+t)/(1+steps));
      shots.forEach((shot,i) => {
        const offset = clamp((t-i+1)/2)*10-5;
        if (shot.last === offset) return;
        shot.last = offset;
        const transform = tx(offset);
        for (const node of shot.items) node.style.transform = transform;
      });
      labels.forEach((label,i) => {
        const u = clamp((t-i-.25)/.7);
        if (u === label.last) return;
        label.last = u;
        for (const pair of label.pairs) {
          const value = ease((u*.7-pair.delay)/.4);
          if (pair.value === value) continue;
          pair.value = value;
          const opacity = value.toFixed(3);
          const transform = value === 0 || value >= 1 ? "" : ty(32*(1-value));
          for (const letter of pair.nodes) {
            if (pair.opacity !== opacity) letter.style.opacity = opacity;
            if (pair.transform !== transform) letter.style.transform = transform;
          }
          pair.opacity = opacity;
          pair.transform = transform;
        }
        const mask = u >= 1 ? "none" : "circle(" + (160*ease(u)).toFixed(2) + "% at 0% 80%)";
        if (label.mask !== mask) {
          label.script.style.clipPath = mask;
          label.mask = mask;
        }
      });
    }
    function drawEnd(y) {
      if (quiet) return;
      const t = clamp((y-endTop)/viewport+.8,1.8);
      if (t === lastEnd) return;
      lastEnd = t;
      const u = clamp(t/.6);
      logo.style.opacity = (.8+.2*u).toFixed(3);
      logo.style.transform = scale(.92+.08*u);
      sink.style.transform = ty(20*clamp(t-.8));
    }
    function choose(i) {
      if (currentFormat === i) return;
      currentFormat = i;
      titles.forEach((label,j) => {
        label.classList.toggle("is-active",i===j);
        numbers[j].classList.toggle("is-active",i===j);
        label.setAttribute("aria-hidden",i === j ? "false" : "true");
      });
      cta.setAttribute("href",routes[i]);
      fullLink.setAttribute("href",routes[i]);
      cta.setAttribute("aria-label","Подробнее — " + titles[i].textContent);
      if (formatButtons) formatButtons(i,layers.length-1);
    }
    function drawCurtain(y) {
      const range = layers.length-1;
      const p = clamp((y-curtainTop)/height+1,range+1)-1;
      if (lastCurtain === p) return;
      lastCurtain = p;
      const t = Math.max(0,p);
      const index = clamp(Math.floor(t+.65),range);
      choose(index);
      bar.style.transform = sx(t/range);
      layers.forEach((layer,i) => {
        if (quiet) {
          layer.style.visibility = i === index ? "visible" : "hidden";
          return;
        }
        // Keep the crop and photograph in place at either boundary, even
        // just outside the pin. No surface teardown during a reversal.
        const position = Math.min(1,Math.max(-1,t-i));
        const phase = i === 0 ? Math.min(1,p) : position;
        if (panelOffsets[i] === phase) return;
        panelOffsets[i] = phase;
        const incoming = Math.max(0,-position), outgoing = Math.max(0,position);
        // Opposing transforms move the crop boundary a full screen but the
        // photograph itself only 4–8%. Keep a subpixel overlap at the join.
        const edge = incoming*100 - outgoing*99.8;
        const drift = 4*incoming - (i === 0 ? 8 : 4)*outgoing + (i===0 ? 4*clamp(p+1) : 0);
        layer.style.transform = ty(edge);
        photos[i].style.transform = ty(drift - edge/1.2);
      });
    }

    function draw(y) {
      if (lastPosition === y && !quiet) return;
      lastPosition = y;
      drawOpening(y);
      for (const scene of backgrounds) {
        if (!scene.boxes) continue;
        const visible = scene.boxes.some(b => b.bottom > y-220 && b.top < y+viewport+220);
        if (visible || scene.active) scene.render(y,scene.boxes,viewport);
        scene.active = visible;
      }
      drawCard(y);
      drawFormats(y);
      drawReels(y);
      drawEnd(y);
      drawCurtain(y);
      drawFinale(y);
      // Stage the next three panels before a fast flick reaches them.
      // Shared image URLs can use the bytes already fetched for Formats.
      if (y >= reelTop - 2.5*viewport && y < endTop + viewport) {
        const i = quiet ? currentFrame : Math.floor(clamp((y-reelTop)*steps/travel,steps));
        if (preparedFrame !== i) {
          preparedFrame = i;
          for (let k=Math.max(0,i-1); k<=Math.min(steps,i+3); k++) shots[k].pictures.forEach(prepare);
          if (i >= steps-3) prepare(sinkImage);
        }
      }
      if (!preparedCurtain && y >= curtainTop-3*viewport) {
        preparedCurtain = true;
        curtainImages.forEach(prepare);
      }
    }

    // Scroll is already delivered at a rendering opportunity. Do not start a
    // second clock, tween between positions, or keep drawing after a stop.
    function onScroll() {
      scrollEpoch++;
      if (!home.hasAttribute("inert")) draw(window.scrollY);
    }
    function settle() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      const y = window.scrollY;
      if (root.dataset.phase === "idle" && resizeNeeded) measure(y);
      draw(y);
    }
    function refresh() {
      resizeNeeded = true;
      if (!raf) raf = requestAnimationFrame(settle);
    }
    function onResize() {
      if (width === innerWidth) return;
      lockViewport();
      refresh();
    }
    function dispose() {
      cancelAnimationFrame(raf);
      cleanup.reverse().forEach(fn => fn());
      originals.forEach(([node,value]) => {
        if (value === null) node.removeAttribute("style");
        else node.setAttribute("style",value);
      });
      day.style.removeProperty("--intro-height");
      card.classList.remove("has-arc");
      curtain.classList.remove("is-driven");
      reels.classList.remove("is-snap");
      reels.classList.add("is-tracking");
      track.scrollLeft = 0;
      cta.removeAttribute("tabindex");
    }

    try {
      curtain.classList.add("is-driven");
      reels.classList.toggle("is-tracking",!quiet);
      reels.classList.toggle("is-snap",quiet);
      if (quiet) {
        reelButtons = navigation(pin,"кадр",dir => {
          track.scrollLeft = clamp(currentFrame+dir,steps)*track.clientWidth;
        });
        formatButtons = navigation(windowBox,"формат",dir => {
          window.scrollTo(0,Math.round(curtainTop + height*clamp(currentFormat+dir,layers.length-1)));
        });
        const updateSnap = () => {
          const t = track.scrollLeft/Math.max(1,track.clientWidth);
          frameNumber(t);
          line.style.transform = sx((1+currentFrame)/(steps+1));
          if (ready) onScroll();
        };
        listen(track,"scroll",updateSnap);
        updateSnap();
      }
      resizeNeeded = true;
      settle();
      listen(window,"scroll",onScroll);
      listen(window,"resize",onResize);
      listen(window,"pageshow",event => { if (event.persisted) refresh(); });
      if (document.fonts && document.fonts.ready) {
        let alive = true;
        document.fonts.ready.then(() => { if (alive) refresh(); });
        cleanup.push(() => { alive = false; });
      }
      if (typeof ResizeObserver === "function") {
        // Observe actual page content, never the active viewport or toolbar.
        let prior = home.offsetHeight;
        const observer = new ResizeObserver(entries => {
          const value = Math.round(entries[0].contentRect.height);
          if (value === prior || !value) return;
          prior = value;
          refresh();
        });
        observer.observe(home);
        cleanup.push(() => observer.disconnect());
      }
      return {settle,dispose,refresh};
    } catch (error) {
      dispose();
      throw error;
    }
  }

  function configure() {
    if (controller) controller.dispose();
    controller = null;
    if (mobile.matches) window.StandDesktop?.release();
    lockViewport();
    if (mobile.matches) controller = build(reduced.matches);
  }
  for (const media of [mobile,reduced]) {
    if (media.addEventListener) media.addEventListener("change",configure);
    else media.addListener(configure);
  }
  window.addEventListener("hashchange", fallbackRoute);
  configure();
  fallbackRoute();
})();

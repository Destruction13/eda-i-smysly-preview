/* This file is first in the defer queue. The mobile journey must be usable
   while the desktop animation libraries are still in flight. */
(() => {
  const mobile = matchMedia("(max-width:767.98px)");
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
  const backgrounds = [];
  let controller, routesReady = false, previousY = 0;
  window.StandMobile = {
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
    const card = $(".day-card"), arc = $(".day-card__arc"), glyphs = Array.from(arc.children);
    const posterFrame = $(".day-card__video"), poster = $(".day-card__poster");
    const copy = all(".day-card__pair [data-card-fade], .day-card__text");
    const reels = $(".day-reels"), pin = $(".day-reels__pin");
    const track = $(".day-reels__track"), night = $(".day-night__column");
    const chapters = all(".day-stories__rail > .day-panel:not(.day-full)");
    const panels = chapters.concat(Array.from(night.children));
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
    const originals = all(".day-card, .day-card__arc span, .day-card__video, .day-card__poster, [data-card-fade], .day-card__text, .day-reels__track, .day-night__column, .day-reels__line span, .day-reels .day-shot__inner, .day-night__shot img, .day-reels .script, .day-end__logo, .day-end__sink, .formats__gallery .media, .formats__tile--right, .curtain .layer, .curtain .layer__drift, .curtain .progress span")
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
    const labels = chapters.concat($(".day-night")).slice(1).map(panel => ({
      script:$(".day-pair .script",panel), letters:split($(".day-pair .display",panel))
    }));
    let viewport, width, reelTop, travel, endTop, curtainTop, height, introTop, sectors;
    let currentFrame = -1, currentFormat = -1, lastReel, lastCurtain, lastCard, lastEnd;
    let raf = 0, lastTime = 0, lastPosition, position, movedAt = 0;
    let resizeNeeded = false, ready = false;
    const prepared = new Set();
    let preparedFrame = -1, preparedCurtain = false, holdTo = 0, lastCTA = -Infinity;

    function prepare(img) {
      if (prepared.has(img)) return;
      prepared.add(img);
      // WebKit can block a scroll frame when explicitly decoding a large photo.
      img.decoding = "async";
      img.loading = "eager";
    }
    function measure(y) {
      // Only stable layout measurements here. A Safari toolbar resize does
      // not move the stops or recalculate the letters.
      const top = node => node.getBoundingClientRect().top + y;
      viewport = pin.offsetHeight || innerHeight;
      width = window.innerWidth;
      reelTop = top(reels);
      travel = Math.max(1,reels.offsetHeight - pin.offsetHeight);
      endTop = top(end);
      curtainTop = top(curtain);
      height = windowBox.offsetHeight || viewport;
      introTop = top(intro) + card.offsetTop;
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
      if (day.style.getPropertyValue("--intro-height") !== introHeight)
        day.style.setProperty("--intro-height",introHeight);
      lastCard = lastReel = lastCurtain = lastEnd = undefined;
      shots.forEach(s => { s.last = undefined; });
      labels.forEach(label => { label.last = undefined; });
      lastCTA = -Infinity;
      ready = w > 0 && span > 0;
      resizeNeeded = false;
    }

    function drawCard(y) {
      if (!ready) return;
      const p = quiet ? 1 : clamp((y - introTop + .96*viewport) / (.72*viewport));
      if (p === lastCard) return;
      lastCard = p;
      const shape = p < .5 ? 2*p*p : 1 - 2*(1-p)*(1-p);
      const fan = ease((p-.095)/.9);
      card.style.transform = scale(.62 + shape*.38);
      card.style.borderTopLeftRadius = card.style.borderTopRightRadius = (shape*sectors[0].w/2) + "px";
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
          char.style.transform = ty(54*(1-value));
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
      track.style.transform = tx(-100*Math.min(t,chapters.length));
      night.style.transform = tx(-100*Math.max(0,t-chapters.length));
      line.style.transform = sx((1+t)/(1+steps));
      shots.forEach((shot,i) => {
        const offset = clamp((t-i+1)/2)*10-5;
        if (shot.last === offset) return;
        shot.last = offset;
        const transform = Math.abs(t-i) >= 1 ? "" : tx(offset);
        shot.items.forEach(node => { node.style.transform = transform; });
      });
      labels.forEach((label,i) => {
        const u = clamp((t-i-.25)/.7);
        if (u === label.last) return;
        label.last = u;
        const middle = (label.letters.length - 1)/2;
        label.letters.forEach((letter,j) => {
          const delay = .22*(Math.abs(j-middle)-middle%1)/Math.max(1,Math.floor(middle));
          const value = ease((u*.7-delay)/.4);
          letter.style.opacity = value.toFixed(3);
          letter.style.transform = value >= 1 ? "" : ty(32*(1-value));
        });
        label.script.style.clipPath = u >= 1 ? "none" : "circle(" + (160*ease(u)).toFixed(2) + "% at 0% 80%)";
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
        const incoming = clamp(i-t);
        const outgoing = clamp(t-i);
        const visible = quiet ? i === index : incoming < 1 && outgoing < 1;
        if (!visible) {
          if (layer.style.visibility !== "hidden") {
            layer.style.visibility = "hidden";
            layer.style.transform = photos[i].style.transform = "";
          }
          return;
        }
        // Opposing transforms move the crop boundary a full screen but the
        // photograph itself only 4–8%. Keep a subpixel overlap at the join.
        const edge = incoming*100 - outgoing*99.8;
        const drift = 4*incoming - (i === 0 ? 8 : 4)*outgoing + (i===0 ? 4*clamp(p+1) : 0);
        layer.style.transform = quiet ? "" : ty(edge);
        photos[i].style.transform = quiet ? "" : ty(drift - edge/1.2);
        if (layer.style.visibility !== "visible") layer.style.visibility = "visible";
      });
    }

    function draw(y, eased) {
      for (const scene of backgrounds) {
        if (!scene.boxes) continue;
        const visible = scene.boxes.some(b => b.bottom > y-220 && b.top < y+viewport+220);
        if (visible || scene.active) scene.render(y,scene.boxes,viewport);
        scene.active = visible;
      }
      drawCard(y);
      drawFormats(eased);
      drawReels(eased);
      drawEnd(y);
      drawCurtain(eased);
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
      if (lastCTA === y) return;
      lastCTA = y;
      // Only test the actual SVG cut-out during its short overlap.
      const offset = y-curtainTop;
      let obscured = offset < -.18*viewport || offset > 2*height+.35*viewport;
      if (offset > 2*height+.01*viewport && !obscured) {
        const rect = cta.getBoundingClientRect();
        const target = document.elementFromPoint(rect.x + rect.width*.5,rect.y + rect.height*.5);
        obscured = !!(target && target.closest(".outro"));
      }
      const tab = obscured ? -1 : 0;
      if (cta.tabIndex !== tab) cta.tabIndex = tab;
      if (obscured && document.activeElement === cta) cta.blur();
    }

    function queue() {
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function tick(now) {
      raf = 0;
      const y = window.scrollY;
      if (resizeNeeded && root.dataset.phase === "idle") {
        measure(y);
        position = lastPosition = y;
      }
      const dt = lastTime ? Math.min(64,Math.max(1,now-lastTime)) : 16;
      const delta = y-lastPosition;
      if (delta) movedAt = now;
      // Only the moving art follows with a short time-based response. Scroll
      // position, gestures, keyboard and anchor handling remain native.
      if (quiet || Math.abs(delta) > .95*viewport || now-movedAt > 198) {
        position = y;
        holdTo = 0;
      } else {
        // On a reversal, stop advancing in the old direction while the
        // finger catches up. If it stops there, finish at the real stop.
        if (delta) holdTo = delta*(y-position) < 0 ? now+32 : 0;
        if (now >= holdTo) {
          position += (y-position)*(1-Math.exp(-dt/49));
          if (Math.abs(position-y) < .24) position = y;
        }
      }
      lastPosition = y;
      draw(y,position);
      if (!quiet && (position !== y || now-movedAt <= 210)) {
        lastTime = now;
        queue();
      } else lastTime = 0;
    }
    function settle() {
      const y = window.scrollY;
      if (root.dataset.phase === "idle") measure(y);
      position = lastPosition = y;
      lastTime = holdTo = 0;
      draw(y,y);
    }
    function refresh() {
      resizeNeeded = true;
      queue();
    }
    function afterReturn() { refresh(); }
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
          queue();
        };
        listen(track,"scroll",updateSnap);
        updateSnap();
      }
      settle();
      listen(window,"scroll",queue);
      listen(window,"touchmove",queue);
      listen(window,"touchend",queue);
      listen(window,"resize",() => { if (width !== window.innerWidth) refresh(); else queue(); });
      listen(window,"orientationchange",refresh);
      listen(window,"load",refresh);
      listen(window,"pageshow",afterReturn);
      listen(document,"visibilitychange",afterReturn);
      if (document.fonts && document.fonts.ready) {
        let alive = true;
        document.fonts.ready.then(() => { if (alive) refresh(); });
        cleanup.push(() => { alive = false; });
      }
      if (typeof ResizeObserver === "function") {
        const observer = new ResizeObserver(refresh);
        [home,card,pin,reels,windowBox].forEach(node => observer.observe(node));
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

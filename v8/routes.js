(() => {
  if (!window.gsap || !window.SplitText || !window.CustomEase) return;
  const page = document.getElementById('page');
  const home = document.getElementById('home');
  const service = document.getElementById('service');
  const contacts = document.getElementById('contact-details');
  const cover = document.querySelector('.transition-cover');
  const dim = document.querySelector('.transition-dim');
  const root = document.documentElement;
  const title = document.title;
  const templates = new Map([...document.querySelectorAll('template[data-route]')]
    .map(t=>[t.dataset.route,t]));
  let wheel, curtain;
  const events = new AbortController();
  const options = {signal:events.signal};
  StandDesktop.mount(() => {
    wheel = mountWheel();
    curtain = mountCurtain();
    const removeOutro = mountOutro();
    return () => {
      wheel.dispose();
      curtain.dispose();
      removeOutro();
      wheel = curtain = null;
    };
  });

  function settleScene() {
    if (window.StandMobile?.active) StandMobile.settle();
    else curtain?.settle();
  }
  const anchors = new Map([...home.querySelectorAll('section[id], address[id]')].map(e=>[e.id,e]));
  const positions = new Map();
  let active, intro, timer, transition, anchorFrame, returnTo;
  let entryKey = 0;
  let nextKey = 0;

  // A line keeps its own visual centre, including for variable-width Cyrillic.
  function serviceIntro() {
    const heading = service.querySelector('h1');
    const label = service.querySelector('.service-kicker');
    const lead = service.querySelector('.service-lead');
    const cta = service.querySelector('.service-cta');
    let shown = false;
    let letters;
    const split = SplitText.create(heading,{
      type:'lines,chars',tag:'span',linesClass:'service-title-line',autoSplit:true,
      onSplit(parts) {
        const font = parseFloat(getComputedStyle(heading).fontSize);
        letters = gsap.timeline({paused:true,delay:.1});
        parts.lines.forEach((line,lineNo) => {
          const chars = parts.chars.filter(c=>line.contains(c));
          if (!chars.length) return;
          const boxes = chars.map(c=>c.getBoundingClientRect());
          const left = Math.min(...boxes.map(b=>b.left));
          const right = Math.max(...boxes.map(b=>b.right));
          const half = (right - left) / 2 || 1;
          chars.forEach((c,i) => {
            const distance = boxes[i].left + boxes[i].width/2 - left - half;
            const x = -Math.sign(distance) * Math.min(.63*font, Math.abs(distance)/2);
            letters.fromTo(c,{opacity:0,x,y:.245*font},
              {opacity:1,x:0,y:0,duration:1,ease:'power2.out'},
              .1*lineNo + .85*Math.abs(distance)/half);
          });
        });
        if (shown) letters.progress(1);
        return letters;
      }
    });
    const text = gsap.timeline({paused:true});
    [label,lead,cta].forEach((el,i) => text.fromTo(el,{opacity:0,y:24},
      {opacity:1,y:0,duration:.9,ease:'power3.out'},[.1,.3,.4][i]));
    let entry, exit, disposed = false;
    function observeHeading() {
      // The service page moves up from below. Start the letter delay when
      // the heading enters the inset viewport, independently of the page.
      entry = new IntersectionObserver(records => {
        if (disposed || shown) return;
        for (const record of records) {
          const box = record.boundingClientRect;
          if (!record.isIntersecting && box.top >= 0 && box.right > 0) continue;
          shown = true;
          letters?.restart(true);
          break;
        }
      }, {rootMargin:'0px 0px -100px 0px',threshold:0});
      // Crossing the trigger line in reverse should not hide readable
      // letters. Only reset once the entire heading has left the viewport.
      exit = new IntersectionObserver(records => {
        if (disposed || !shown) return;
        for (const record of records) {
          if (record.isIntersecting) continue;
          const box = record.boundingClientRect;
          const bottom = record.rootBounds?.bottom ?? innerHeight;
          const right = record.rootBounds?.right ?? innerWidth;
          if (box.top < bottom && box.left < right) continue;
          shown = false;
          letters?.pause(0);
          break;
        }
      }, {threshold:0});
      entry.observe(heading);
      exit.observe(heading);
    }
    return {
      start(){
        if (disposed) return;
        observeHeading();
        text.play();
      },
      dispose(){
        disposed = true;
        entry?.disconnect();
        exit?.disconnect();
        text.revert();
        letters?.kill();
        split.revert();
      }
    };
  }

  function goToY(value) {
    if (Math.abs(window.scrollY-value) > .5) window.scrollTo({top:value,behavior:'instant'});
    if (StandDesktop.active) ScrollTrigger.update();
  }

  function anchorY(route) {
    const section = anchors.get(route);
    if (!section) return 0;
    const top = section.getBoundingClientRect().top + scrollY;
    const limit = document.scrollingElement.scrollHeight - innerHeight;
    return Math.max(0, Math.min(limit, Math.round(top) - 80));
  }

  function cancelJump() {
    cancelAnimationFrame(anchorFrame);
    anchorFrame = 0;
  }
  function jump(y) {
    cancelJump();
    if (reducedMotion.matches) return goToY(y);
    let at = performance.now(), pos = scrollY;
    const frame = now=>{
      const dt = Math.max(0, Math.min(100, now-at));
      at = now;
      pos += (y-pos) * (1 - Math.pow(1-.085,dt*.06));
      if (Math.abs(y-pos) < 1) {
        goToY(y);
        anchorFrame = 0;
        return;
      }
      goToY(pos);
      anchorFrame = requestAnimationFrame(frame);
    };
    anchorFrame = requestAnimationFrame(frame);
  }
  for (const type of ['pointerdown','touchstart','keydown','wheel','resize']) {
    window.addEventListener(type,cancelJump,{capture:true, passive:true,signal:events.signal});
  }

  function refreshScene() {
    if (home.inert || root.dataset.phase !== 'idle') return;
    if (StandDesktop.active) ScrollTrigger.refresh();
    settleScene();
  }

  function render(route, y, animate) {
    intro?.dispose();
    intro = null;
    service.replaceChildren();
    active = route;
    const template = templates.get(active);
    home.inert = !!template;
    service.hidden = !template;
    document.title = template?.dataset.title || title;
    if (template) {
      service.appendChild(template.content.cloneNode(true));
      goToY(y ?? 0);
      if (animate) intro = serviceIntro();
    } else {
      if (StandDesktop.active) ScrollTrigger.refresh();
      goToY(y ?? anchorY(route));
      // Back navigation should show the exact saved frame without interpolating
      // from the service page scroll position.
      for (const trigger of StandDesktop.active ? ScrollTrigger.getAll() : []) {
        const tween = trigger.getTween();
        if (tween) tween.progress(1);
      }
      settleScene();
    }
  }

  function focusDestination() {
    const target = active === 'contact-details' || active === 'contact' ? contacts :
      anchors.get(active) || page;
    target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
  function stopEffects() {
    transition?.kill();
    transition = null;
    cancelAnimationFrame(timer);
    gsap.set([page,dim,cover],{clearProps:'transform,transformOrigin,opacity,visibility,backgroundColor'});
  }
  function finish() {
    stopEffects();
    root.dataset.phase = 'idle';
    page.inert = false;
    focusDestination();
    refreshScene();
  }
  function immediate(route,y) {
    wheel?.stop();
    cancelJump();
    stopEffects();
    root.dataset.phase='static';
    render(route,y,false);
    finish();
  }
  function swap(route,y) {
    push(route,y);
    if (reducedMotion.matches) {
      immediate(route,y);
      return;
    }
    root.dataset.phase = 'revealing';
    gsap.set(dim,{visibility:'hidden'});
    gsap.set(page,{clearProps:'transform,transformOrigin'});
    render(route,y,true);
    gsap.set(page,{y:innerHeight});
    timer = requestAnimationFrame(()=>{
      timer = requestAnimationFrame(()=>{
        transition = gsap.to(page,{
          y:0, duration:.8, ease:'power3.out', delay:templates.has(route) ? .06 : 0,
          onStart:()=>intro?.start(), onComplete:finish
        });
      });
    });
  }
  function push(route,y) {
    entryKey = ++nextKey;
    history.pushState({route,y,returnTo,entryKey},'', '#' + route);
  }
  function remember() {
    positions.set(entryKey,scrollY);
    history.replaceState({route:active,y:scrollY,returnTo,entryKey},'');
  }
  function visit(route, link) {
    if (root.dataset.phase !== 'idle') return;
    wheel?.stop();
    cancelJump();
    const y = window.scrollY;
    if (!home.inert && templates.has(route)) {
      returnTo = link.closest('.curtain, .formats') ? y : undefined;
    }
    remember();
    if (!home.inert && anchors.has(route)) {
      const dest = anchorY(route);
      if (route !== active) push(route,dest);
      active = route;
      focusDestination();
      jump(dest);
      return;
    }
    const dest = route === 'formats' ? returnTo : templates.has(route) ? 0 : undefined;
    if (reducedMotion.matches) {
      swap(route,dest);
      return;
    }
    root.dataset.phase='covering';
    page.inert = true;
    const color = templates.has(route) ? 'var(--green)' : 'var(--dark)';
    gsap.set(page,{transformOrigin:'50% '+(y+innerHeight*.5)+'px'});
    gsap.set(dim,{opacity:0,visibility:'visible'});
    gsap.set(cover,{yPercent:100,visibility:'visible',backgroundColor:color});
    transition = gsap.timeline({onComplete:()=>swap(route,dest)})
      .to(cover,{yPercent:0,duration:.6,ease:'power3.inOut'},0)
      .to([page,dim],{scale:.94,duration:.6,ease:'power3.inOut'},0)
      .to(dim,{opacity:.4,duration:.6,ease:'power2.out'},0);
  }
  function currentRoute() {
    const slug = location.hash.slice(1);
    return templates.has(slug) || anchors.has(slug) ? slug : 'hero';
  }
  function restore(initial) {
    const state = history.state ?? {};
    entryKey = state.entryKey ?? ++nextKey;
    nextKey = Math.max(nextKey,entryKey);
    returnTo = state.returnTo;
    // Mobile is already scrollable before the animation libraries arrive.
    // Keep an early gesture, but retain fragment and history navigation.
    const existing = initial === true && window.StandMobile?.active && !location.hash && scrollY > 0;
    immediate(currentRoute(),existing ? scrollY : positions.get(entryKey) ?? state.y);
    if (!state.entryKey) remember();
    // A native fragment jump may run after popstate even when automatic
    // history restoration is off. Restore the saved stop before painting.
    if (!home.inert && location.hash) {
      const expected = scrollY;
      anchorFrame = requestAnimationFrame(()=>{
        anchorFrame = 0;
        if (scrollY === expected) return;
        goToY(expected);
        settleScene();
      });
    }
  }

  history.scrollRestoration = 'manual';
  window.addEventListener('scroll',()=>{
    if (root.dataset.phase === 'idle') positions.set(entryKey,scrollY);
  },{passive:true,signal:events.signal});
  document.addEventListener('click',e=>{
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const link = e.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('download') || link.target) return;
    const route = link.hash.slice(1);
    if (!templates.has(route) && !anchors.has(route)) return;
    e.preventDefault();
    if (link.tabIndex < 0 && link.closest('.format-action')) return;
    visit(route, link);
  },options);
  window.addEventListener('popstate',restore,options);
  window.addEventListener('pagehide',()=>{
    wheel?.stop();
    if (root.dataset.phase !== 'idle') restore();
    else remember();
  },options);
  window.addEventListener('pageshow',e=>{
    if (e.persisted) refreshScene();
  },options);
  reducedMotion.addEventListener('change',()=>{
    cancelJump();
    if (root.dataset.phase !== 'idle' || home.inert) immediate(active,scrollY);
  },options);
  const initialAnchor = anchors.has(currentRoute()) && !history.state && location.hash;
  restore(true);
  window.StandMobile?.routesReady();
  const originalY = scrollY;
  const initialEntry = entryKey;
  document.fonts.ready.then(()=>{
    refreshScene();
    if (initialAnchor && entryKey === initialEntry && Math.abs(scrollY-originalY) <= 1) {
      goToY(anchorY(active));
      settleScene();
    }
  });
  let refreshFrame;
  const refreshLayout = ()=>{
    if (!StandDesktop.active) return;
    cancelAnimationFrame(refreshFrame);
    refreshFrame = requestAnimationFrame(refreshScene);
  };
  // Changes in text and section height shift the following scenes without a viewport resize.
  if (window.ResizeObserver) new ResizeObserver(refreshLayout).observe(home);
})();

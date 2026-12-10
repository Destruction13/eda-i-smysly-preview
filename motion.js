(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hasAnimation = typeof Element.prototype.animate === 'function';
  const hero = document.querySelector('[data-hero-slider]');
  const reveal = document.querySelector('[data-reveal-art]');
  let updateHeroPreference = () => {};
  let updateHeroVisibility = () => {};

  if (hero) {
    const slides = [...hero.querySelectorAll('[data-hero-slide]')];
    const caption = hero.querySelector('[data-hero-caption]');
    const count = hero.querySelector('[data-hero-count]');
    const toggle = hero.querySelector('[data-hero-toggle]');
    const segments = [...hero.querySelectorAll('[data-hero-progress] > i')];
    for (const segment of segments) segment.append(document.createElement('b'));
    const interval = 5200;
    let active = 0;
    let remaining = interval;
    let started = 0;
    let timer = 0;
    let fill = null;
    let transitions = [];
    let paused = reduced.matches;
    let visible = true;
    let hover = false;
    let touchStart = null;

    function stopClock() {
      if (timer) remaining = Math.max(0, remaining - (performance.now() - started));
      clearTimeout(timer);
      timer = 0;
      fill?.pause();
    }

    function syncClock() {
      stopClock();
      const label = paused ? 'Включить автосмену' : 'Приостановить автосмену';
      if (toggle) {
        toggle.setAttribute('aria-label', label);
        toggle.title = label;
        toggle.dataset.paused = String(paused);
        const text = toggle.querySelector('[data-hero-toggle-label]');
        if (text) text.textContent = paused ? 'Пуск' : 'Пауза';
        else if (!toggle.children.length) toggle.textContent = paused ? 'Пуск' : 'Пауза';
        const icon = toggle.querySelector('[aria-hidden]');
        if (icon) icon.textContent = paused ? '▶' : 'Ⅱ';
      }
      if (paused || !visible || document.hidden || hover || slides.length < 2) return;
      started = performance.now();
      if (fill) { fill.currentTime = interval - remaining; fill.play(); }
      timer = setTimeout(() => {
        timer = 0;
        if (document.hidden || !visible || performance.now() - started - remaining > 650) {
          remaining = interval;
          syncClock();
        } else change(1,false);
      }, remaining);
    }

    function showIndex() {
      slides.forEach((slide, i) => {
        slide.classList.toggle('is-active', i === active);
        slide.setAttribute('aria-hidden', String(i !== active));
      });
      if (count) count.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      if (caption) caption.textContent = slides[active].dataset.label || '';
      hero.dataset.heroIndex = String(active + 1);
      segments.forEach((segment, i) => {
        segment.classList.toggle('is-current', i === active);
        segment.classList.toggle('is-complete', i < active);
      });
      fill?.cancel();
      const bar = segments[active]?.firstElementChild;
      fill = hasAnimation && bar ? bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],
        {duration: interval, easing:'linear', fill:'both'}) : null;
      fill?.pause();
    }

    function settle() {
      for (const action of transitions) { action.onfinish = null; action.cancel(); }
      transitions = [];
      for (const slide of slides) slide.classList.remove('is-leaving');
    }

    function change(step, manual) {
      if (slides.length < 2) return;
      stopClock();
      settle();
      const last = slides[active];
      if (manual) paused = true;
      active = (active + step + slides.length) % slides.length;
      showIndex();
      if (hasAnimation && !reduced.matches) {
        last.classList.add('is-leaving');
        const reverse = step < 0;
        const closed = reverse ? 'polygon(-20% 0,-12% 0,0% 100%,-20% 100%)'
          : 'polygon(100% 0,120% 0,120% 100%,112% 100%)';
        const open = reverse ? 'polygon(-20% 0,100% 0,112% 100%,-20% 100%)'
          : 'polygon(-12% 0,120% 0,120% 100%,0% 100%)';
        const timing = {duration: 740, easing:'cubic-bezier(.58,.04,.16,1)', fill:'both'};
        const curtain = slides[active].animate([
          {clipPath:closed,transform:'translateX(' + (reverse ? -7 : 7) + '%) scale(1.055)'},
          {clipPath:open,transform:'translateX(0) scale(1)'}
        ], timing);
        const retreat = last.animate([{transform:'translateX(0) scale(1)'},
          {transform:'translateX(' + (reverse ? 3 : -3) + '%) scale(1.065)'}],timing);
        transitions = [curtain,retreat];
        if (caption) transitions.push(caption.animate([
          {clipPath:'inset(0 0 85% 0)',transform:'translateY(4px)'},
          {clipPath:'inset(0 0 0% 0)',transform:'translateY(0)'}
        ],{duration:270,easing:'ease-out'}));
        curtain.onfinish = settle;
      }
      remaining = interval;
      syncClock();
    }

    if (slides.length) {
      hero.dataset.carouselReady = '';
      showIndex();
      hero.querySelector('[data-hero-prev]')?.addEventListener('click', () => change(-1,true));
      hero.querySelector('[data-hero-next]')?.addEventListener('click', () => change(1,true));
      toggle?.addEventListener('click', () => { paused = !paused; hover = false; syncClock(); });
      hero.addEventListener('keydown', event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
          event.preventDefault();
          change(event.key === 'ArrowRight' ? 1 : -1,true);
        }
      });
      hero.addEventListener('focusin', event => {
        if (event.target.matches(':focus-visible') && event.target !== toggle) { paused = true; syncClock(); }
      });
      for (const control of hero.querySelectorAll('button')) {
        control.addEventListener('pointerenter', event => {
          if (event.pointerType === 'mouse') { hover = true; syncClock(); }
        });
        control.addEventListener('pointerleave', () => { hover = false; syncClock(); });
      }
      hero.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' || !event.isPrimary || event.target.closest('button,a')) return;
        touchStart = {id:event.pointerId,x:event.clientX,y:event.clientY};
      }, {passive:true});
      hero.addEventListener('pointerup', event => {
        if (!touchStart || touchStart.id !== event.pointerId) return;
        const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
        touchStart = null;
        if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.4) change(dx < 0 ? 1 : -1,true);
      }, {passive:true});
      hero.addEventListener('pointercancel', () => { touchStart = null; });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => { visible = entries[0].intersectionRatio >= .2; syncClock(); },
          {threshold:[0,.2]}).observe(hero);
      }
      updateHeroPreference = () => { if (reduced.matches) { paused = true; settle(); } syncClock(); };
      updateHeroVisibility = syncClock;
      document.addEventListener('visibilitychange',syncClock);
      document.addEventListener('freeze',stopClock);
      document.addEventListener('resume',syncClock);
      window.addEventListener('pagehide',stopClock);
      syncClock();
    }
  }

  let nearReveal = Boolean(reveal);
  let frame = 0;
  function drawReveal() {
    frame = 0;
    if (!nearReveal || !reveal || reduced.matches) return;
    const top = reveal.getBoundingClientRect().top;
    const height = document.documentElement.clientHeight;
    const amount = Math.max(0,Math.min(1,(top / height - .065) / .86));
    reveal.style.clipPath = 'inset(' + (3 * amount).toFixed(2) + '% ' + (24 * amount).toFixed(2) + '%)';
  }
  function requestReveal() {
    if (nearReveal && !frame && !reduced.matches) frame = requestAnimationFrame(drawReveal);
  }
  if (reveal && 'IntersectionObserver' in window) {
    new IntersectionObserver(entries => { nearReveal = entries[0].isIntersecting; requestReveal(); },
      {rootMargin:'180px 0px'}).observe(reveal);
  }

  const directory = new URL('.',location.href).href;
  const key = 'editorial-cover:' + directory;
  const namePrefix = key + '|';
  const pathname = url => new URL(url, location.href).pathname.split('/').pop() || 'index.html';
  const page = pathname(location.href);
  const isGallery = file => file === 'gallery.html' || file === 'index.html';
  const caseId = file => /^case-(0[1-3])\.html$/.exec(file)?.[1];
  let flight = null;
  let departing = null;

  function box(element) {
    if (!element?.isConnected) return null;
    const {x,y,width,height} = element.getBoundingClientRect();
    return width && height && x < innerWidth && x+width > 0 && y < innerHeight && y+height > 0 ?
      {x,y,width,height} : null;
  }
  function saveTransfer(value) {
    const serial = JSON.stringify(value);
    try { sessionStorage.setItem(key,serial); } catch {}
    if (!window.name || window.name.startsWith(namePrefix)) window.name = namePrefix + serial;
  }
  function takeTransfer() {
    let serial = '';
    try { serial = sessionStorage.getItem(key) || ''; sessionStorage.removeItem(key); } catch {}
    if (window.name.startsWith(namePrefix)) { serial ||= window.name.slice(namePrefix.length); window.name = ''; }
    try { return JSON.parse(serial); } catch { return null; }
  }
  function stopFlight() {
    if (!flight) return;
    const {layer, animation, destination, visibility} = flight;
    flight = null;
    animation.onfinish = null; animation.cancel();
    destination.style.visibility = visibility;
    layer.remove();
  }
  document.addEventListener('click',event => {
    const link = event.target.closest('a[href]');
    if (!link || link.target || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const dest = new URL(link.href);
    if (new URL('.',dest).href !== directory) return;
    const id = caseId(pathname(dest.href));
    const card = link.closest('[data-case-link]');
    if (card && id && isGallery(page)) departing = {to:pathname(dest.href),id,element:card.querySelector('[data-cover]')};
  },true);
  window.addEventListener('pagehide', () => {
    const id = caseId(page);
    const outgoing = departing || (id && {to:null,id,element:document.querySelector('[data-case-cover]')});
    const rect = outgoing && box(flight?.layer || outgoing.element);
    if (rect && !reduced.matches) saveTransfer({from:page,to:outgoing.to,id:outgoing.id,rect,time:Date.now()});
    departing = null;
    stopFlight();
    cancelAnimationFrame(frame); frame = 0;
  });
  function receive() {
    const data = takeTransfer();
    if (!data || reduced.matches || !hasAnimation || Date.now()-data.time>12000) return;
    const open = isGallery(data.from) && data.to === page && caseId(page) === data.id;
    const back = caseId(data.from) === data.id && isGallery(page);
    if (!open && !back) return;
    const destination = open ? document.querySelector('[data-case-cover]') :
      document.querySelector('[data-case-link="' + data.id + '"] [data-cover]');
    const end = box(destination), start = data.rect;
    if (!end || !start || ![start.x,start.y,start.width,start.height].every(Number.isFinite)) return;
    const layer = document.createElement('div');
    layer.className = 'editorial-cover-flight';
    layer.setAttribute('aria-hidden','true');
    Object.assign(layer.style,{left:end.x+'px',top:end.y+'px',width:end.width+'px',height:end.height+'px'});
    const artwork = destination.cloneNode(true);
    artwork.removeAttribute('data-case-cover'); artwork.removeAttribute('data-cover');
    artwork.removeAttribute('id'); artwork.setAttribute('data-flight-art','');
    layer.append(artwork); document.body.append(layer);
    const visibility = destination.style.visibility;
    destination.style.visibility = 'hidden';
    const scale = start.width / end.width;
    const animation = layer.animate([
      {transform:'translate('+ (start.x-end.x) +'px,'+(start.y-end.y)+'px) scale('+scale+')',height:start.height/scale+'px'},
      {transform:'translate(0,0) scale(1)',height:end.height+'px'}
    ], {duration:open?530:410,easing:'cubic-bezier(.26,.65,.23,1)',fill:'both'});
    flight = {layer,animation,destination,visibility,x:scrollX,y:scrollY};
    animation.onfinish = stopFlight;
  }
  document.addEventListener('editorial:page-ready', receive);
  window.addEventListener('pageshow', () => { updateHeroVisibility(); requestReveal(); requestAnimationFrame(receive); });
  window.addEventListener('scroll', () => {
    if (flight && (Math.abs(flight.x-scrollX)>2 || Math.abs(flight.y-scrollY)>2)) stopFlight();
    requestReveal();
  }, {passive:true});
  window.addEventListener('resize', () => { stopFlight(); requestReveal(); }, {passive:true});
  function preferenceChanged() {
    updateHeroPreference(); stopFlight();
    if (reduced.matches) reveal?.style.removeProperty('clip-path'); else requestReveal();
  }
  if (reduced.addEventListener) reduced.addEventListener('change',preferenceChanged);
  else reduced.addListener(preferenceChanged);
  drawReveal();
})();

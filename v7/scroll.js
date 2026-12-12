/* ScrollTrigger starts a global ticker and viewport refresh handlers on
   registration. Keep it off a phone entirely, including touch landscape. */
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
window.StandDesktop = (() => {
  const breakpoint = window.StandMobile?.query || matchMedia("(max-width:767.98px)");
  const setups = [], cleanups = [];
  let loading = false, mounted = false, disabled = false;
  function mount(setup) {
    setups.push(setup);
    if (mounted) cleanups.push(setup());
  }
  function release() {
    mounted = false;
    while (cleanups.length) cleanups.pop()?.();
    if (window.ScrollTrigger && !disabled) {
      ScrollTrigger.disable(true,true);
      disabled = true;
    }
  }
  function sync() {
    if (breakpoint.matches) return release();
    if (loading || mounted || !window.gsap || !window.SplitText || !window.CustomEase) return;
    if (!window.ScrollTrigger) {
      loading = true;
      const script = document.createElement("script");
      script.src = "vendor/gsap-3.15.0/ScrollTrigger.min.js";
      script.onload = () => {
        loading = false;
        if (!window.ScrollTrigger) return;
        gsap.registerPlugin(ScrollTrigger);
        ScrollTrigger.config({ignoreMobileResize:true});
        sync();
      };
      script.onerror = () => { loading = false; };
      document.head.appendChild(script);
      return;
    }
    if (disabled) ScrollTrigger.enable();
    disabled = false;
    mounted = true;
    for (const setup of setups) cleanups.push(setup());
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }
  if (window.gsap && window.CustomEase && window.SplitText) {
    gsap.registerPlugin(CustomEase,SplitText);
    gsap.ticker.lagSmoothing(0);
  }
  if (breakpoint.addEventListener) breakpoint.addEventListener("change",sync);
  else breakpoint.addListener(sync);
  sync();
  return {mount,release,get active(){ return mounted; }};
})();

function mountWheel() {
  const events = new AbortController();
  const options = {signal:events.signal, passive:true};
  let position = 0, target = 0, impulse = 0, running = false, bound = 0;

  const touch = matchMedia('(max-width:767.98px) and (hover:none) and (pointer:coarse)');
  let subscribed = false;
  function stop() {
    impulse = 0;
    running = false;
  }
  function suspend() {
    stop();
    if (subscribed) gsap.ticker.remove(advance);
    subscribed = false;
  }
  function syncTicker() {
    if (document.hidden || reducedMotion.matches || touch.matches) {
      suspend();
    } else if (!subscribed) {
      // Keep the frame clock in phase with ScrollTrigger between gestures.
      subscribed = true;
      gsap.ticker.add(advance);
    }
  }
  function advance(time, deltaMs) {
    if (!running) return;
    if (Math.abs(scrollY - position) > 1) {
      stop();
      return;
    }
    const frames = Math.min(deltaMs, 100) * .06;
    const remainder = impulse * Math.pow(.75, frames);
    target = Math.max(0, Math.min(bound, target + (impulse - remainder)));
    impulse = remainder;
    const step = (target - position) * (1 - Math.pow(.90, frames));
    position = step > 0 ? Math.ceil(position + step) : Math.floor(position + step);
    if (Math.abs(step) < .1) stop();
    if (position === scrollY) return;
    window.scrollTo({top:position, behavior:'instant'});
    ScrollTrigger.update();
  }
  function wheel(e) {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) ||
        e.defaultPrevented || !e.cancelable || !subscribed ||
        e.target.closest?.('[data-native-scroll],select,textarea')) return;
    e.preventDefault();
    if (document.documentElement.dataset.phase !== 'idle') return;
    const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const pixels = e.deltaY * factor;
    if (!running || Math.abs(scrollY - position) > 1) {
      position = Math.round(scrollY);
      target = position;
      bound = Math.max(0, document.scrollingElement.scrollHeight - innerHeight);
      impulse = 0;
    }
    if ((target <= 0 && pixels < 0) || (target >= bound && pixels > 0)) return;
    impulse += pixels;
    running = true;
  }
  window.addEventListener('wheel',wheel,{capture:true, passive:false, signal:events.signal});
  for (const event of ['pointerdown','touchstart','resize','keydown']) {
    window.addEventListener(event,stop,options);
  }
  window.addEventListener('pagehide',suspend,options);
  window.addEventListener('pageshow',syncTicker,options);
  reducedMotion.addEventListener('change',syncTicker,options);
  touch.addEventListener('change',syncTicker,options);
  document.addEventListener('visibilitychange',syncTicker,options);
  syncTicker();
  return {stop, dispose(){suspend(); events.abort();}};
}

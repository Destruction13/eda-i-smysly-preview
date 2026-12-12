(() => {
  if (!window.gsap || !window.SplitText || !window.CustomEase) { if (typeof edaOpening !== "undefined") edaOpening?.finish(); return; }
  gsap.registerPlugin(SplitText,CustomEase);
  CustomEase.create('hero-title','.29,.52,.5,1');
  CustomEase.create('hero-fast','.2,.75,.35,1');
  CustomEase.create('hero-zoom','.7,0,.3,1');
  CustomEase.create('hero-out','.16,1,.3,1');

  const section = document.querySelector('.hero-live');
  const get = name => section.querySelector('.hero-live__'+name);
  const pin = get('pin');
  const stage = get('stage');
  const zoom = get('zoom');
  StandDesktop.mount(() => {
    const context = gsap.matchMedia();
    context.add('(prefers-reduced-motion:no-preference)', () => {
      gsap.to(stage, {
        y:()=>-.1*innerHeight, ease:'none',
        scrollTrigger:{trigger:pin,start:'top top',end:'bottom bottom',scrub:true,invalidateOnRefresh:true}
      });
    });
    return () => context.revert();
  });

  // Direct links, history restores and reduced motion keep the final lockup.
  const opening = typeof edaOpening === 'undefined' ? null : edaOpening;
  if (!opening || opening.signal.aborted) return;
  const {signal,finish} = opening;
  const first = opening.mode === 'first';
  const loader = get('loader');
  const veil = get('veil');
  const meter = get('meter');
  const bar = meter.querySelector('i');
  const counter = meter.querySelector('span');
  const mark = get('mark');
  const image = mark.querySelector('.company-logo');
  const quadrants = [...loader.querySelectorAll('rect')];
  const word = get('word');
  const heading = get('name');
  const subtitle = get('subtext');
  const letters = [];
  const label = heading.textContent;
  let sub, sequence, loadingStart, ready = 0, progress = 0;
  const fills = [0,0,0,0];
  const clip = {x:0,y:0,w:.5,h:.5};
  const media = zoom.querySelector('video');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  function cleanup() {
    gsap.ticker.remove(loadFrame);
    sequence?.kill();
    section.removeAttribute('data-aligned');
    image.style.removeProperty('clip-path');
    gsap.set([mark,zoom,word,meter,veil],{clearProps:'transform,opacity,clipPath'});
    gsap.set(letters,{clearProps:'transform'});
    if (sub) gsap.set(sub.chars,{clearProps:'transform,opacity,filter'});
    if (motion.matches) {
      sub?.revert();
      heading.textContent = label;
    }
  }
  signal.addEventListener('abort', cleanup, {once:true});
  motion.addEventListener('change',finish,{signal});
  window.addEventListener('resize',finish,{signal});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) finish();
  },{signal});

  // Keep the masks aligned to the painted PNG rather than its letterbox.
  function setPart(i,fill) {
    const rect = quadrants[i];
    const across = i === 0 || i === 2;
    const x = clip.x + (i % 2)*clip.w;
    const y = clip.y + (i >= 2 ? clip.h : 0) + (i === 1 ? (1-fill)*clip.h : 0);
    rect.setAttribute('x',x);
    rect.setAttribute('y',y);
    rect.setAttribute('width',clip.w*(across ? fill : 1));
    rect.setAttribute('height',clip.h*(across ? 1 : fill));
  }
  function placeMark() {
    const box = image.getBoundingClientRect();
    const ratio = image.getAttribute('width') / image.getAttribute('height');
    const inkWidth = Math.min(box.width,box.height*ratio);
    const inkHeight = inkWidth/ratio;
    clip.w = inkWidth/(2*box.width);
    clip.h = inkHeight/(2*box.height);
    clip.x = .5-clip.w;
    clip.y = .5-clip.h;
    const outer = mark.getBoundingClientRect();
    const target = loader.querySelector('svg').getBoundingClientRect().width;
    gsap.set(mark,first ? {
      x:(innerWidth-outer.width)*.5-outer.left,
      y:(innerHeight-outer.height)*.5-outer.top,
      scale:target/outer.width, force3D:false
    } : {scale:1.12});
    image.style.clipPath = 'url(#hero-mark-parts)';
    section.setAttribute('data-aligned','');
  }

  function reveal() {
    if (signal.aborted || sequence) return;
    gsap.ticker.remove(loadFrame);
    const start = first ? 1 : 0;
    sequence = gsap.timeline({onComplete:finish});
    if (first) {
      // The centre mark is already the actual hero logo. Nothing is swapped.
      sequence.to(meter,{opacity:0,duration:.6,ease:'hero-zoom'},0)
        .to(veil,{opacity:0,duration:1.6,ease:'hero-zoom'},.15);
    } else {
      sequence.to(veil,{opacity:0,duration:.4,ease:'hero-zoom'},0);
    }
    quadrants.forEach((_,i)=>{
      const part = {fill:fills[i]};
      sequence.to(part,{
        fill:1, duration:first ? .8 : 1.1, ease:'hero-out',
        onUpdate:()=>setPart(i,part.fill)
      },first ? 0 : .03+i*.12);
    });
    sequence.call(()=>image.style.removeProperty('clip-path'),[],first ? .8 : 1.49);
    sequence.to(mark,{x:0,y:0,scale:1,duration:1.6,ease:'hero-zoom',force3D:false},start+.03)
      .to(zoom,{scale:1,duration:1.6,ease:'hero-zoom'},start+.03)
      .to(letters,{yPercent:0,rotate:0,duration:1.4,ease:'hero-title',stagger:{each:.08,from:'center'}},start+.9)
      .to(sub.chars,{opacity:1,yPercent:0,filter:'blur(0em)',duration:1.3,ease:'hero-fast',stagger:.04,clearProps:'filter'},start+1.3);
  }

  function loadFrame() {
    const elapsed = Math.min(1,(performance.now()-loadingStart)/700);
    const target = (elapsed + Math.min(elapsed,ready/3))*.5;
    progress += (target-progress)*.15;
    if (target === 1 && progress > .99) progress = 1;
    bar.style.transform = 'scaleX('+progress+')';
    counter.textContent = String(Math.round(100*progress));
    quadrants.forEach((rect,i)=>{
      const part = Math.max(0,Math.min(1,progress*4-i));
      fills[i] += (part-fills[i])*.15;
      setPart(i,fills[i]);
    });
    if (progress === 1 && fills[3] > .85) reveal();
  }

  try {
    heading.replaceChildren(...Array.from(label,char=>{
      if (char === ' ') return document.createTextNode(' ');
      const span = document.createElement('span');
      span.className = 'hero-live__char';
      span.textContent = char;
      letters.push(span);
      return span;
    }));
    sub = SplitText.create(subtitle,{type:'chars',aria:'none'});
    gsap.set(zoom,{scale:1.1});
    gsap.set(word,{clipPath:'inset(-0.5em -0.5em 0% -0.5em)'});
    gsap.set(letters,{yPercent:115,rotate:4});
    gsap.set(sub.chars,{opacity:0,yPercent:30,filter:'blur(0.12em)'});
    placeMark();

    const loaded = document.readyState === 'complete' ? Promise.resolve() :
      new Promise(resolve=>window.addEventListener('load',resolve,{once:true,signal}));
    if (!first) {
      loaded.then(()=>{if (!signal.aborted) requestAnimationFrame(reveal);});
      return;
    }
    const mediaReady = media ? new Promise(resolve=>{
      if (media.readyState >= 3) return resolve();
      const timer = setTimeout(resolve,6000);
      const done = ()=>{clearTimeout(timer);resolve();};
      media.addEventListener('canplaythrough',done,{once:true,signal});
      media.addEventListener('error',done,{once:true,signal});
      signal.addEventListener('abort',done,{once:true});
    }) : image.decode();
    loadingStart = performance.now();
    const settled = ()=>{ready++;};
    for (const resource of [document.fonts.ready,loaded,mediaReady]) {
      resource.then(settled,settled);
    }
    gsap.ticker.add(loadFrame);
  } catch (error) {
    finish();
    console.error(error);
  }
})();

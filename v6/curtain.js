function mountCurtain() {
  const section = document.querySelector('.curtain');
  const pin = section.querySelector('.frame');
  const layers = [...pin.querySelectorAll('.layer')];
  const photos = layers.map(layer => layer.querySelector('.layer__drift'));
  const numbers = [...pin.querySelector('.count__active').children];
  const headings = [...pin.querySelectorAll('.titles h2')];
  const bar = pin.querySelector('.progress span');
  const fullLink = pin.querySelector('.hit');
  const link = pin.querySelector('.format-action a');
  const cursor = pin.querySelector('.cursor');
  const services = [...document.querySelectorAll('template[data-route]')];
  const count = layers.length - 1;
  const events = new AbortController();
  const options = {signal:events.signal, passive:true};
  const media = gsap.matchMedia();
  let active = -1;
  let scene, lift;

  function choose(index) {
    if (active === index) return;
    active = index;
    headings.forEach((title,i) => {
      const current = i === index;
      title.classList.toggle('is-active',current);
      numbers[i].classList.toggle('is-active',current);
      title.setAttribute('aria-hidden',String(!current));
    });
    const destination = '#' + services[index].dataset.route;
    fullLink.setAttribute('href',destination);
    link.setAttribute('href',destination);
    link.setAttribute('aria-label','Подробнее — ' + headings[index].textContent);
  }

  // The curve overlaps the action only as the last panel gives way to the
  // footer. Only hit-test its painted shape while both meet the viewport.
  const zone = document.querySelector(".outro__zone");
  // Desktop reveals this link only when it receives keyboard focus. A
  // clip-path around its unfocused parent would report an empty intersection.
  const cursorMode = matchMedia("(min-width:1024px) and (hover:hover) and (pointer:fine)");
  let linkVisible = false, zoneVisible = false, frameVisible = false, pending = 0;
  function setFocusability(obscured) {
    const next = obscured ? -1 : 0;
    if (link.tabIndex !== next) link.tabIndex = next;
    if (obscured && document.activeElement === link) link.blur();
  }
  function syncAction() {
    pending = 0;
    const rect = link.getBoundingClientRect();
    const x = rect.x + rect.width * .5;
    const y = rect.y + rect.height * .5;
    setFocusability(section.closest("[inert]") || y < 0 || y > innerHeight ||
      !!document.elementFromPoint(x,y)?.closest('.outro'));
  }
  function scheduleAction() {
    if (!pending && (cursorMode.matches ? frameVisible : (linkVisible && zoneVisible))) {
      pending = requestAnimationFrame(syncAction);
    }
  }
  const visible = new IntersectionObserver(records => {
    for (const entry of records) {
      if (entry.target === pin) frameVisible = entry.isIntersecting;
      if (entry.target === link) linkVisible = entry.intersectionRatio >= .5;
      if (entry.target === zone) zoneVisible = entry.isIntersecting;
    }
    if (cursorMode.matches ? frameVisible : (linkVisible && zoneVisible)) scheduleAction();
    else {
      cancelAnimationFrame(pending);
      pending = 0;
      setFocusability(!linkVisible || section.closest("[inert]"));
    }
  },{threshold:[0,.5]});
  visible.observe(pin);
  visible.observe(link);
  visible.observe(zone);
  window.addEventListener('scroll',scheduleAction,options);
  window.addEventListener('resize',scheduleAction,options);
  function point(event) {
    const rect = pin.getBoundingClientRect();
    const x = event.clientX - rect.x;
    const y = event.clientY - rect.y;
    cursor.style.transform = 'translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
    cursor.classList.add('is-active');
  }
  fullLink.addEventListener('pointerenter',point,options);
  fullLink.addEventListener('pointermove',point,options);
  fullLink.addEventListener('pointerleave',()=>cursor.classList.remove('is-active'),options);

  media.add({mobile:'(max-width:767.98px)',animated:'(prefers-reduced-motion:no-preference)',reduced:'(prefers-reduced-motion:reduce)'},({conditions})=>{
    const instant = conditions.reduced;
    const mobile = conditions.mobile && !instant;
    lift = null;
    const update = trigger => {
      const index = Math.min(count, Math.floor(trigger.progress * count + .65));
      choose(index);
      if (instant) {
        layers.forEach((layer,i)=>layer.style.clipPath = i <= index ? 'none' : 'inset(100% 0 0)');
        bar.style.transform = 'scaleX(' + trigger.progress + ')';
      }
    };
    let masks, native;
    // The clipping parent rises one viewport. Its 120%-tall photograph
    // counter-translates that same distance, plus the original 4% parallax.
    const enter = 4 - 100 / 1.2;
    // Clip the outgoing image too, rather than compositing a hidden full
    // picture underneath. A tiny overlap prevents a seam at fractional DPR.
    const edge = 99.8;
    const outgoing = i => edge / 1.2 - (i === 0 ? 8 : 4);
    const first = pin.querySelector(".layer__lift");
    if (mobile) {
      native = StandMotion.linkToView(section, animate => {
        const rise = stops => ({transform:stops.map(y => "translate3d(0," + y + "%,0)")});
        const point = index => "contain " + index*100 + "lvh";
        animate(first,rise([0,4]),"entry 0%","entry 100%");
        animate(layers[0],rise([0,-edge]),point(0),point(1));
        animate(photos[0],rise([0,outgoing(0)]),point(0),point(1));
        for (let i=1;i<=count;i++) {
          const end = point(Math.min(count,i+1));
          animate(layers[i],rise(i < count ? [100,0,-edge] : [100,0]),point(i-1),end);
          animate(photos[i],rise(i < count ? [enter,0,outgoing(i)] : [enter,0]),point(i-1),end);
        }
        animate(bar,{transform:["scaleX(0)","scaleX(1)"]},point(0),point(count));
      });
    }
    if (!instant && !native) {
      lift=gsap.fromTo(first,{y:0,yPercent:0},{
        y:0,yPercent:4,ease:'none',scrollTrigger:{
          trigger:section,start:'top bottom',end:'top top',scrub:mobile || .12
        }
      });
      if (mobile) gsap.set(layers,{yPercent:i=>i ? 100 : 0,force3D:true});
      else gsap.set(layers,{clipPath:i=>i ? 'inset(100% 0% 0% 0%)':'inset(0% 0% 0% 0%)',force3D:true});
      const offset = mobile ? enter : 4;
      gsap.set(photos,{y:0,yPercent:i=>i ? offset : 0,force3D:true});
      masks=gsap.timeline({defaults:{duration:1,ease:'none',immediateRender:false,force3D:mobile || "auto"}});
      for (let i=1;i<=count;i++) {
        if (mobile) {
          masks.fromTo(layers[i],{yPercent:100},{yPercent:0},i-1);
          masks.fromTo(layers[i-1],{yPercent:0},{yPercent:-edge},i-1);
        }
        else masks.fromTo(layers[i],{clipPath:'inset(100% 0% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)'},i-1);
        masks.fromTo(photos[i],{yPercent:offset},{yPercent:0},i-1);
        masks.fromTo(photos[i-1],{yPercent:0},{yPercent:mobile ? outgoing(i-1) : i===1 ? -8 : -4},i-1);
      }
      masks.fromTo(bar,{scaleX:0},{scaleX:1,duration:count},0);
    }
    scene=ScrollTrigger.create({
      trigger:section, start:'top top', end:()=>'+='+pin.offsetHeight*count,
      animation:masks, scrub:instant ? false : mobile || .12,
      onUpdate:update, onRefresh:update, invalidateOnRefresh:true
    });
    update(scene);
    return ()=>{
      native?.();
      if (instant) {
        for (const layer of layers) layer.style.removeProperty('clip-path');
        bar.style.removeProperty('transform');
      }
    };
  });

  function settle() {
    ScrollTrigger.update();
    if (lift?.scrollTrigger) lift.totalProgress(lift.scrollTrigger.progress,true);
    if (scene.animation) scene.animation.totalProgress(scene.progress, true);
    syncAction();
  }
  return {
    settle,
    dispose(){
      events.abort();
      visible.disconnect();
      cancelAnimationFrame(pending);
      media.revert();
      cursor.classList.remove('is-active');
      cursor.style.removeProperty('transform');
    }
  };
}

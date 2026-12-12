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

  // The cut-out of the following section is an SVG. Keep keyboard focus
  // out of the covered action, too, without blocking free pixels above it.
  function syncAction() {
    if (window.StandMobile?.active) return;
    const rect = link.getBoundingClientRect();
    const x = rect.x + rect.width * .5;
    const y = rect.y + rect.height * .5;
    const obscured = section.closest("[inert]") || y < 0 || y > innerHeight ||
      !!document.elementFromPoint(x,y)?.closest('.outro');
    link.tabIndex = obscured ? -1 : 0;
    if (obscured && document.activeElement === link) link.blur();
  }
  window.addEventListener('scroll',syncAction,options);
  window.addEventListener('resize',syncAction,options);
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

  media.add({desktop:'(min-width:768px)',animated:'(prefers-reduced-motion:no-preference)',reduced:'(prefers-reduced-motion:reduce)'},({conditions})=>{
    if (!conditions.desktop && window.StandMobile?.active) return;
    const instant = conditions.reduced;
    const update = trigger => {
      const index = Math.min(count, Math.floor(trigger.progress * count + .65));
      choose(index);
      if (instant) {
        layers.forEach((layer,i)=>layer.style.clipPath = i <= index ? 'none' : 'inset(100% 0 0)');
        bar.style.transform = 'scaleX(' + trigger.progress + ')';
      }
    };
    let masks;
    if (!instant) {
      // The first photograph rises into place before the pinned transition.
      lift=gsap.fromTo(pin.querySelector('.layer__lift'),{y:0,yPercent:0},{
        y:0,yPercent:4,ease:'none',scrollTrigger:{
          trigger:section,start:'top bottom',end:'top top',scrub:.12
        }
      });
      gsap.set(layers,{clipPath:i=>i ? 'inset(100% 0% 0% 0%)':'inset(0% 0% 0% 0%)',force3D:true});
      gsap.set(photos,{y:0,yPercent:i=>i ? 4 : 0,force3D:true});
      masks=gsap.timeline({defaults:{duration:1,ease:'none',immediateRender:false}});
      for (let i=1;i<=count;i++) {
        masks.fromTo(layers[i],{clipPath:'inset(100% 0% 0% 0%)'},{clipPath:'inset(0% 0% 0% 0%)'},i-1);
        masks.fromTo(photos[i],{yPercent:4},{yPercent:0},i-1);
        masks.fromTo(photos[i-1],{yPercent:0},{yPercent:i===1 ? -8 : -4},i-1);
      }
      masks.fromTo(bar,{scaleX:0},{scaleX:1,duration:count},0);
    }
    scene=ScrollTrigger.create({
      trigger:section, start:'top top', end:()=>'+='+pin.offsetHeight*count,
      animation:masks, scrub:instant ? false : .12,
      onUpdate:update, onRefresh:update, invalidateOnRefresh:true
    });
    update(scene);
    return ()=>{
      if (instant) {
        for (const layer of layers) layer.style.removeProperty('clip-path');
        bar.style.removeProperty('transform');
      }
    };
  });

  function settle() {
    if (window.StandMobile?.active) return window.StandMobile.settle();
    ScrollTrigger.update();
    if (lift?.scrollTrigger) lift.totalProgress(lift.scrollTrigger.progress,true);
    if (scene.animation) scene.animation.totalProgress(scene.progress, true);
    syncAction();
  }
  return {
    settle,
    dispose(){
      events.abort();
      media.revert();
      cursor.classList.remove('is-active');
      cursor.style.removeProperty('transform');
    }
  };
}

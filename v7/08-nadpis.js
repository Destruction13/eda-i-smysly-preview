(() => {
  if (!window.gsap || !window.SplitText || !window.CustomEase) return;
  gsap.registerPlugin(SplitText, CustomEase);
  CustomEase.create("rooms-title", ".29,.52,.5,1");
  CustomEase.create("rooms-copy", ".35,.35,0,1");
  const section = document.querySelector(".lettering");
  const serif = section.querySelector(".lettering__serif");
  const script = section.querySelector(".lettering__script");
  const scriptInk = script.firstElementChild;
  const copy = section.querySelector(".lettering__lede");
  const link = section.querySelector(".lettering__link");
  const context = gsap.matchMedia();

  function watch(target, play, reset, finish) {
    let entered = false;
    const enter = new IntersectionObserver(([entry])=>{
      if (window.StandMobile?.active && entry.boundingClientRect.bottom <= 0) {
        entered=true;
        finish();
        return;
      }
      if (!entered && (entry.isIntersecting || entry.boundingClientRect.top < 0)) {entered=true;play();}
    },{rootMargin:"0px 0px -100px 0px"});
    const leave = new IntersectionObserver(([entry])=>{
      if (entered && !entry.isIntersecting && entry.boundingClientRect.top >= (entry.rootBounds?.bottom ?? innerHeight)) {entered=false;reset();}
    });
    enter.observe(target);leave.observe(target);
    return ()=>{enter.disconnect();leave.disconnect();};
  }

  context.add("(prefers-reduced-motion:no-preference)",()=>{
    let serifTimeline, copyTimeline, active = false, copyActive = false;
    const splitTitle = SplitText.create(serif, {type:"lines,chars",linesClass:"reveal-line",autoSplit:true,onSplit(parts){
      serifTimeline=gsap.timeline({paused:true,delay:.03});
      const size=parseFloat(getComputedStyle(serif).fontSize);
      parts.lines.forEach((line,index)=>{
        const glyphs=parts.chars.filter(glyph=>line.contains(glyph));
        if(!glyphs.length)return;
        const left=Math.min(...glyphs.map(glyph=>glyph.offsetLeft));
        const right=Math.max(...glyphs.map(glyph=>glyph.offsetLeft+glyph.offsetWidth));
        const center=(left+right)/2;
        for(const glyph of glyphs){
          const offset=glyph.offsetLeft+glyph.offsetWidth/2-center;
          const x=-Math.sign(offset)*Math.min(.63*size,.5*Math.abs(offset));
          serifTimeline.fromTo(glyph,{opacity:0,x,y:.245*size},{opacity:1,x:0,y:0,duration:1,ease:"power2.out"},.1*index+.85*Math.abs(offset)/((right-left)/2||1));
        }
      });
      if(active)serifTimeline.progress(1);
      return serifTimeline;
    }});
    const calligraphy=gsap.timeline({paused:true,delay:.03,onComplete:()=>gsap.set(scriptInk,{clearProps:"clipPath"})})
      .fromTo(scriptInk,{clipPath:"circle(29.5% at -100% 250%)",scale:1.5,rotate:2,transformOrigin:"0% 75%"},{clipPath:"circle(80% at 50% 50%)",scale:1,rotate:0,duration:1.4,ease:"rooms-title"});
    const splitCopy=SplitText.create(copy,{type:"lines",autoSplit:true,onSplit(parts){
      copyTimeline=gsap.timeline({paused:true,delay:.2}).fromTo(parts.lines,{clipPath:"inset(0% 0% 100% 0%)",y:"1.2em"},{clipPath:"inset(-10% 0% -10% 0%)",y:0,duration:1.5,ease:"rooms-copy",stagger:.075});
      if(copyActive)copyTimeline.progress(1);
      return copyTimeline;
    }});
    const button=gsap.fromTo(link,{opacity:0,y:24},{opacity:1,y:0,duration:.9,delay:.35,ease:"power3.out",paused:true});
    const stops=[
      watch(script,()=>calligraphy.restart(true),()=>calligraphy.pause(0),()=>calligraphy.pause().progress(1)),
      watch(serif,()=>{active=true;serifTimeline?.restart(true);},()=>{active=false;serifTimeline?.pause(0);},
        ()=>{active=true;serifTimeline?.pause().progress(1);}),
      watch(copy,()=>{copyActive=true;copyTimeline?.restart(true);},()=>{copyActive=false;copyTimeline?.pause(0);},
        ()=>{copyActive=true;copyTimeline?.pause().progress(1);}),
      watch(link,()=>button.restart(true),()=>button.pause(0),()=>button.pause().progress(1)),
    ];
    return ()=>{stops.forEach(stop=>stop());splitTitle.revert();splitCopy.revert();};
  });
})();

function mountOutro() {
  gsap.registerPlugin(ScrollTrigger,SplitText,CustomEase);
  CustomEase.create("hosted-cubic",".35,.35,0,1");
  const section = document.querySelector(".outro");
  const zone = section.querySelector(".outro__zone");
  const dome = section.querySelector(".outro__dome");
  const mark = section.querySelector(".outro__mark");
  const copy = section.querySelector(".outro__copy");
  const parts = [...mark.children];
  const context = gsap.matchMedia();

  context.add({mobile:"(max-width:767.98px)",motion:"(prefers-reduced-motion:no-preference)",reduced:"(prefers-reduced-motion:reduce)"},({conditions})=>{
    const scaleDome=progress=>dome.style.setProperty("--dome",((1+progress)/2).toFixed(5));
    // Every quadrant contains the full PNG at the same size. Once revealed,
    // let the first paint across the grid to avoid a seam at fractional pixels.
    const whole = {overflow:"visible",clipPath:"none"};
    const copies = parts.slice(1);
    if(conditions.reduced){
      scaleDome(1);
      gsap.set(parts[0],whole);
      gsap.set(copies,{visibility:"hidden"});
      return;
    }
    ScrollTrigger.create({trigger:zone,start:"top bottom",end:"bottom top",onUpdate:self=>scaleDome(self.progress),onRefresh:self=>scaleDome(self.progress)});

    if (conditions.mobile) {
      // The first PNG occupies the complete mark here. Even before a scroll
      // callback fires, the logo and contact text are painted and readable.
      gsap.fromTo(mark,{scale:.92,opacity:.76},{scale:1,opacity:1,ease:"none",
        scrollTrigger:{trigger:section,start:"top bottom",end:"top 60%",scrub:true}});
      return ()=>dome.style.removeProperty("--dome");
    }

    const entrance=gsap.timeline({paused:true}).fromTo(mark,{scale:.92,opacity:.4},{scale:1,opacity:1,duration:1.8,ease:"hosted-cubic"},0);
    parts.forEach((part,index)=>{
      const start=index===1?"inset(100% 0% 0% 0%)":"inset(0% 100% 0% 0%)";
      entrance.fromTo(part,{clipPath:start},{clipPath:"inset(0% 0% 0% 0%)",duration:1.1,ease:"hosted-cubic"},.15*index);
    });
    // The last mask ends at 1.55 s. Rewinding restores all four masks.
    entrance.set(parts[0],whole,">").set(copies,{visibility:"hidden"},"<");
    let textTimeline;
    let active=false;
    const split=SplitText.create(copy,{type:"lines",tag:"span",autoSplit:true,onSplit(parts){
      textTimeline=gsap.timeline({paused:true,delay:.5}).fromTo(parts.lines,{clipPath:"inset(0% 0% 100% 0%)",y:"3em"},{clipPath:"inset(-10% 0% -10% 0%)",y:0,duration:1.5,ease:"hosted-cubic",stagger:.075});
      if(active)textTimeline.progress(1);
      return textTimeline;
    }});
    function play(){if(active)return;active=true;entrance.restart(true);textTimeline?.restart(true);}
    ScrollTrigger.create({trigger:mark,start:"top 80%",onEnter:play});
    const reset=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting&&entry.boundingClientRect.top>=(entry.rootBounds?.bottom ?? innerHeight)){
        active=false;entrance.pause(0);textTimeline?.pause(0);
      }
    });
    reset.observe(mark);
    return ()=>{reset.disconnect();split.revert();dome.style.removeProperty("--dome");};
  });
  return () => context.revert();
}

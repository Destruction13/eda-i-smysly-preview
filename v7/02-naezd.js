(() => {
  if (!window.gsap || !window.SplitText || !window.CustomEase) return;
  gsap.registerPlugin(SplitText,CustomEase);
  CustomEase.create("sheet-ui",".7,0,.3,1");
  const sheet=document.querySelector(".sheet");
  const header=sheet.querySelector(".sheet__type");
  const heading=header.querySelector("h2");
  const eyebrow=header.querySelector("p");
  const context=gsap.matchMedia();

  StandDesktop.mount(() => {
    const desktop = gsap.matchMedia();
    desktop.add("(min-width:768px) and (prefers-reduced-motion:no-preference)",()=>{
      const shift=()=>-5*Math.min(40,Math.max(20,.02083*innerWidth));
      gsap.fromTo(header,{y:shift},{y:0,ease:"power1.out",scrollTrigger:{trigger:sheet,start:"top bottom",end:"top top",scrub:true,invalidateOnRefresh:true}});
    });
    return () => desktop.revert();
  });
  function phoneHeading() {
    // Split only on actual layout changes. The browser owns playback and
    // returns each glyph to its normal CSS after its entrance.
    let players=[], status="waiting", plan=[], words=[];
    const high=SplitText.create(heading,{type:"lines,chars",linesClass:"sheet-line",autoSplit:true,onSplit(parts){
      const size=parseFloat(getComputedStyle(heading).fontSize);
      plan=parts.lines.flatMap((line,index)=>{
        const glyphs=parts.chars.filter(glyph=>line.contains(glyph));
        const left=Math.min(...glyphs.map(glyph=>glyph.offsetLeft));
        const right=Math.max(...glyphs.map(glyph=>glyph.offsetLeft+glyph.offsetWidth));
        const center=(left+right)/2;
        return glyphs.map(glyph=>{
          const offset=glyph.offsetLeft+glyph.offsetWidth/2-center;
          const x=-Math.sign(offset)*Math.min(.63*size,.5*Math.abs(offset));
          const delay=60+100*index+850*Math.abs(offset)/((right-left)/2||1);
          return {glyph,x,y:.245*size,delay};
        });
      });
    }});
    const low=SplitText.create(eyebrow,{type:"lines,words",autoSplit:true,onSplit(parts){
      words=parts.lines.flatMap((line,i)=>parts.words.filter(w=>line.contains(w)).map(word=>({word,delay:280+40*i})));
    }});
    function stop(visible) {
      status=visible?"visible":"waiting";
      header.style.opacity=visible?"":"0";
      players.forEach(p=>p.cancel());
      players=[];
    }
    function play() {
      status="playing";
      header.style.opacity="";
      players=plan.map(({glyph,x,y,delay})=>glyph.animate([
        {opacity:0,transform:"translate("+x+"px,"+y+"px)"},{opacity:1,transform:"translate(0,0)"}
      ],{delay,duration:1000,easing:"cubic-bezier(.333333,1,.666667,1)",fill:"backwards"}));
      for (const {word,delay} of words) {
        players.push(word.animate({opacity:[0,1]},{delay,duration:1000,easing:"cubic-bezier(.7,0,.3,1)",fill:"backwards"}));
      }
      const batch=players;
      Promise.allSettled(batch.map(p=>p.finished)).then(()=>{ if (batch===players) stop(true); });
    }
    stop(false);
    const start=new IntersectionObserver(records=>{
      for (const entry of records) {
        const {top,bottom}=entry.boundingClientRect;
        if (bottom<=0 || (top<0 && status==="waiting")) stop(true);
        else if (status==="waiting" && entry.isIntersecting && entry.intersectionRatio>=.5) play();
      }
    },{rootMargin:"0px 0px -100px",threshold:[0,.5]});
    const reset=new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting && entry.boundingClientRect.top>=(entry.rootBounds?.bottom ?? innerHeight)) stop(false);
    });
    start.observe(header); reset.observe(header);
    return ()=>{start.disconnect();reset.disconnect();stop(true);high.revert();low.revert();};
  }
  context.add({mobile:window.StandMobile.query.media,motion:"(prefers-reduced-motion:no-preference)"},({conditions})=>{
    if (!conditions.motion || !window.IntersectionObserver) return;
    if (conditions.mobile && typeof header.animate==="function") return phoneHeading();
    let high, low, active=false;
    const headline=SplitText.create(heading,{type:"lines,chars",linesClass:"sheet-line",autoSplit:true,onSplit(parts){
      const size=parseFloat(getComputedStyle(heading).fontSize);
      high=gsap.timeline({paused:true,delay:.06});
      parts.lines.forEach((line,index)=>{
        const glyphs=parts.chars.filter(glyph=>line.contains(glyph));
        if(!glyphs.length)return;
        const left=Math.min(...glyphs.map(glyph=>glyph.offsetLeft));
        const right=Math.max(...glyphs.map(glyph=>glyph.offsetLeft+glyph.offsetWidth));
        const center=(left+right)/2;
        for(const glyph of glyphs){
          const offset=glyph.offsetLeft+glyph.offsetWidth/2-center;
          const x=-Math.sign(offset)*Math.min(.63*size,.5*Math.abs(offset));
          high.fromTo(glyph,{opacity:0,x,y:.245*size},{opacity:1,x:0,y:0,duration:1,ease:"power2.out"},.1*index+.85*Math.abs(offset)/((right-left)/2||1));
        }
      });
      if(active)high.progress(1);
      return high;
    }});
    const descriptor=SplitText.create(eyebrow,{type:"lines,words",autoSplit:true,onSplit(parts){
      low=gsap.timeline({paused:true,delay:.28});
      parts.lines.forEach((line,index)=>low.fromTo(parts.words.filter(word=>line.contains(word)),{opacity:0},{opacity:1,duration:1,ease:"sheet-ui"},.04*index));
      if(active)low.progress(1);
      return low;
    }});
    const forward=new IntersectionObserver(records=>{
      for(const entry of records){
        if(!active&&((entry.isIntersecting&&entry.intersectionRatio>=.5)||entry.boundingClientRect.top<0)){
          active=true;high?.restart(true);low?.restart(true);
        }
      }
    },{rootMargin:"0px 0px -100px",threshold:[0,.25,.5,.75,1]});
    const reverse=new IntersectionObserver(([entry])=>{
      if(active&&!entry.isIntersecting&&entry.boundingClientRect.top>=(entry.rootBounds?.bottom ?? innerHeight)){
        active=false;high?.pause(0);low?.pause(0);
      }
    });
    forward.observe(header);reverse.observe(header);
    return ()=>{forward.disconnect();reverse.disconnect();headline.revert();descriptor.revert();};
  });
})();

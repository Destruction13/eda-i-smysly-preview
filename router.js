(() => {
  "use strict";
  function init() {
    const api=window.FoodInteriors;
    const path=document.body.dataset.route;
    if (!api || !path) return;
    const detail=document.querySelector("[data-detail-view]");
    const toggle=document.querySelector("[data-menu-toggle]");
    const mobile=document.querySelector("[data-site-menu]");
    const header=toggle?.closest("header") || document.querySelector("header");
    const route={path,query:new URLSearchParams(location.search)};

    function save(values) {
      try {history.replaceState({...history.state,...values},"");} catch { /* The current page still works in memory. */ }
    }
    function closeMenus() {
      header?.querySelectorAll("details[open]").forEach(node=>node.open=false);
      if (toggle && mobile) {
        mobile.hidden=true;
        toggle.setAttribute("aria-expanded","false");
      }
    }
    function render() {
      if (detail && path!=="home") detail.innerHTML=api.render(route);
    }
    function focus(node) {
      if (!node) return;
      if (!node.matches("a,button,input,textarea,select,[tabindex]")) node.tabIndex=-1;
      node.focus({preventScroll:true});
    }
    function restoreOrigin(isBack) {
      const saved=history.state?.originCard;
      const explicit=/^#case-0[1-3]$/.test(location.hash) ? location.hash.slice(-2) : "";
      const id=isBack && saved ? saved : explicit;
      if (!/^0[1-3]$/.test(id||"")) return false;
      const card=document.querySelector('[data-case-link="'+id+'"]');
      if (!card || !card.getClientRects().length) return false;
      if (isBack && Number.isFinite(history.state?.y)) window.scrollTo(0,history.state.y);
      else card.scrollIntoView({block:"center"});
      focus(card);
      return true;
    }
    function notify(isBack) {
      const restored=restoreOrigin(isBack);
      document.dispatchEvent(new CustomEvent("editorial:page-ready",{detail:{path,restored}}));
    }
    function refreshBrief() {
      save({brief:{...api.state.brief}});
      render();
      const target=detail.querySelector("[data-brief-form] h2")||detail.querySelector("h1");
      focus(target);target?.scrollIntoView({block:"nearest"});
    }
    if (path==="contact") {
      api.prepareBrief(route.query);
      const saved=history.state?.brief;
      if (saved && typeof saved==="object") {
        for (const key of ["name","reply","comment","event","format","guests","date"]) {
          if (typeof saved[key]==="string") api.state.brief[key]=saved[key];
        }
        if ([1,2,3,4].includes(saved.step)) api.state.brief.step=saved.step;
      }
    }
    if (location.search||path==="contact") render();
    header?.querySelectorAll("a[href]").forEach(link=>{
      if (link.pathname.split("/").pop()===api.fileFor(path)) link.setAttribute("aria-current","page");
    });
    toggle?.addEventListener("click",()=>{
      if (!mobile) return;
      mobile.hidden=!mobile.hidden;
      toggle.setAttribute("aria-expanded",String(!mobile.hidden));
    });
    document.addEventListener("keydown",event=>{
      if (event.key!=="Escape") return;
      const target=mobile && !mobile.hidden ? toggle : header?.querySelector("details[open] summary");
      closeMenus();focus(target);
    });
    document.addEventListener("focusin",event=>{
      if (header && !header.contains(event.target)) closeMenus();
    });
    window.matchMedia("(min-width: 900px)").addEventListener("change",closeMenus);
    function saveBrief() {
      if (path==="contact") save({brief:{...api.state.brief}});
    }
    function change(event) {
      api.updateBrief(event.target);
      if (!event.target.closest("[data-brief-form]")) return;
      saveBrief();
    }
    document.addEventListener("input",change);
    document.addEventListener("change",change);
    document.addEventListener("submit",event=>api.advance(event,refreshBrief));
    document.addEventListener("click",event=>{
      api.interact(event,route,refreshBrief);
      if (header && !header.contains(event.target)) closeMenus();
      const anchor=event.target.closest("a[href]");
      if (!anchor || event.button!==0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const file=new URL(anchor.href).pathname.split("/").pop();
      if (/\.html$/.test(file)) save({originCard:anchor.dataset.caseLink||null,y:scrollY});
    },true);
    const type=performance.getEntriesByType("navigation")[0]?.type;
    notify(type==="back_forward");
    window.addEventListener("pageshow",event=>notify(event.persisted||type==="back_forward"));
    window.addEventListener("pagehide",saveBrief);
  }
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();

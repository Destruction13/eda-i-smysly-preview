(() => {
  "use strict";
  const events = {
    corporate: { title: "Корпоративные события", short: "Корпоративные", variant: "a", art: "event", related: "01" },
    weddings: { title: "Свадьбы", short: "Свадьбы", variant: "b", art: "wedding", related: "02" },
    private: { title: "Камерные ужины", short: "Камерные ужины", variant: "c", art: "dinner", related: "03" }
  };
  const formats = {
    coffee: { title: "Кофе-брейк", variant: "kitchen" },
    buffet: { title: "Фуршет", variant: "dinner" },
    banquet: { title: "Банкет", variant: "event" }
  };
  const cases = { "01": {title:"Кейс А", type:"corporate"}, "02": {title:"Кейс Б", type:"weddings"}, "03": {title:"Кейс В", type:"private"} };
  const articles = {
    guide: {title:"Что передать перед расчётом", theme:"Подготовка события", variant:"journal"},
    "article-b": {title:"Как выбрать формат подачи", theme:"Форматы подачи", variant:"b"},
    "article-c": {title:"Что уточнить о площадке", theme:"Подготовка площадки", variant:"a"}
  };
  const names = { home: "Главная", story: "О нас", services: "Услуги", cuisine: "Кухня", gallery: "Галерея", faq: "Вопросы", journal: "Журнал", contact: "Заявка" };
  const routes = [...Object.keys(names),...Object.keys(events),...Object.keys(articles),...Object.keys(cases).map(id=>"case/"+id)];
  const fileFor = route => route === "home" ? "index.html" : route.replace("case/", "case-") + ".html";
  function href(value) {
    const [main, query = ""] = value.split("?");
    const [route, jump = ""] = main.split("@");
    if (!routes.includes(route)) return "#" + value;
    return fileFor(route) + (query ? "?" + query.replace(/&amp;/g,"&") : "") + (jump ? "#" + jump : "");
  }
  function physicalLinks(markup) {
    return markup.replace(/href="#([^"]+)"/g, (original, value) => {
      if (!routes.includes(value.split(/[?@]/)[0])) return original;
      return 'href="' + escape(href(value)) + '"';
    });
  }
  const aliases = {about:"story", inquiry:"contact", article:"guide", "service-b":"weddings", "service-c":"private"};
  const faqGroups = {
    planning: { title:"Об организации", questions:["Как подготовить бриф?", "Когда обсудить дату?", "Что уточнить о площадке?"] },
    cuisine: { title:"О кухне", questions:["Как выбрать формат подачи?", "Где посмотреть меню?"] },
    team: { title:"О команде", questions:["Как согласовать состав команды?", "С кем обсудить детали?"] }
  };
  const state = {
    slide:0, slideCase:null,
    brief:{event:"", format:"", guests:"", date:"", name:"", reply:"", comment:"", step:1}
  };
  const escape = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const has = (obj, key) => Object.hasOwn(obj, key);
  const anchor = (to, label, cls = "fs-link") => `<a class="${cls}" href="#${to}">${label}</a>`;
  const arrow = '<span class="fs-arr" aria-hidden="true">↗</span>';
  const action = (to, label) => anchor(to, label + arrow, "fs-action");
  function withQuery(route, values) {
    const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
    return route + (query.size ? "?" + query.toString() : "");
  }
  function routeTitle(path) {
    return names[path] || events[path]?.title || articles[path]?.title || cases[path.slice(5)]?.title || names.home;
  }
  function parse(fragment) {
    const [raw = "", query = ""] = fragment.replace(/^#/, "").split("?");
    const candidate = aliases[raw] || raw;
    const path = has(names,candidate) || has(events,candidate) || has(articles,candidate) || /^case\/0[1-3]$/.test(candidate) ? candidate : "home";
    return {path, query:new URLSearchParams(query), key: withQuery(path, Object.fromEntries(new URLSearchParams(query)))};
  }
  function media(variant, attrs = "") {
    const art={a:"fig",b:"steam",c:"banquet",event:"fig",wedding:"steam",dinner:"banquet",kitchen:"steam",story:"fold",journal:"fold"};
    const key=art[variant] || "fold";
    return `<span class="ed-art ed-art--${key}" ${attrs}><svg aria-hidden="true" focusable="false" viewBox="0 0 1600 960" preserveAspectRatio="xMaxYMid slice"><use href="#ed-${key}"/></svg></span>`;
  }
  function crumbs(items = []) {
    return `<nav class="fs-crumb" aria-label="Хлебные крошки">${[["home","Главная"], ...items].map(([to,label]) => to ? anchor(to,label) : `<span aria-current="page">${label}</span>`).join('<i aria-hidden="true">/</i>')}</nav>`;
  }
  function head(title, crumbsList, side = "") {
    return `${crumbs(crumbsList)}<header class="fs-page-head"><h1 tabindex="-1">${title}</h1>${side ? `<div class="fs-head-side">${side}</div>` : ""}</header>`;
  }
  function caseCard(id, filter = "") {
    const item = cases[id], type = events[item.type];
    return `<a id="case-${id}" href="#${withQuery("case/"+id,{type:filter})}" data-case-link="${id}" class="fs-card">
      ${media(type.variant,'data-cover aria-hidden="true"')}
      <span class="fs-cap"><span><small>${type.short}</small><strong>${item.title}</strong></span>${arrow}</span>
    </a>`;
  }
  function featureCard(to, title, variant, label = "") {
    return `<a href="#${to}" class="fs-feature">${media(variant,'aria-hidden="true"')}
      <span class="fs-cap"><span>${label ? `<small>${label}</small>` : ""}<strong>${title}</strong></span>${arrow}</span></a>`;
  }
  function indexTitle(title, related = "") {
    return `<header class="fs-section-head"><h2>${title}</h2>${related}</header>`;
  }
  function story() {
    return `${head("Наша история", [[null, "О нас"]])}
      <section class="fs-story-opening"><figure>${media("story",'aria-hidden="true"')}</figure><div><h2>Еда<br><em>и Смыслы</em></h2>
      <nav class="fs-story-menu" aria-label="Об истории"><a href="#team">Команда <span>↓</span></a><a href="#approach">Подход <span>↓</span></a></nav></div></section>
      <section id="team">${indexTitle("Команда")}<div class="fs-team">${["Кухня","Организация","Сервировка"].map((item,i)=>`<figure>${media(["a","b","c"][i],'aria-hidden="true"')}<figcaption>${item}</figcaption></figure>`).join("")}</div></section>
      <section id="approach" class="fs-text-spread"><h2>Подход</h2><nav class="fs-chapters">${anchor("services","Формат события "+arrow)}${anchor("cuisine","Кухня и подача "+arrow)}${anchor("gallery","Галерея "+arrow)}</nav></section>`;
  }
  function services() {
    return `${head("Услуги", [[null,"Услуги"]],anchor("contact","Обсудить событие "+arrow))}
      <div class="fs-service-list">${Object.entries(events).map(([id,e])=>`
        <a href="#${id}" class="fs-service-row">${media(e.art,'aria-hidden="true"')}
          <span class="fs-service-name">${e.title}</span><span class="fs-service-cta">Открыть ${arrow}</span></a>`).join("")}</div>
      <section class="fs-text-spread"><h2>Кухня</h2><nav class="fs-chapters">${Object.entries(formats).map(([id,f])=>anchor(withQuery("cuisine",{format:id}),f.title+" "+arrow)).join("")}</nav></section>`;
  }
  function service(id) {
    const e=events[id], cuisineRoute=withQuery("cuisine",{event:id}), brief=withQuery("contact",{event:id});
    return `${head(e.title,[["services","Услуги"],[null,e.title]])}
      <div class="fs-service-intro">${media(e.art,'aria-hidden="true"')}<div><h2>Формат<br><em>и подача</em></h2><div class="fs-intro-action">${action(cuisineRoute,"Выбрать подачу")}</div></div></div>
      <section>${indexTitle("Подготовка события")}<ol class="fs-process">
      <li><h3>Событие</h3>${anchor(brief,"Заполнить бриф "+arrow)}</li><li><h3>Подача</h3>${anchor(cuisineRoute,"Сравнить форматы "+arrow)}</li><li><h3>Площадка</h3>${anchor("article-c","Что уточнить "+arrow)}</li></ol></section>
      <section>${indexTitle("Связанный кейс",anchor("gallery","Галерея "+arrow))}<div class="fs-related">${caseCard(e.related)}</div></section>`;
  }
  function cuisine(q) {
    const event=has(events,q.get("event")) ? q.get("event") : "";
    const selected=has(formats,q.get("format")) ? q.get("format") : "coffee", f=formats[selected];
    return `${head("Кухня",[[null,"Кухня"]],event?anchor(event,events[event].title+" "+arrow):"")}
      <div class="fs-format"><aside><h2>Форматы подачи</h2>
        <nav class="fs-format-list" aria-label="Выбрать формат">${Object.entries(formats).map(([id,v])=>`<a href="#${withQuery("cuisine",{event,format:id})}"${id===selected?' aria-current="true"':""}>${v.title}<span aria-hidden="true">→</span></a>`).join("")}</nav></aside>
        <section class="fs-format-card">${media(f.variant,'aria-hidden="true"')}<div><h2>${f.title}</h2>${action(withQuery("contact",{event,format:selected}),"Выбрать для брифа")}</div></section>
      </div>`;
  }
  function gallery(q) {
    const selected=has(events,q.get("type"))?q.get("type"):"all";
    const visible=Object.entries(cases).filter(([,c])=>selected==="all"||c.type===selected);
    return `${head("Галерея", [[null,"Галерея"]])}
      <div class="fs-gallery-toolbar"><nav aria-label="Фильтр галереи" class="fs-filter">
      ${[["all","Все"],...Object.entries(events).map(([id,e])=>[id,e.short])].map(([id,label])=>`<a href="#${withQuery("gallery",{type:id==="all"?"":id})}"${id===selected?' aria-current="true"':""}>${label}</a>`).join("")}</nav></div>
      <div class="fs-gallery ${visible.length===1?"fs-single":""}">${visible.map(([id])=>caseCard(id,selected==="all"?"":selected)).join("")}</div>`;
  }
  function caseSlide(id) {
    const event=events[cases[id].type];
    const variant=[event.variant,event.art,"kitchen"][state.slide];
    return `${media(variant,'aria-hidden="true"')}<figcaption>Кадр ${String(state.slide+1).padStart(2,"0")} из 03</figcaption>`;
  }
  function detail(id, q) {
    const item=cases[id], type=events[item.type], next=["02","03","01"][Number(id)-1];
    if (state.slideCase!==id) {state.slideCase=id; state.slide=0;}
    const back=withQuery("gallery@case-"+id,{type:q.get("type")===item.type?item.type:""});
    return `${crumbs([[back,"Галерея"],[null,item.title]])}
      <div class="fs-case-hero case-hero fs-case-${id}">${media(type.variant,'data-case-cover aria-hidden="true"')}
        <div class="fs-case-caption"><span>${type.title}</span><h1 data-case-title tabindex="-1">${item.title}</h1></div></div>
      <div class="fs-case-summary"><h2>О событии</h2><nav class="fs-chapters">${anchor(item.type,type.title+" "+arrow)}${anchor(withQuery("cuisine",{event:item.type}),"Форматы подачи "+arrow)}</nav></div>
      <section>${indexTitle("Галерея кейса",'<div class="fs-pager"><button type="button" data-frame="-1" aria-label="Предыдущий кадр">←</button><button type="button" data-frame="1" aria-label="Следующий кадр">→</button></div>')}
      <figure class="fs-case-slide" data-slide-region aria-live="polite">${caseSlide(id)}</figure></section>
      <section class="fs-case-end">${anchor(back,"← К галерее")}${anchor("case/"+next,'Следующий кейс <strong>'+cases[next].title+'</strong>'+arrow,"fs-next")}</section>`;
  }
  function journal() {
    const [[first,lead],...others]=Object.entries(articles);
    return `${head("Журнал",[[null,"Журнал"]])}
      <a href="#${first}" class="fs-journal-lead">${media(lead.variant,'aria-hidden="true"')}<div><small>${lead.theme}</small><h2>${lead.title}</h2><span class="fs-under">Открыть материал ${arrow}</span></div></a>
      <section>${indexTitle("Материалы")}<div class="fs-pair">${others.map(([key,item])=>featureCard(key,item.title,item.variant,item.theme)).join("")}</div></section>`;
  }
  const reading = {
    guide:[["Событие","Определите формат, дату и примерное число гостей.","contact","Перейти к брифу"],["Подача","Выберите подачу, которую хотите обсудить.","cuisine","Посмотреть форматы"],["Площадка","Отметьте вопросы об адресе и доступе в зал.","article-c","О площадке"]],
    "article-b":[["Ритм события","Когда гости собираются за столом, а когда свободно перемещаются?","services","Сценарии события"],["Форматы","Сравните варианты в разделе кухни.","cuisine","Сравнить форматы"],["Выбор","Добавьте подходящий вариант в бриф.","contact","Составить бриф"]],
    "article-c":[["Пространство","Какие зоны доступны гостям и команде?","gallery","Открыть галерею"],["Время","Когда можно начать подготовку и завершить работу?","faq","О подготовке"],["Детали","Вопросы к площадке можно записать в комментарии к брифу.","contact","Заполнить бриф"]]
  };
  function article(id) {
    const item=articles[id], nextKeys=Object.keys(articles), next=nextKeys[(nextKeys.indexOf(id)+1)%nextKeys.length];
    const sections=reading[id];
    return `${head(item.title,[["journal","Журнал"],[null,item.title]],`<span class="fs-category">${item.theme}</span>`)}
      <figure class="fs-article-cover">${media(item.variant,'aria-hidden="true"')}</figure>
      <div class="fs-reading"><aside><h2>В материале</h2>${sections.map(([title],i)=>`<a href="#chapter-${i+1}">${title}<span>↓</span></a>`).join("")}</aside><div>${sections.map(([title,p,to,label],i)=>`<section id="chapter-${i+1}" tabindex="-1"><h2>${title}</h2><p>${p}</p>${anchor(to,label+" "+arrow)}</section>`).join("")}</div></div>
      <section class="fs-case-end">${anchor("journal","← В журнал")}${anchor(next,articles[next].title+" "+arrow,"fs-next")}</section>`;
  }
  const faqAnswers = {
    planning:[["В брифе выберите событие и подачу. Дату, число гостей и детали можно уточнить позже.","contact","Открыть бриф"],["Предварительную дату можно указать на втором шаге брифа.","contact","Перейти к форме"],["Подготовьте вопросы о доступе в зал, времени и размещении гостей.","article-c","Читать материал"]],
    cuisine:[["Откройте форматы подачи и выберите нужный для своего брифа.","cuisine","Выбрать подачу"],["В разделе кухни собраны варианты подачи для обсуждения меню.","cuisine","Кухня и меню"]],
    team:[["Пожелания к работе команды можно описать в комментарии к брифу.","contact","Открыть бриф"],["Укажите удобный способ ответа при заполнении формы.","contact","Форма запроса"]]
  };
  function faq(q) {
    const chosen=has(faqGroups,q.get("group"))?q.get("group"):"planning";
    return `${head("Вопросы", [[null,"Вопросы"]])}
      <div class="fs-faq"><nav aria-label="Темы вопросов" class="fs-format-list">${Object.entries(faqGroups).map(([id,g])=>`<a href="#faq?group=${id}"${id===chosen?' aria-current="true"':""}>${g.title}<span aria-hidden="true">→</span></a>`).join("")}</nav>
      <section><h2>${faqGroups[chosen].title}</h2>${faqGroups[chosen].questions.map((v,i)=>{const [p,to,label]=faqAnswers[chosen][i];return `<details><summary>${v}<b aria-hidden="true">+</b></summary><p>${p}</p>${anchor(to,label+" "+arrow)}</details>`;}).join("")}</section></div>`;
  }
  function prepareBrief(q) {
    const b=state.brief;
    if (has(events,q.get("event"))) b.event=q.get("event");
    if (has(formats,q.get("format"))) b.format=q.get("format");
    if (q.has("event") || q.has("format")) b.step=1;
  }
  function brief() {
    const b=state.brief;
    const choices=(items,selected)=>'<option value="">Выбрать</option>'+Object.entries(items).map(([id,item])=>`<option value="${id}"${id===selected?" selected":""}>${item.title}</option>`).join("");
    const suffix='<span aria-hidden="true">→</span>';
    if (b.step===4) return `${crumbs([[null,"Заявка"]])}<div class="fs-success"><span aria-hidden="true">✓</span><h1 tabindex="-1">Бриф готов</h1><p>Демонстрационное подтверждение. Выбор остался в этой вкладке.</p><div><button class="fs-action" data-brief-step="3">Вернуться к брифу</button>${anchor("home","На главную","fs-under")}</div></div>`;
    const progress=["Формат","Детали","Проверка"];
    const controls=b.step===1?`<label>Событие<select required name="event">${choices(events,b.event)}</select></label><label>Подача<select required name="format">${choices(formats,b.format)}</select></label>`
      : b.step===2?`<label>Число гостей <small>по желанию</small><input type="number" min="1" max="99999" step="1" name="guests" value="${escape(b.guests)}" placeholder="Например, 30"></label><label>Дата <small>по желанию</small><input type="date" name="date" value="${escape(b.date)}"></label>
        <fieldset class="fs-brief-contact"><legend>Обратная связь</legend><p>Все поля по желанию. Для проверки можно ввести вымышленные данные.</p>
        <label>Имя<input type="text" name="name" maxlength="100" autocomplete="off" value="${escape(b.name)}"></label>
        <label>Почта или телефон<input type="text" name="reply" maxlength="160" autocomplete="off" value="${escape(b.reply)}"></label>
        <label>Комментарий<textarea name="comment" rows="3" maxlength="1200">${escape(b.comment)}</textarea></label></fieldset>`
      : `<dl>${[["Событие",events[b.event]?.title],["Подача",formats[b.format]?.title],["Гостей",b.guests],["Дата",b.date],["Имя",b.name],["Почта или телефон",b.reply],["Комментарий",b.comment]].map(([k,v])=>`<div><dt>${k}</dt><dd>${escape(v||"Не указано")}</dd></div>`).join("")}</dl>`;
    return `${head("Бриф события",[[null,"Заявка"]],'<p>Демонстрационная форма. Введённые данные остаются в этой вкладке.</p>')}
      <div class="fs-brief"><aside><ol>${progress.map((label,i)=>`<li${b.step===i+1?' aria-current="step"':""}><span>0${i+1}</span>${i+1<b.step?`<button data-brief-step="${i+1}">${label}</button>`:label}</li>`).join("")}</ol></aside>
      <form method="dialog" data-brief-form><h2 tabindex="-1">${progress[b.step-1]}</h2>${controls}<div class="fs-form-actions">${b.step>1?`<button type="button" class="fs-under" data-brief-step="${b.step-1}">← Назад</button>`:""}<button type="submit" class="fs-action">${b.step===3?"Подтвердить заявку":"Дальше"}${suffix}</button></div></form></div>`;
  }
  function render(route) {
    const {path,query}=route;
    let markup;
    if (has(events,path)) markup=service(path);
    else if (has(articles,path)) markup=article(path);
    else if (path.startsWith("case/")) markup=detail(path.slice(5),query);
    else {
      const pages={story,services,cuisine,gallery,journal,faq,contact:brief};
      markup=pages[path](query);
    }
    return physicalLinks(`<article class="fs-interior wrap fs-page-${path.split("/")[0]}">${markup}</article>`);
  }
  function interact(event, route, refresh) {
    const control=event.target.closest("[data-frame],[data-brief-step]");
    if (!control) return;
    if (control.hasAttribute("data-frame")) {
      state.slide=(state.slide+Number(control.dataset.frame)+3)%3;
      document.querySelector("[data-slide-region]").innerHTML=caseSlide(route.path.slice(5));
    } else {
      state.brief.step=Number(control.dataset.briefStep);
      refresh();
    }
  }
  function updateBrief(input) {
    if (input.closest("[data-brief-form]") && ["event","format","guests","date","name","reply","comment"].includes(input.name)) state.brief[input.name]=input.value;
  }
  function advance(event, refresh) {
    if (!event.target.matches("[data-brief-form]")) return;
    event.preventDefault();
    for (const [k,v] of new FormData(event.target)) state.brief[k]=String(v);
    state.brief.step=Math.min(4,state.brief.step+1);
    refresh();
  }
  const api={parse,routeTitle,render,interact,updateBrief,advance,prepareBrief,state,routes,fileFor,physicalLinks};
  if (typeof module !== "undefined" && module.exports) module.exports=api;
  if (typeof window !== "undefined") window.FoodInteriors=api;
})();

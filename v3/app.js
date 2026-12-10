"use strict";

(() => {
  const keys = ["buffet", "banquet", "coffee"];
  const media = {buffet:"buffet", banquet:"table", coffee:"coffee"};
  const descriptions = {
    buffet:"Постановочный кадр: фуршет с порционными закусками.",
    banquet:"Постановочный кадр: вечерний банкетный стол с бокалами.",
    coffee:"Постановочный кадр: сервировка кофе-брейка."
  };
  const valid = key => keys.includes(key) ? key : null;
  const page = document.body.dataset.page;
  const params = new URL(location.href).searchParams;

  function menus() {
    const menu = document.querySelector(".mobile-menu");
    const trigger = menu?.querySelector("summary");
    if (!menu || !trigger) return;
    menu.addEventListener("click", event => {
      if (event.target.closest("a")) menu.open = false;
    });
    document.addEventListener("click", event => {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && menu.open) { menu.open = false; trigger.focus(); }
    });
    window.addEventListener("pagehide", () => { menu.open = false; });
  }

  function returnFocus() {
    document.addEventListener("click", event => {
      const link = event.target.closest("a[id][href]");
      if (!link || link.origin !== location.origin || link.pathname === location.pathname ||
          event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      history.replaceState({...history.state, returnFocus:link.id}, "");
    });
    function restore() {
      const fragment = location.hash.slice(1);
      const back = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
      const id = (back && history.state?.returnFocus) || params.get("focus") || fragment;
      if (id && /^(hero-brief|hall-brief|case-brief|service-brief|service-case|(?:related|case|choose|service)-(?:buffet|banquet|coffee))$/.test(id)) {
        document.getElementById(id)?.focus({preventScroll:true});
      }
    }
    window.addEventListener("pageshow", event => {
      if (event.persisted && history.state?.returnFocus) {
        document.getElementById(history.state.returnFocus)?.focus({preventScroll:true});
      } else {
        restore();
      }
    });
  }

  function home() {
    const opening = document.querySelector("[data-opening]");
    const switcher = document.querySelector(".format-switch");
    const tabs = Array.from(switcher.querySelectorAll("[data-format-tab]"));
    const panels = Array.from(document.querySelectorAll("[data-format-panel]"));
    const visual = opening.querySelector("[data-format-visual]");
    const mobileSource = visual.querySelector("source");
    const image = visual.querySelector("img");
    let active;
    const hashed = () => valid(location.hash.match(/^#(?:format|choose|related|service)-(buffet|banquet|coffee)$/)?.[1]);
    switcher.setAttribute("role","tablist");
    for (const tab of tabs) {
      tab.setAttribute("role","tab");
      tab.setAttribute("aria-controls","format-" + tab.dataset.formatTab);
    }
    for (const panel of panels) {
      panel.setAttribute("role","tabpanel");
      panel.setAttribute("aria-labelledby","tab-" + panel.dataset.formatPanel);
    }
    function activate(key, source) {
      const changed = active !== key;
      active = key;
      opening.dataset.format = key;
      for (const tab of tabs) {
        const selected = tab.dataset.formatTab === key;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      }
      for (const panel of panels) panel.hidden = panel.dataset.formatPanel !== key;
      const stem = "media/" + media[key];
      if (mobileSource.getAttribute("srcset") !== stem + "-640.webp") {
        mobileSource.srcset = stem + "-640.webp";
        image.src = stem + "-1440.webp";
        image.alt = descriptions[key];
      }
      for (const link of opening.querySelectorAll("[data-case-link]")) {
        link.href = "case-" + link.dataset.caseLink + ".html?from=" + link.dataset.origin + "&format=" + key;
      }
      if (source === "user" || params.has("format") || hashed()) {
        for (const link of document.querySelectorAll("[data-header-brief],[data-hero-brief],[data-hall-brief],[data-contact-link]")) {
          const from = link.hasAttribute("data-hero-brief") ? "hero" : link.hasAttribute("data-hall-brief") ? "hall" : "formats";
          link.href = "brief/" + key + ".html?from=" + from;
        }
      }
      if (source === "user") {
        const address = new URL(location.href);
        address.searchParams.set("format",key);
        address.hash = "formats";
        history.replaceState({...history.state,returnFocus:null},"",address);
      }
      if (changed) document.dispatchEvent(new CustomEvent("format-change", {
        detail:{format:key,panel:document.getElementById("format-" + key),source}
      }));
    }
    activate(hashed() || valid(params.get("format")) || "banquet", "init");
    for (const tab of tabs) {
      tab.addEventListener("click", event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        activate(tab.dataset.formatTab,"user");
      });
      tab.addEventListener("keydown", event => {
        const i = tabs.indexOf(tab);
        const index = {ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
        if (index !== undefined) {
          event.preventDefault();tabs[index].focus();activate(tabs[index].dataset.formatTab,"user");
        } else if (event.key === " ") {
          event.preventDefault();activate(tab.dataset.formatTab,"user");
        }
      });
    }
    window.addEventListener("hashchange", () => { if (hashed()) activate(hashed(),"init"); });
  }


  function innerNavigation() {
    const key = valid(document.body.dataset.format);
    if (!key) return;
    const selection = valid(params.get("format")) || key;
    const origin = params.get("from");
    const back = document.querySelector("[data-case-back],[data-service-back]");
    if (page === "case" && origin === "service") {
      back.href = "service-" + key + ".html#service-case";
      back.textContent = "← К условиям формата";
    } else {
      const viaFormats = page === "service" || origin === "formats";
      const returnTo = page === "service" ? "service-" + key : (viaFormats ? "related-" : "case-") + key;
      back.href = "./?format=" + (viaFormats ? key : selection) + "&focus=" + returnTo + "#" + returnTo;
      if (page === "case" && viaFormats) back.textContent = "← К выбранному формату";
    }
    const source = ["formats","cases","service"].includes(origin) ? origin : "cases";
    for (const link of document.querySelectorAll("[data-context-brief],[data-header-brief],[data-contact-link]")) {
      link.href = "brief/" + key + ".html?from=" + page + "&origin=" + source + "&selection=" + selection;
    }
  }

  function brief() {
    const form = document.querySelector("[data-brief-form]");
    const selection = document.getElementById("format");
    const key = valid(document.body.dataset.format) || valid(params.get("format"));
    if (key) selection.value = key;
    const back = document.querySelector("[data-brief-back]");
    const from = params.get("from");
    if (from === "service" && key) {
      back.href = "../service-" + key + ".html#service-brief";
      back.textContent = "← К условиям формата";
    } else if (from === "case" && key) {
      const origin = params.get("origin");
      const source = ["formats","service","cases"].includes(origin) ? origin : "cases";
      back.href = "../case-" + key + ".html?from=" + source + "&format=" + (valid(params.get("selection")) || key) + "#case-brief";
      back.textContent = "← К примеру события";
    } else if (from === "hero" || from === "hall") {
      back.href = "../?" + (key ? "format=" + key + "&" : "") + "focus=" + from + "-brief#" + from + "-brief";
      back.textContent = "← К сайту";
    } else if (from === "formats" && key) {
      back.href = "../?format=" + key + "&focus=choose-" + key + "#choose-" + key;
      back.textContent = "← К выбранному формату";
    }
    const venue = document.getElementById("venue");
    const undecided = document.getElementById("undecided");
    const contact = document.getElementById("contact");
    const date = document.getElementById("date");
    const guests = document.getElementById("guests");
    const now = new Date();
    date.min = [now.getFullYear(), String(now.getMonth()+1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    function validateDate() {
      const iso = date.value;
      const day = new Date(iso + "T12:00:00Z");
      let message = "";
      if (iso && (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== iso)) {
        message = "Укажите существующую дату в формате ГГГГ-ММ-ДД.";
      } else if (iso && iso < date.min) {
        message = "Выберите сегодняшнюю или будущую дату мероприятия.";
      }
      date.setCustomValidity(message);
      return day;
    }
    date.addEventListener("input", validateDate);
    date.addEventListener("change", validateDate);
    date.addEventListener("invalid", validateDate);
    undecided.addEventListener("change", () => { venue.disabled = undecided.checked; });
    contact.addEventListener("input", () => contact.setCustomValidity(""));
    form.querySelector("[data-preview]").disabled = false;
    const confirmation = document.querySelector("[data-confirmation]");
    form.addEventListener("submit", event => {
      event.preventDefault();
      const eventDay = validateDate();
      if (!date.reportValidity()) return;
      if (!contact.value.trim()) {
        contact.setCustomValidity("Укажите контакт для примера.");
        contact.reportValidity();
        return;
      }
      if (!form.reportValidity()) return;
      const summary = document.querySelector("[data-summary]");
      summary.replaceChildren();
      const formattedDate = new Intl.DateTimeFormat("ru-RU", {day:"numeric", month:"long", year:"numeric", timeZone:"UTC"}).format(eventDay);
      for (const [name, value] of [
        ["Формат", selection.selectedOptions[0].textContent], ["Дата", formattedDate], ["Гостей", guests.value],
        ["Площадка", undecided.checked ? "Ещё не выбрана" : venue.value.trim() || "Не указана"], ["Контакт", contact.value.trim()]
      ]) {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        const detail = document.createElement("dd");
        term.textContent = name;
        detail.textContent = value;
        row.append(term, detail);
        summary.append(row);
      }
      form.hidden = true;
      confirmation.hidden = false;
      document.getElementById("confirmation-title").focus();
    });
    document.querySelector("[data-edit]").addEventListener("click", () => {
      confirmation.hidden = true;
      form.hidden = false;
      selection.focus();
    });
  }

  menus();
  returnFocus();
  if (page === "home") home();
  else if (page === "service" || page === "case") innerNavigation();
  else if (page === "brief") brief();
})();

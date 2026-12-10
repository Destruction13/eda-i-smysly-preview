"use strict";

(() => {
  const keys = ["buffet", "banquet", "coffee"];
  const validFormat = value => keys.includes(value) ? value : null;
  const url = new URL(location.href);
  const query = url.searchParams;
  const page = document.body.dataset.page;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  function address(link, params) {
    const target = new URL(link.getAttribute("href"), location.href);
    for (const [name, value] of Object.entries(params)) {
      if (value) target.searchParams.set(name, value);
      else target.searchParams.delete(name);
    }
    link.href = target.href;
  }

  function setReturnFocus() {
    document.addEventListener("click", event => {
      const link = event.target.closest("a[id][href]");
      if (!link || link.origin !== location.origin || link.pathname === location.pathname ||
          event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      history.replaceState({...history.state, returnFocus: link.id}, "");
    });
    window.addEventListener("pageshow", event => {
      const back = event.persisted || performance.getEntriesByType("navigation")[0]?.type === "back_forward";
      if (back && history.state?.returnFocus) {
        document.getElementById(history.state.returnFocus)?.focus({preventScroll: true});
      }
    });
  }

  function home() {
    const tabs = Array.from(document.querySelectorAll("[data-format-tab]"));
    const panels = Array.from(document.querySelectorAll("[data-format-panel]"));
    const switcher = document.querySelector(".format-switch");
    const hashKey = () => validFormat(location.hash.match(/^#format-(buffet|banquet|coffee)$/)?.[1]);
    let active = hashKey() || validFormat(query.get("format")) || "buffet";
    let artTurn;
    switcher.setAttribute("role", "tablist");
    for (const tab of tabs) {
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", "format-" + tab.dataset.formatTab);
    }
    for (const panel of panels) {
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "tab-" + panel.dataset.formatPanel);
    }

    function select(key, interacted = false) {
      const changed = active !== key;
      active = key;
      for (const tab of tabs) {
        const selected = tab.dataset.formatTab === active;
        tab.setAttribute("aria-selected", String(selected));
        tab.tabIndex = selected ? 0 : -1;
      }
      for (const panel of panels) panel.hidden = panel.dataset.formatPanel !== active;
      for (const link of document.querySelectorAll("[data-case-link]")) {
        address(link, {format: active, from: link.dataset.origin});
      }
      for (const link of document.querySelectorAll("[data-brief-link]")) {
        const explicit = interacted || query.has("format") || !!hashKey();
        address(link, {format: explicit ? active : null, from: link.dataset.from || "formats"});
      }
      if (!interacted) return;
      const next = new URL(location.href);
      next.searchParams.set("format", active);
      next.hash = "formats";
      history.replaceState({...history.state, returnFocus: null}, "", next);
      if (changed) {
        artTurn?.cancel();
        const art = document.querySelector("#format-" + active + " .format-art img");
        if (!reduce.matches && art?.animate) {
          artTurn = art.animate([
            {transform:"perspective(850px) rotateY(-12deg)", clipPath:"inset(0 39% 0 0)", transformOrigin:"left center"},
            {transform:"perspective(850px) rotateY(0)", clipPath:"inset(0 0% 0 0)", transformOrigin:"left center"}
          ], {duration:340, easing:"cubic-bezier(.22,.7,.25,1)"});
        }
      }
    }
    select(active);
    for (const tab of tabs) {
      tab.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(tab.dataset.formatTab, true);
      });
      tab.addEventListener("keydown", event => {
        const index = tabs.indexOf(tab);
        const position = {ArrowRight:(index + 1) % tabs.length, ArrowLeft:(index - 1 + tabs.length) % tabs.length, Home:0, End:tabs.length - 1}[event.key];
        if (position === undefined) {
          if (event.key === " ") { event.preventDefault(); select(tab.dataset.formatTab, true); }
          return;
        }
        event.preventDefault();
        tabs[position].focus();
        select(tabs[position].dataset.formatTab, true);
      });
    }
    window.addEventListener("hashchange", () => { if (hashKey()) select(hashKey()); });
    reduce.addEventListener?.("change", () => { if (reduce.matches) artTurn?.cancel(); });
    const requested = query.get("focus");
    if (requested && /^(related|case|choose)-(buffet|banquet|coffee)$|^(hero|questions)-brief$/.test(requested)) {
      document.getElementById(requested)?.focus({preventScroll:true});
    }
    startScene();
  }

  function startScene() {
    const frame = document.querySelector(".scene-frame");
    if (!frame) return;
    let start = 0, distance = 1, pending = false, previous = -1;
    function update() {
      pending = false;
      const value = reduce.matches ? 1 : Math.max(0, Math.min(1, (window.scrollY - start) / distance));
      if (value === previous) return;
      previous = value;
      frame.style.setProperty("--scene-progress", value.toFixed(3));
      frame.parentElement.style.setProperty("--scene-progress", value.toFixed(3));
    }
    function measure() {
      const box = frame.getBoundingClientRect();
      const top = box.top + window.scrollY;
      start = Math.max(0, top - innerHeight * 0.66);
      distance = Math.max(100, Math.min(top - start, innerHeight * 0.42));
      update();
      frame.toggleAttribute("data-scene-ready", true);
    }
    window.addEventListener("scroll", () => {
      if (!pending && !reduce.matches && !(previous === 1 && window.scrollY >= start + distance) &&
          !(previous === 0 && window.scrollY <= start)) {
        pending = true;
        requestAnimationFrame(update);
      }
    }, {passive:true});
    window.addEventListener("resize", measure, {passive:true});
    reduce.addEventListener?.("change", update);
    if ("ResizeObserver" in window) new ResizeObserver(measure).observe(frame);
    measure();
  }

  function casePage() {
    const key = document.body.dataset.case;
    const from = query.get("from") === "formats" ? "formats" : "cases";
    const chosen = validFormat(query.get("format")) || key;
    const previous = from === "formats" ? "related-" + key : "case-" + key;
    const back = document.querySelector("[data-case-back]");
    back.href = "./?format=" + chosen + "&focus=" + previous + "#" + previous;
    if (from === "formats") back.textContent = "← К выбранному формату";
    for (const link of document.querySelectorAll("[data-case-brief], [data-brief-link]")) {
      address(link, {format:key, from:"case-" + key, origin:from, selection:chosen});
    }
  }

  function brief() {
    const form = document.querySelector("[data-brief-form]");
    const selection = document.getElementById("format");
    const key = validFormat(query.get("format"));
    if (key) selection.value = key;
    const back = document.querySelector("[data-brief-back]");
    const from = query.get("from");
    const caseKey = validFormat((from || "").replace(/^case-/, ""));
    if (caseKey && from === "case-" + caseKey) {
      const origin = query.get("origin") === "formats" ? "formats" : "cases";
      back.href = "../case-" + caseKey + ".html?from=" + origin + "&format=" + (validFormat(query.get("selection")) || caseKey) + "#case-brief";
      back.textContent = "← К примеру события";
    } else if (from === "hero" || from === "questions") {
      back.href = "../?" + (key ? "format=" + key + "&" : "") + "focus=" + from + "-brief#" + from + "-brief";
      back.textContent = "← К сайту";
    } else if (key) {
      back.href = "../?format=" + key + "&focus=choose-" + key + "#choose-" + key;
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

  setReturnFocus();
  if (page === "home") home();
  else if (page === "case") casePage();
  else if (page === "brief") brief();
})();

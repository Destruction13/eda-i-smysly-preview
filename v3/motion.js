(() => {
  'use strict';
  const opening = document.querySelector('[data-opening]');
  if (!opening) return;

  const scenes = [...opening.querySelectorAll(':scope > [data-scene]')];
  const frames = scenes.map(scene => scene.querySelector('.scene-frame'));
  const copies = scenes.map(scene => scene.querySelector('.scene-copy'));
  const bridge = opening.querySelector('.plate-bridge');
  if (scenes.length !== 3 || frames.some(frame => !frame) || copies.some(copy => !copy) || !bridge) return;

  const images = frames.map(frame => frame.querySelector('.scene-media'));
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const status = document.querySelector('[data-scene-status]');
  const phrase = copies[2].querySelector('.scene-title em');
  const root = document.documentElement;
  const names = scenes.map(scene => scene.dataset.scene);
  let stage, planes = [], altText = [], foreground, glow;
  let viewportWidth, viewportHeight, positions = [], joins = [];
  let queued = 0, dirty = true, theme = -1;

  const clamp = value => Math.max(0, Math.min(1, value));
  const between = (value,begin,end) => clamp((value - begin) / (end - begin));
  const smooth = value => value * value * (3 - 2 * value);
  const percent = value => value.toFixed(2) + '%';

  // Interpolate the five photographed storyboard poses without stopping at each one.
  function curve(values, p) {
    const position = clamp(p) * (values.length - 1);
    const i = Math.min(values.length - 2, Math.floor(position));
    const t = position - i;
    const a = values[Math.max(0,i - 1)], b = values[i], c = values[i + 1], d = values[Math.min(values.length - 1,i + 2)];
    return b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*b - a - 3*c + d)));
  }
  const porcelain = {
    x:[145,91,51,-12,-113], y:[103,79,49,10,-32],
    width:[.23,.58,1.58,1.38,1.82], height:[.09,.19,.55,.43,.54],
    narrowWidth:[.38,.83,2.30,1.72,2.1], narrowHeight:[.08,.14,.50,.34,.46],
    tilt:[7,3,-8,-10,-14], narrowTilt:[9,4,-13,-16,-18],
    leftEdge:[127,111,62,18,-16],rightEdge:[113,99,37,-3,-30]
  };
  const tableEdge = {left:[-14,32,63,89,116], right:[-29,16,43,73,109]};

  function measure() {
    viewportWidth = root.clientWidth;
    viewportHeight = stage ? stage.offsetHeight : root.clientHeight;
    positions = scenes.map(scene => scene.getBoundingClientRect().top + scrollY);
    const narrow = viewportWidth <= 700;
    joins = [0,1].map(i => {
      const gap = positions[i + 1] - positions[i];
      const start = i === 0 ? (narrow ? .19 : .09) : (narrow ? .34 : .25);
      return [positions[i] + gap * start, positions[i] + gap * (narrow ? .88 : .93)];
    });
    dirty = false;
  }
  function setTheme(index) {
    if (theme === index) return;
    theme = index;
    root.dataset.scene = names[index];
    if (status) status.textContent = String(index + 1).padStart(2,'0') + ' / 03';
  }
  function setCopy(index, amount) {
    const copy = copies[index];
    copy.style.opacity = amount.toFixed(3);
    copy.toggleAttribute('data-copy-away', amount < .025);
  }
  function drawPorcelain(p) {
    const visible = p > 0 && p < 1;
    bridge.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const narrow = viewportWidth <= 700;
    const x = curve(porcelain.x,p), y = curve(porcelain.y,p);
    const width = curve(narrow ? porcelain.narrowWidth : porcelain.width,p);
    const height = curve(narrow ? porcelain.narrowHeight : porcelain.height,p);
    const angle = curve(narrow ? porcelain.narrowTilt : porcelain.tilt,p);
    bridge.style.transform = 'translate(' + percent(x - 50) + ',' + percent(y - 50) + ') rotate(' +
      angle.toFixed(2) + 'deg) scale(' + width.toFixed(4) + ',' + height.toFixed(4) + ')';
  }
  function pose() {
    queued = 0;
    if (dirty) measure();
    const y = scrollY;
    const first = between(y,...joins[0]), second = between(y,...joins[1]);
    setTheme(second >= .57 ? 2 : first >= .58 ? 1 : 0);
    if (!stage) return;
    const left = percent(curve(porcelain.leftEdge,first)), right = percent(curve(porcelain.rightEdge,first));
    const rearLeft = percent(curve(tableEdge.left,second)), rearRight = percent(curve(tableEdge.right,second));

    planes[0].style.visibility = first < 1 ? 'visible' : 'hidden';
    planes[1].style.visibility = first > 0 && second < 1 ? 'visible' : 'hidden';
    planes[2].style.visibility = second > 0 ? 'visible' : 'hidden';
    planes[1].style.clipPath = first === 1 ? 'none' :
      'polygon(0 ' + left + ',100% ' + right + ',100% 100%,0 100%)';
    planes[2].style.clipPath = second === 1 ? 'none' :
      'polygon(0 0,100% 0,100% ' + rearRight + ',0 ' + rearLeft + ')';

    const firstEase = smooth(first), secondEase = smooth(second);
    images[0].style.transform = 'translate(' + percent(-1.6*firstEase) + ',' + percent(-.8*firstEase) +
      ') scale(' + (1 + .085*firstEase).toFixed(4) + ')';
    images[1].style.transform = 'translate(' + percent(2.1 * (1-firstEase) - 1.15*secondEase) + ',' +
      percent(1.7 * (1-firstEase) + .9*secondEase) + ') scale(' + (1 + .09*(1-firstEase) + .055*secondEase).toFixed(4) + ')';
    images[2].style.transform = 'translate(' + percent(-2.2*(1-secondEase)) + ',' + percent(-1.4*(1-secondEase)) +
      ') scale(' + (1 + .17*(1-secondEase)).toFixed(4) + ')';
    foreground.style.visibility = second > 0 && second < 1 ? 'visible' : 'hidden';
    foreground.style.transform = 'translate(' + percent(-2.2*secondEase) + ',' + percent(4.5*secondEase) +
      ') scale(' + (1 + .14*secondEase).toFixed(4) + ')';
    glow.style.opacity = (.9 * Math.sin(Math.PI * second)).toFixed(3);
    drawPorcelain(first);
    setCopy(0,1-smooth(between(first,.04,.32)));
    setCopy(1,smooth(between(first,.68,.94)) * (1-smooth(between(second,.04,.31))));
    setCopy(2,smooth(between(second,.67,.95)));
    if (phrase) phrase.style.opacity = (.76 + .24 * between(second,.73,.96)).toFixed(3);
  }
  function schedule() {
    if (!queued && !document.hidden) queued = requestAnimationFrame(pose);
  }
  function layoutChanged() { dirty = true; schedule(); }

  function copyForeground() {
    if (!foreground) return;
    const duplicate = images[1].cloneNode(true);
    duplicate.removeAttribute('data-format-visual');
    duplicate.className = 'scene-media';
    duplicate.removeAttribute('style');
    duplicate.querySelector('img').alt = '';
    foreground.replaceChildren(duplicate);
    altText[1].textContent = images[1].querySelector('img').alt;
  }
  function mount() {
    if (stage) return;
    stage = document.createElement('div');
    stage.className = 'motion-stage';
    stage.setAttribute('aria-hidden','true');
    opening.prepend(stage);
    altText = [];
    planes = frames.map((frame, i) => {
      const plane = document.createElement('div');
      plane.className = 'motion-plane scene--' + names[i];
      const alt = document.createElement('span');
      alt.className = 'motion-alt';
      alt.textContent = images[i].querySelector('img').alt;
      frame.replaceWith(alt);
      altText.push(alt);
      stage.append(plane);
      plane.append(frame);
      return plane;
    });
    foreground = document.createElement('div');
    foreground.className = 'motion-foreground';
    frames[1].append(foreground);
    copyForeground();
    glow = document.createElement('div');
    glow.className = 'motion-glow';
    frames[2].append(glow);
    stage.append(bridge);
    opening.dataset.cinema = '';
  }
  function unmount() {
    if (!stage) return;
    for (let i=0;i<frames.length;i++) {
      altText[i].replaceWith(frames[i]);
      images[i].style.removeProperty('transform');
      copies[i].style.removeProperty('opacity');
      copies[i].removeAttribute('data-copy-away');
    }
    phrase?.style.removeProperty('opacity');
    foreground.remove(); foreground = null;
    glow.remove(); glow = null;
    opening.append(bridge);
    bridge.removeAttribute('style');
    stage.remove(); stage = null;
    delete opening.dataset.cinema;
  }
  function syncPreference() {
    if (preference.matches) unmount(); else mount();
    dirty = true; pose();
  }

  function settleAt(scene, target) {
    if (!stage || !scene) return;
    if (dirty) measure();
    const i = scenes.indexOf(scene);
    if (i < 0) return;
    const box = target.getBoundingClientRect();
    const at = Math.max(positions[i], box.bottom + scrollY - viewportHeight + 16);
    window.scrollTo({top:at,behavior:'instant'});
    pose();
  }
  function alignFragment() {
    if (!stage || !location.hash) return;
    const target = document.getElementById(location.hash.slice(1));
    const scene = target?.closest('[data-scene]');
    if (scene) settleAt(scene,target);
  }
  opening.addEventListener('focusin',event => {
    if (!stage || !event.target.matches(':focus-visible')) return;
    const scene = event.target.closest('[data-scene]');
    if (scene && Number(copies[scenes.indexOf(scene)].style.opacity) < .96) settleAt(scene,event.target);
  });
  document.addEventListener('format-change',() => { copyForeground(); layoutChanged(); });
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',layoutChanged,{passive:true});
  window.addEventListener('hashchange',alignFragment);
  window.addEventListener('pagehide',() => { cancelAnimationFrame(queued); queued = 0; });
  window.addEventListener('pageshow',layoutChanged);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) layoutChanged(); });
  if (preference.addEventListener) preference.addEventListener('change',syncPreference);
  else preference.addListener(syncPreference);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(layoutChanged);
    scenes.forEach(scene=>observer.observe(scene));
  }
  syncPreference();
  if (performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') requestAnimationFrame(alignFragment);
})();

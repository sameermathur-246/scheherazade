(() => {
 const motion = matchMedia('(prefers-reduced-motion: reduce)');
 const flows = [...document.querySelectorAll('main > .scene-flow')];
 const panels = flows.map(flow => flow.firstElementChild);
 const chapters = panels.filter(panel => panel.querySelector('[data-autoplay]'));
 const galleryRows = new Map(['#forms', '#about'].map(selector => {
  const panel = document.querySelector(selector).firstElementChild;
  return [panel, panel.querySelector('.montage-window, .traditions-window')];
 }));
 const journal = document.querySelector('#journal > section');
 const archive = document.querySelector('#archive > section');
 const stage = document.querySelector('.performance-stage');
 const sceneStyle = getComputedStyle(document.body);
 const transitionDuration = parseFloat(sceneStyle.getPropertyValue('--scene-time'));
 const transitionEasing = sceneStyle.getPropertyValue('--scene-ease').trim();
 let scrollFrame = 0;
 const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

 function ease(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
 }

 // Ease vertical wheel input without taking over touch, keyboard or horizontal gestures.
 const scrollRoot = document.documentElement;
 let wheelFrame = 0;
 let wheelTarget = 0;
 let wheelPosition = 0;
 let wheelTime = 0;

 function stopWheelScroll() {
  cancelAnimationFrame(wheelFrame);
  wheelFrame = 0;
  wheelTime = 0;
  scrollRoot.classList.remove('wheel-glide');
 }

 function animateWheel(time) {
  const elapsed = wheelTime ? Math.min(time - wheelTime, 48) : 16;
  wheelTime = time;
  const distance = wheelTarget - wheelPosition;
  if (Math.abs(distance) < .6) {
   const position = window.scrollY;
   const near = flows.map(flow => flow.getBoundingClientRect().top + position)
    .find(start => Math.abs(start - wheelTarget) < 34 && Math.abs(start - wheelTarget) > .8);
   if (near !== undefined) {
    wheelTarget = near;
    wheelFrame = requestAnimationFrame(animateWheel);
    return;
   }
   window.scrollTo({top: wheelTarget, behavior: 'instant'});
   wheelFrame = 0;
   wheelTime = 0;
   return;
  }
  wheelPosition += distance * (1 - Math.exp(-elapsed / 118));
  window.scrollTo({top: wheelPosition, behavior: 'instant'});
  wheelFrame = requestAnimationFrame(animateWheel);
 }

 window.addEventListener('wheel', event => {
  if (motion.matches || event.defaultPrevented || !event.cancelable || event.ctrlKey ||
      event.metaKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
      document.body.matches('.opening-active, .dialog-open, .menu-open') ||
      event.target.closest?.('dialog, textarea, select, [contenteditable="true"]')) return;
  event.preventDefault();
  if (!wheelFrame) {
   wheelPosition = wheelTarget = window.scrollY;
   scrollRoot.classList.add('wheel-glide');
  }
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
  wheelTarget = clamp(wheelTarget + event.deltaY * unit * .56, 0, Math.max(0, scrollRoot.scrollHeight - innerHeight));
  if (!wheelFrame) wheelFrame = requestAnimationFrame(animateWheel);
 }, {passive: false});
 for (const type of ['keydown', 'pointerdown', 'touchstart', 'hashchange']) {
  window.addEventListener(type, stopWheelScroll, {passive: true});
 }
 motion.addEventListener('change', stopWheelScroll);

 const galleryTargets = new Map();
 let galleryFrame = 0;
 let lastGalleryFrame = 0;

 function glideGalleries(time) {
  galleryFrame = 0;
  const elapsed = lastGalleryFrame ? Math.min(48, time - lastGalleryFrame) : 16;
  lastGalleryFrame = time;
  let moving = false;
  for (const [panel, row] of galleryRows) {
   const state = galleryTargets.get(row);
   if (!state || panel.querySelector('.forms-focus[open]') || motion.matches) continue;
   const delta = state.target - state.current;
   if (delta === 0) continue;
   state.current += Math.abs(delta) < .55 ? delta : delta * (1 - Math.exp(-elapsed / 85));
   row.scrollLeft = state.current;
   const dial = panel.querySelector('.traditions-dial');
   if (dial) {
    const position = clamp(state.current / Math.max(1, row.scrollWidth - row.clientWidth) * 2, 0, 2);
    dial.style.setProperty('--dial-turn', `${45 - position * 120}deg`);
   }
   moving ||= Math.abs(delta) >= .55;
  }
  if (moving) galleryFrame = requestAnimationFrame(glideGalleries);
  else lastGalleryFrame = 0;
 }

 function journalWave(progress, width, viewportHeight, panelHeight) {
  const crest = Math.sin(Math.PI * progress) * viewportHeight * .15;
  const baseline = viewportHeight * (1 - progress) + crest * .55;
  const peak = baseline - crest;
  const centre = width / 2;
  const shoulder = width * (.07 + progress * .24);
  return `path("M 0 ${baseline} C ${centre - shoulder * 1.75} ${baseline}, ${centre - shoulder * .78} ${peak}, ${centre} ${peak} C ${centre + shoulder * .78} ${peak}, ${centre + shoulder * 1.75} ${baseline}, ${width} ${baseline} L ${width} ${panelHeight} L 0 ${panelHeight} Z")`;
 }

 function renderScroll() {
  scrollFrame = 0;
  const height = window.innerHeight;
  const tops = flows.map(flow => flow.getBoundingClientRect().top);
  for (const [index, panel] of panels.entries()) {
   const entry = tops[index];
   const next = tops[index + 1] ?? height;
   const opening = index > 0 && entry > 0 && entry < height && !motion.matches;
   const galleryRow = galleryRows.get(panel);
   if (galleryRow && !motion.matches) {
    const distance = Math.max(1, next - entry - panel.offsetHeight);
    const position = clamp(-entry / distance, 0, 1);
    if (entry <= 0 && -entry <= distance + height && !panel.querySelector('.forms-focus[open]') && !panel.classList.contains('event-selected')) {
     const target = position * (galleryRow.scrollWidth - galleryRow.clientWidth);
     const previous = galleryTargets.get(galleryRow);
     if (!previous || Math.abs(previous.requested - target) > .05) {
      galleryTargets.set(galleryRow, {current: galleryRow.scrollLeft, target, requested: target});
      if (!galleryFrame) galleryFrame = requestAnimationFrame(glideGalleries);
     }
    }
   }
   const travel = (height - entry) / height;
   const start = index === 1 ? .19 : 0;
   const progress = ease((travel - start) / (.91 - start));
   const arrive = index === 0 || motion.matches ? 1 : progress;
   panel.style.setProperty('--entry-lift', opening ? `${-entry}px` : '0px');
   const isJournal = panel === journal;
   if (isJournal) panel.style.setProperty('--journal-wave', opening
    ? journalWave(ease(travel), panel.clientWidth, height, panel.offsetHeight)
    : 'none');
   // Lift the Journal as one opaque sheet over a stationary Archive.
   if (isJournal) {
    const lifting = !motion.matches && next < height && next > -height;
    panel.toggleAttribute('data-lifting', lifting);
    panel.style.setProperty('--journal-lift', lifting ? ease((height - next) / height) : 0);
   }
   const isArchive = panel === archive;
   const entryOpacity = opening && !isJournal && !isArchive ? ease(progress * 1.15) : 1;
   panel.style.setProperty('--entry-opacity', entryOpacity);
   panel.toggleAttribute('data-entering', opening && (isArchive ? travel < .96 : isJournal ? travel < .98 : entryOpacity < .92));
   if (index === 1) {
    panel.style.setProperty('--fold-travel', progress);
    panel.style.setProperty('--fold-opacity', opening ? Math.sin(progress * Math.PI) * .6 : 0);
   }
   panel.style.setProperty('--arrive', arrive);
   panel.style.setProperty('--art-in', index === 0 || isArchive || motion.matches ? 1 : ease((travel - .47) / .39));
   panel.style.setProperty('--copy-in', index === 0 || isArchive || motion.matches ? 1 : ease((travel - .56) / .34));
   panel.style.setProperty('--recede', motion.matches || isJournal || (panel === stage && next > 0) ? 0 : ease((height - next) / height));
   panel.style.setProperty('--mat', motion.matches ? 1 : ease((height * .36 - entry) / (height * .36)));
  }
 }

 function scheduleScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(renderScroll);
 }

 function syncMotion() {
  document.body.classList.toggle('scene-enhanced', !motion.matches);
  scheduleScroll();
 }

 const sceneResize = new ResizeObserver(entries => {
  for (const entry of entries) {
   const panel = entry.target;
   panel.style.setProperty('--panel-height', `${panel.offsetHeight}px`);
  }
  scheduleScroll();
 });
 panels.forEach(panel => sceneResize.observe(panel));

 window.addEventListener('scroll', scheduleScroll, {passive:true});
 window.addEventListener('resize', scheduleScroll);
 motion.addEventListener('change', syncMotion);
 syncMotion();

 const hero = panels[0];
 const tiltButton = hero.querySelector('.tapestry-tilt');
 const coarse = matchMedia('(pointer: coarse)');
 const targetOffset = {x: 0, y: 0};
 const current = {x: 0, y: 0};
 const motifLayers = [...hero.querySelectorAll('.hero-plane')].map(element => ({
  element, pace: Number(element.dataset.pace), x: 0, y: 0
 }));
 let lastMotionTime = 0;
 let motionFrame = 0;
 let neutralTilt;
 let tiltActive = false;
 let tiltPending = false;
 let tiltPreferenceSet = false;
 let heroVisible = true;

 function drawParallax(time) {
  motionFrame = 0;
  const elapsed = lastMotionTime ? Math.min(48, time - lastMotionTime) : 16;
  lastMotionTime = time;
  let moving = false;
  for (const layer of motifLayers) {
   const dx = targetOffset.x - layer.x;
   const dy = targetOffset.y - layer.y;
   const settled = Math.abs(dx) + Math.abs(dy) < .08;
   const blend = settled ? 1 : 1 - Math.exp(-elapsed / layer.pace);
   layer.x += dx * blend;
   layer.y += dy * blend;
   layer.element.style.setProperty('--motif-x', `${layer.x.toFixed(2)}px`);
   layer.element.style.setProperty('--motif-y', `${layer.y.toFixed(2)}px`);
   moving ||= !settled;
  }
  current.x += (targetOffset.x - current.x) * .12;
  current.y += (targetOffset.y - current.y) * .12;
  hero.style.setProperty('--parallax-x', `${current.x.toFixed(2)}px`);
  hero.style.setProperty('--parallax-y', `${current.y.toFixed(2)}px`);
  if (moving || Math.abs(current.x - targetOffset.x) + Math.abs(current.y - targetOffset.y) > .08) {
   motionFrame = requestAnimationFrame(drawParallax);
  } else lastMotionTime = 0;
 }

 function setParallax(x, y) {
  targetOffset.x = x;
  targetOffset.y = y;
  if (!motionFrame) motionFrame = requestAnimationFrame(drawParallax);
 }

 const heroVisibility = new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  if (!heroVisible) {
   neutralTilt = undefined;
   setParallax(0, 0);
  }
 });
 heroVisibility.observe(flows[0]);

 hero.addEventListener('pointermove', event => {
  if (motion.matches || event.pointerType === 'touch' || !heroVisible) return;
  const rect = hero.getBoundingClientRect();
  setParallax((event.clientX - rect.left - rect.width / 2) / rect.width * 43,
              (event.clientY - rect.top - rect.height / 2) / rect.height * 35);
 });
 hero.addEventListener('pointerleave', () => {
  if (!tiltActive) setParallax(0, 0);
 });

 function orientHero(event) {
  if (!heroVisible || document.body.classList.contains('opening-active')) return;
  const {beta, gamma} = event;
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
  const angle = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
  neutralTilt ??= {beta, gamma, angle};
  if (neutralTilt.angle !== angle) neutralTilt = {beta, gamma, angle};
  const across = gamma - neutralTilt.gamma;
  const along = (beta - neutralTilt.beta + 540) % 360 - 180;
  const x = across * Math.cos(angle) + along * Math.sin(angle);
  const y = along * Math.cos(angle) - across * Math.sin(angle);
  setParallax(clamp(x, -22, 22) * .88, clamp(y, -22, 22) * .69);
 }

 function switchTilt(enabled) {
  tiltActive = enabled;
  neutralTilt = undefined;
  if (enabled) window.addEventListener('deviceorientation', orientHero);
  else {
   window.removeEventListener('deviceorientation', orientHero);
   setParallax(0, 0);
  }
  tiltButton.setAttribute('aria-pressed', String(enabled));
  tiltButton.textContent = enabled ? 'Turn off tilt' : 'Enable tilt';
 }

 function syncTilt() {
  const supported = coarse.matches && !!window.DeviceOrientationEvent && window.isSecureContext && !motion.matches;
  tiltButton.hidden = !supported;
  if (!supported && tiltActive) switchTilt(false);
  if (supported && !tiltActive && !tiltPreferenceSet &&
      typeof window.DeviceOrientationEvent.requestPermission !== 'function') switchTilt(true);
 }

 tiltButton.addEventListener('click', async () => {
  if (tiltPending) return;
  tiltPreferenceSet = true;
  if (tiltActive) {
   switchTilt(false);
   return;
  }
  tiltPending = true;
  try {
   const result = typeof window.DeviceOrientationEvent.requestPermission === 'function'
    ? await window.DeviceOrientationEvent.requestPermission()
    : 'granted';
   if (result === 'granted' && !tiltButton.hidden) switchTilt(true);
   else if (result !== 'granted') tiltButton.textContent = 'Tilt unavailable';
  } catch {
   tiltButton.textContent = 'Tilt unavailable';
  } finally {
   tiltPending = false;
  }
 });
 coarse.addEventListener('change', syncTilt);
 motion.addEventListener('change', () => {
  syncTilt();
  if (motion.matches) setParallax(0, 0);
 });
 syncTilt();

 // A sticky panel can be in the viewport while its controls sit behind the next panel.
 panels.slice(0, -1).forEach((panel, index) => {
  panel.addEventListener('focusin', event => {
   const target = event.target;
   if (motion.matches || !target.matches(':focus-visible')) return;
   requestAnimationFrame(() => {
    if (document.activeElement !== target) return;
    const flowTop = flows[index].getBoundingClientRect().top;
    if (flowTop > 0 && flowTop < window.innerHeight) {
     window.scrollBy({top: flowTop, behavior: 'instant'});
     return;
    }
    const {top, bottom} = target.getBoundingClientRect();
    const nextTop = flows[index + 1].getBoundingClientRect().top;
    if (top < 0 || bottom > window.innerHeight || bottom <= nextTop) return;
    window.scrollBy({top: Math.max(flowTop, nextTop - bottom - 24), behavior: 'instant'});
   });
  });
 });

 const stageChoices = [...stage.querySelectorAll('[data-stage-choice]')];
 const stagePanels = [...stage.querySelectorAll('[data-stage-panel]')];
 let activePanel = stagePanels[0];
 let stageAnimation;

 for (const choice of stageChoices) {
  choice.addEventListener('click', () => {
   const incoming = stagePanels.find(panel => panel.dataset.stagePanel === choice.dataset.stageChoice);
   if (incoming === activePanel) return;
   if (stageAnimation) {
    stageAnimation.onfinish();
   }
   const outgoing = activePanel;
   activePanel = incoming;
   incoming.hidden = false;
   for (const button of stageChoices) button.setAttribute('aria-pressed', String(button === choice));
   if (motion.matches) {
    outgoing.hidden = true;
    return;
   }
   const {left, top, width, height} = incoming.getBoundingClientRect();
   const origin = choice.getBoundingClientRect();
   const x = clamp((origin.left + origin.width / 2 - left) / width, .02, .98) * 100;
   const y = clamp((origin.top + origin.height / 2 - top) / height, .02, .98) * 100;
   incoming.classList.add('is-transitioning');
   stageAnimation = incoming.animate([
    {clipPath: `circle(0% at ${x}% ${y}%)`, filter: 'brightness(1.4) blur(7px)'},
    {clipPath: `circle(145% at ${x}% ${y}%)`, filter: 'brightness(1) blur(0)'}
   ], {duration: transitionDuration, easing: transitionEasing, fill: 'both'});
   stageAnimation.onfinish = () => {
    outgoing.hidden = true;
    incoming.classList.remove('is-transitioning');
    stageAnimation.cancel();
    stageAnimation = null;
   };
  });
 }

 const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('montage-visible', entry.isIntersecting);
 }, {threshold:.16});

 for (const chapter of chapters) {
  visibility.observe(chapter);
  const viewport = chapter.querySelector('.montage-window');
  const track = chapter.querySelector('.montage-track');
  const original = track.firstElementChild;
  const toggle = chapter.querySelector('[data-autoplay]');
  let clones = [];
  let drag = null;
  let resumeAfter = 0;
  let paused = false;
  let previousTime = 0;
  let position = 0;

  function syncAutoplay() {
   clones.forEach(clone => clone.remove());
   clones = [];
   toggle.hidden = motion.matches;
   if (motion.matches) return;
   for (let i = 0; i < 2; i++) {
    const clone = original.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('img').forEach(img => img.alt = '');
    track.append(clone);
    clones.push(clone);
   }
   position = viewport.scrollLeft;
  }

  function nudge(px) {
   resumeAfter = performance.now() + 1100;
   viewport.scrollBy({left:px, behavior: motion.matches ? 'instant' : 'smooth'});
   position = viewport.scrollLeft;
  }

  chapter.querySelectorAll('[data-step]').forEach(button => {
   button.addEventListener('click', () => nudge(Number(button.dataset.step) * viewport.clientWidth * .48));
  });

  toggle.addEventListener('click', () => {
   paused = !paused;
   toggle.setAttribute('aria-pressed', String(paused));
   toggle.textContent = paused ? 'Play' : 'Pause';
  });

  viewport.addEventListener('focusin', () => { position = viewport.scrollLeft; });
  for (const event of ['touchstart', 'touchmove', 'touchend']) {
   viewport.addEventListener(event, () => { resumeAfter = performance.now() + 2600; }, {passive:true});
  }
  viewport.addEventListener('pointerdown', event => {
   if (event.pointerType !== 'mouse' || event.button !== 0) return;
   drag = {pointer: event.pointerId, x: event.clientX, left: viewport.scrollLeft};
   viewport.setPointerCapture(event.pointerId);
   viewport.classList.add('is-dragging');
  });
  viewport.addEventListener('pointermove', event => {
   if (drag?.pointer !== event.pointerId) return;
   viewport.scrollLeft = drag.left + drag.x - event.clientX;
  });
  viewport.addEventListener('lostpointercapture', () => {
   drag = null;
   viewport.classList.remove('is-dragging');
  });

  viewport.addEventListener('keydown', event => {
   if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
   event.preventDefault();
   nudge(event.key === 'ArrowLeft' ? -160 : 160);
  });

  function animate(time) {
   const elapsed = previousTime ? Math.min(time - previousTime, 35) : 0;
   previousTime = time;
   const visible = chapter.classList.contains('montage-visible') && Number(chapter.style.getPropertyValue('--art-in')) > .84;
   const loopWidth = original.offsetWidth;
   if (visible && !motion.matches && !paused && !drag && time > resumeAfter && document.activeElement !== viewport) {
    if (Math.abs(position - viewport.scrollLeft) > 2) position = viewport.scrollLeft;
    if (loopWidth > 0) {
     position = (position + elapsed * .033) % loopWidth;
     viewport.scrollLeft = position;
    }
   } else {
    position = viewport.scrollLeft;
   }
   requestAnimationFrame(animate);
  }

  motion.addEventListener('change', syncAutoplay);
  syncAutoplay();
  requestAnimationFrame(animate);
 }
 for (const [formsPanel, formsRow] of galleryRows) {
 const forms = formsPanel.parentElement;
 const focus = forms.querySelector('.forms-focus');
 if (!focus) continue;
 const focusImage = focus.querySelector('img');
 const focusTitle = focus.querySelector('p');
 let selected;
 let returnScroll;
 let expanding;
 let closing = false;
 let nextWork;
 let selectionTimer;
 function formsInView() {
  const bounds = formsPanel.getBoundingClientRect();
  return bounds.bottom > innerHeight * .5 && bounds.top < innerHeight * .5;
 }
 const thumbnails = focus.querySelector('.forms-thumbnails');
 const works = [...forms.querySelectorAll('.forms-work')];

 function moveForms(direction) {
  formsRow.scrollBy({left: direction * formsRow.clientWidth * .55, behavior: motion.matches ? 'instant' : 'smooth'});
 }
 forms.querySelectorAll('[data-step]').forEach(button => {
  button.addEventListener('click', () => moveForms(Number(button.dataset.step)));
 });
 formsRow.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  moveForms(event.key === 'ArrowLeft' ? -1 : 1);
 });

 function thumbnailFrame() {
  const card = selected.querySelector('img').getBoundingClientRect();
  const panel = formsPanel.getBoundingClientRect();
  const left = card.left - panel.left;
  const top = card.top - panel.top;
  return {
   clipPath: `inset(${Math.max(0, top)}px ${Math.max(0, panel.width - left - card.width)}px ${Math.max(0, panel.height - top - card.height)}px ${Math.max(0, left)}px)`,
   imageFrame: {left: `${left}px`, top: `${top}px`, width: `${card.width}px`, height: `${card.height}px`}
  };
 }
 const fullFrame = {left: '0px', top: '0px', width: '100%', height: '100%'};
 const formsTiming = {duration: transitionDuration, easing: transitionEasing};

 function openWork(work) {
  selected = work;
  returnScroll = formsRow.scrollLeft;
  const current = galleryTargets.get(formsRow);
  if (current) current.target = current.current = returnScroll;
  const image = work.querySelector('img');
  focusImage.src = image.currentSrc || image.src;
  focusImage.alt = image.alt;
  focusTitle.textContent = work.nextElementSibling.textContent;
  [...thumbnails.children].forEach((button, index) => button.setAttribute('aria-pressed', String(works[index] === work)));
  focus.setAttribute('open', '');
  if (!motion.matches) {
   const {clipPath, imageFrame} = thumbnailFrame();
   expanding = focus.animate([{clipPath}, {clipPath: 'inset(0)'}], formsTiming);
   focusImage.animate([imageFrame, fullFrame], formsTiming);
   focusTitle.animate([{opacity: 0, offset: 0}, {opacity: 0, offset: .64}, {opacity: 1}], formsTiming);
   thumbnails.animate([{opacity: 0, offset: 0}, {opacity: 0, offset: .57}, {opacity: 1}], formsTiming);
  }
 }

 works.forEach(work => {
  work.addEventListener('click', () => {
   if (focus.open || closing) return;
   openWork(work);
   focus.querySelector('.forms-overview').focus({preventScroll: true});
  });
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', work.nextElementSibling.textContent);
  const image = work.querySelector('img').cloneNode();
  image.alt = '';
  button.append(image);
  thumbnails.append(button);
  button.addEventListener('click', () => {
   if (work === selected || closing) return;
   nextWork = work;
   showOverview();
  });
 });

 function showOverview() {
  if (closing || !focus.open) return;
  clearTimeout(selectionTimer);
  formsRow.scrollTo({left: returnScroll, behavior: 'instant'});
  if (motion.matches) {
   focus.close();
   return;
  }
  closing = true;
  expanding?.cancel();
  focusImage.getAnimations().forEach(animation => animation.cancel());
  const {clipPath, imageFrame} = thumbnailFrame();
  focusTitle.animate([{opacity: 1}, {opacity: 0}], {duration: 200, fill: 'forwards'});
  thumbnails.animate([{opacity: 1}, {opacity: 0}], {duration: 200, fill: 'forwards'});
  focusImage.animate([fullFrame, imageFrame], {...formsTiming, fill: 'forwards'});
  focus.animate([{clipPath: 'inset(0)'}, {clipPath}], {duration: transitionDuration, easing: transitionEasing, fill: 'forwards'})
   .onfinish = () => focus.close();
 }
 function stayInOverview() {
  nextWork = undefined;
  showOverview();
 }
 focus.querySelector('.forms-overview').addEventListener('click', stayInOverview);
 focus.addEventListener('keydown', event => {
  if (event.key === 'Escape') stayInOverview();

 });
 focus.addEventListener('cancel', event => { event.preventDefault(); stayInOverview(); });
 focus.addEventListener('close', () => {
  closing = false;
  for (const element of [focus, focusImage, focusTitle, thumbnails]) element.getAnimations().forEach(animation => animation.cancel());
  if (nextWork) {
   const work = nextWork;
   nextWork = undefined;
   const row = formsRow.getBoundingClientRect();
   const card = work.getBoundingClientRect();
   formsRow.scrollBy({left: card.left + card.width / 2 - row.left - row.width / 2, behavior: 'instant'});
   selectionTimer = setTimeout(() => {
    if (formsInView() && !focus.open) {
     openWork(work);
     focus.querySelector('.forms-overview').focus({preventScroll: true});
    }
   }, motion.matches ? 0 : 420);
  } else {
   if (formsInView()) selected?.focus({preventScroll: true});
  }
 });
 window.addEventListener('scroll', () => {
  if (formsInView()) return;
  clearTimeout(selectionTimer);
  nextWork = undefined;
  if (focus.open) focus.close();
 
 }, {passive: true});
 }
 const eventScene = document.querySelector('#forms > section');
 const eventRow = galleryRows.get(eventScene);
 const eventTitle = eventScene.querySelector('h2');
 const eventSubtitle = eventScene.querySelector('.montage-header p');
 const overviewTitle = eventTitle.innerHTML;
 const overviewSubtitle = eventSubtitle.textContent;
 const eventActions = eventScene.querySelector('.event-actions');
 const eventDetails = eventActions.querySelector('a');
 const closeEvent = eventScene.querySelector('[data-close-event]');
 let eventCard;
 let originalPhoto;
 let eventPhotos = [];
 let photoIndex = 0;
 let originalOffset = 0;

 function closeCollection() {
  if (!eventCard) return;
  eventCard.querySelector('.forms-work > img').src = originalPhoto;
  eventCard.querySelectorAll('.event-print-back').forEach(print => print.remove());
  eventCard.classList.remove('is-selected');
  eventCard.querySelector('button').setAttribute('aria-pressed', 'false');
  eventCard.querySelector('button').focus({preventScroll: true});
  eventCard = undefined;
  eventScene.classList.remove('event-selected');
  eventTitle.innerHTML = overviewTitle;
  eventSubtitle.textContent = overviewSubtitle;
  eventActions.hidden = true;
  eventRow.scrollTo({left: originalOffset, behavior: motion.matches ? 'instant' : 'smooth'});
 }

 eventScene.querySelectorAll('.forms-work').forEach(button => {
  button.addEventListener('click', () => {
   const card = button.closest('figure');
   if (eventCard && card !== eventCard) return;
   const cover = button.querySelector('img');
   if (card === eventCard) {
    photoIndex = (photoIndex + 1) % eventPhotos.length;
    cover.src = eventPhotos[photoIndex];
    if (!motion.matches) cover.animate([{opacity: .45}, {opacity: 1}], {duration: 400, easing: transitionEasing});
    return;
   }
   eventCard = card;
   originalOffset = eventRow.scrollLeft;
   const state = galleryTargets.get(eventRow);
   if (state) state.current = state.target = originalOffset;
   originalPhoto = cover.getAttribute('src');
   eventPhotos = [originalPhoto, ...button.dataset.photos.split(',').map(name => `assets/img/${name}.webp`)];
   photoIndex = 0;
   eventPhotos.slice(1).forEach(src => {
    const print = document.createElement('img');
    print.className = 'event-print-back';
    print.src = src;
    print.alt = '';
    card.prepend(print);
   });
   eventScene.classList.add('event-selected');
   card.classList.add('is-selected');
   button.setAttribute('aria-pressed', 'true');
   eventTitle.textContent = card.querySelector('figcaption').textContent;
   eventSubtitle.textContent = card.querySelector('button').dataset.event === './events/' ? 'Programme preview' : 'From the archive';
   eventDetails.href = button.dataset.event;
   eventActions.hidden = false;
   const bounds = eventRow.getBoundingClientRect();
   const artwork = card.getBoundingClientRect();
   eventRow.scrollBy({left: artwork.left + artwork.width / 2 - bounds.left - bounds.width / 2, behavior: motion.matches ? 'instant' : 'smooth'});
  });
 });
 eventScene.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
  if (!eventCard) eventRow.scrollBy({left: Number(button.dataset.step) * eventRow.clientWidth * .48, behavior: motion.matches ? 'instant' : 'smooth'});
 }));
 closeEvent.addEventListener('click', closeCollection);
 eventScene.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeCollection();
 });
})();

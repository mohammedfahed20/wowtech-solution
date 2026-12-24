'use strict';

const arabic = document.documentElement.lang === 'ar';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

function setupNavigation() {
  const button = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#mobile-nav');
  const menus = document.querySelectorAll('.service-menu');
  const openLabel = button.getAttribute('aria-label');

  function toggle(open) {
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? (arabic ? 'إغلاق القائمة' : 'Close menu') : openLabel);
    nav.hidden = !open;
    if (!open) nav.querySelector('details').open = false;
  }
  button.addEventListener('click', () => toggle(nav.hidden));
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    for (const menu of menus) {
      if (menu.open && (link || !menu.contains(event.target))) menu.open = false;
    }
    if (!nav.hidden && (link || !event.target.closest('.site-header'))) toggle(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const submenu = document.querySelector('.service-menu[open]');
    if (submenu) {
      submenu.open = false;
      submenu.querySelector('summary').focus();
    } else if (!nav.hidden) {
      toggle(false);
      button.focus();
    }
  });
  document.addEventListener('focusin', event => {
    for (const menu of menus) {
      if (menu.open && !menu.contains(event.target)) menu.open = false;
    }
    if (!nav.hidden && !event.target.closest('.site-header')) toggle(false);
  });
  const narrow = matchMedia('(max-width: 800px)');
  function reset() {
    toggle(false);
    menus.forEach(menu => { menu.open = false; });
  }
  if (narrow.addEventListener) narrow.addEventListener('change', reset);
  else narrow.addListener(reset);

  // Retain only known in-page destinations and service IDs across language changes.
  const switcher = document.querySelector('.language-switch a:not([aria-current])');
  const other = new URL(switcher.href);
  function updateLanguageLink() {
    const section = location.hash.slice(1);
    other.hash = section && document.getElementById(section) ? section : '';
    const service = document.querySelector('#project-service');
    if (service && service.selectedIndex > 0 && service.selectedOptions[0].hasAttribute('value')) {
      other.searchParams.set('service', service.value);
    } else {
      other.search = '';
    }
    switcher.href = other.href;
  }
  window.addEventListener('hashchange', updateLanguageLink);
  document.addEventListener('change', updateLanguageLink);
  updateLanguageLink();
}

function setupGraph(graph) {
  const nodes = Array.from(graph.querySelectorAll('.node'));
  const circuit = graph.querySelector('.circuit');
  const link = graph.querySelector('.graph-select a');
  let selected = 0;
  function choose(index) {
    selected = (index + nodes.length) % nodes.length;
    const item = nodes[selected];
    nodes.forEach(node => node.setAttribute('aria-pressed', String(node === item)));
    graph.dataset.active = selected;
    graph.querySelector('.graph-select span').textContent = '0' + (selected + 1) + ' / 0' + nodes.length;
    link.setAttribute('href', item.dataset.page);
    link.querySelector('b').textContent = item.getAttribute('aria-label');
  }
  nodes.forEach((node, index) => node.addEventListener('click', () => choose(index)));
  graph.querySelector('.advance').addEventListener('click', () => choose(selected + 1));
  graph.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    choose(selected + ((event.key === 'ArrowLeft') === arabic ? 1 : -1));
    nodes[selected].focus({preventScroll: true});
  });

  // Only the illustration handles swipes. Vertical scroll and pinch zoom stay native.
  let start;
  let swiped = false;
  circuit.addEventListener('pointerdown', event => {
    swiped = false;
    start = event.isPrimary && event.button === 0 ? event : null;
  });
  circuit.addEventListener('pointercancel', () => { start = null; });
  circuit.addEventListener('pointerup', event => {
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    swiped = true;
    choose(selected + ((dx > 0) === arabic ? 1 : -1));
  });
  circuit.addEventListener('click', event => {
    if (swiped && event.detail) event.stopPropagation();
    swiped = false;
  }, true);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      graph.classList.toggle('paused', !entry.isIntersecting);
    }).observe(graph);
  }
}

// Touch, trackpads and keyboard scrolling work without script. Add one-card steps for taps.
function setupRail(rail) {
  let retry;
  rail.addEventListener('pointerdown', () => clearTimeout(retry), {passive: true});
  const tools = document.createElement('div');
  tools.className = 'rail-controls';
  const label = rail.classList.contains('clients-grid')
    ? (arabic ? 'العملاء' : 'Clients') : (arabic ? 'المزايا' : 'Benefits');
  rail.setAttribute('aria-label', label);
  rail.setAttribute('role', 'group');
  rail.tabIndex = 0;
  for (const step of [-1, 1]) {
    const control = document.createElement('button');
    control.type = 'button';
    const name = step < 0 ? (arabic ? 'السابق' : 'Previous') : (arabic ? 'التالي' : 'Next');
    control.setAttribute('aria-label', [label, name].join(' · '));
    control.textContent = (step < 0) !== arabic ? '←' : '→';
    control.addEventListener('click', () => {
      const distance = rail.children[1].offsetLeft - rail.children[0].offsetLeft;
      const from = rail.scrollLeft;
      const target = from + step * distance;
      rail.scrollTo({left: target, behavior: reducedMotion.matches ? 'auto' : 'smooth'});
      // Some WebKit versions drop smooth scrolls while a parent is still settling.
      // Leave any ongoing movement alone and retry only a completely missed step.
      clearTimeout(retry);
      retry = setTimeout(() => {
        if (rail.scrollLeft === from) rail.scrollLeft = target;
      }, 320);
    });
    tools.append(control);
  }
  rail.after(tools);
  const [prev, next] = tools.children;
  function sync() {
    const total = rail.scrollWidth - rail.clientWidth;
    const offset = Math.abs(rail.scrollLeft);
    tools.hidden = total <= 1;
    prev.disabled = offset < 1;
    next.disabled = offset >= total - 1;
  }
  rail.addEventListener('scroll', sync, {passive: true});
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(rail);
  else window.addEventListener('resize', sync);
  sync();
}

function setupMotion() {
  if (!('IntersectionObserver' in window) || reducedMotion.matches) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (reducedMotion.matches) continue;
      entry.target.classList.add('is-visible');
      const counters = entry.target.querySelectorAll('[data-count]');
      if (!counters.length) continue;
      const start = performance.now();
      function draw(time) {
        const fraction = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, (time - start) / 620));
        for (const el of counters) {
          const value = String(Math.round(el.dataset.count * (1 - (1 - fraction) ** 2))).padStart(2, '0');
          if (el.textContent !== value) el.textContent = value;
        }
        if (fraction < 1) requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);
    }
  }, {rootMargin: '0px 0px 40px'});
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

function whatsappLink(text) {
  const url = new URL(document.querySelector('.wa-inline').href);
  url.searchParams.set('text', text);
  return url.href;
}

function setupConsultation(form) {
  const service = form.elements.service;
  const requested = new URLSearchParams(location.search).get('service');
  if (requested && Array.from(service.options).some(o => o.getAttribute('value') === requested)) {
    service.value = requested;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const fields = Array.from(form.querySelectorAll('input, select, textarea'));
    const message = fields.map(field => {
      const text = field === service ? service.selectedOptions[0].textContent : field.value.trim();
      return field.labels[0].textContent + ': ' + text;
    });
    const greeting = arabic ? 'مرحباً واو تيك، أرغب في استشارة مجانية.' : 'Hello WowTech, I would like a free consultation.';
    const url = whatsappLink(greeting + '\n\n' + message.join('\n'));
    const fallback = document.createElement('a');
    fallback.href = url;
    fallback.rel = 'noreferrer noopener';
    fallback.textContent = arabic ? 'إذا لم يفتح واتساب، اضغط هنا للمتابعة.' : 'If WhatsApp did not open, continue here.';
    document.querySelector('#form-note').replaceChildren(fallback);
    window.open(url, '_blank', 'noopener,noreferrer');
  });
  form.addEventListener('input', () => { document.querySelector('#form-note').textContent = ''; });
  form.querySelector('[type="submit"]').disabled = false;
}

function setupFeedback(form) {
  const toggle = document.querySelector('.try-quote');
  const text = document.querySelector('.quote-text');
  const author = document.querySelector('.quote b');
  const title = document.querySelector('.quote span');
  const actions = document.querySelector('.feedback-actions');
  const share = actions.querySelector('a');
  const initial = {title: title.textContent, text: text.textContent, button: toggle.firstChild.data};
  function edit(open) {
    form.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    actions.hidden = open || !author.textContent;
    if (open) form.elements.by.focus();
    else toggle.focus();
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => edit(form.hidden));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const by = form.elements.by.value.trim();
    const feedback = form.elements.review.value.trim();
    if (!by || !feedback) {
      const field = by ? form.elements.review : form.elements.by;
      field.value = '';
      field.reportValidity();
      return;
    }
    title.textContent = arabic ? 'مسودة رأيك' : 'Your draft';
    text.textContent = feedback;
    author.textContent = by;
    toggle.firstChild.data = arabic ? 'تعديل' : 'Edit';
    share.href = whatsappLink([arabic ? 'رأيي في واو تيك' : 'Feedback for WowTech', by, feedback].join('\n'));
    edit(false);
    share.focus();
  });
  document.querySelectorAll('.clear-quote').forEach(btn => btn.addEventListener('click', () => {
    form.reset();
    text.textContent = initial.text;
    title.textContent = initial.title;
    toggle.firstChild.data = initial.button;
    author.textContent = '';
    share.removeAttribute('href');
    edit(false);
  }));
}

const form = document.querySelector('#project-form');
if (form) setupConsultation(form);
setupNavigation();
const graph = document.querySelector('.graph');
if (graph) setupGraph(graph);
const feedback = document.querySelector('.quote-editor');
if (feedback) setupFeedback(feedback);
document.querySelectorAll('.clients-grid, .benefits-grid').forEach(setupRail);
setupMotion();

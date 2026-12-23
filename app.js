'use strict';

const isArabic = document.documentElement.lang === 'ar';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Native disclosure and links continue to work if scripts are delayed or blocked.
const menu = document.querySelector('.menu-disclosure');
if (menu) {
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 800) menu.open = false;
  });
}
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

const projectForm = document.querySelector('#project-form');
if (projectForm) {
  projectForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!projectForm.reportValidity()) return;
    const values = new FormData(projectForm);
    const message = isArabic
      ? `مرحباً WowTech Solution، أود الحصول على استشارة مجانية حول مشروعي.\n\nالاسم: ${values.get('name')}\nالبريد الإلكتروني: ${values.get('email')}\nرقم الهاتف: ${values.get('phone')}\nالخدمة المطلوبة: ${values.get('service')}\nتفاصيل المشروع: ${values.get('details')}`
      : `Hello WowTech Solution, I would like a free consultation about my project.\n\nName: ${values.get('name')}\nWork email: ${values.get('email')}\nPhone: ${values.get('phone')}\nService: ${values.get('service')}\nProject details: ${values.get('details')}`;
    const note = document.querySelector('#form-note');
    if (note) {
      note.dataset.state = 'whatsapp';
      note.textContent = isArabic ? 'سيتم فتح واتساب لإرسال تفاصيل مشروعك.' : 'WhatsApp will open with your project details.';
    }
    window.location.assign(`https://wa.me/971521961007?text=${encodeURIComponent(message)}`);
  });
  projectForm.querySelector('button[type=submit]').disabled = false;
}

// Leave all touch, momentum, zoom and vertical scrolling to the browser.
// Measure physical edges so button movement also works with negative RTL scrollLeft.
function setupRail(rail) {
  const cards = Array.from(rail.children);
  if (cards.length < 2) return;
  const controls = document.createElement('div');
  controls.className = 'rail-controls';
  const rtl = getComputedStyle(rail).direction === 'rtl';
  const edge = rtl ? 'right' : 'left';
  const sign = rtl ? -1 : 1;
  const kind = rail.classList.contains('clients-grid') ? 'clients' : 'benefits';
  rail.id = kind + '-rail';
  rail.setAttribute('role', 'group');
  rail.setAttribute('aria-labelledby', kind + '-title');
  const label = kind === 'clients' ? 'client' : 'benefit';

  function button(direction, name) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = direction * sign > 0 ? '→' : '←';
    el.setAttribute('aria-label', name);
    el.setAttribute('aria-controls', rail.id);
    el.addEventListener('click', () => {
      const limit = rail.scrollWidth - rail.clientWidth;
      const position = Math.abs(rail.scrollLeft);
      const start = rail.getBoundingClientRect()[edge];
      const offsets = cards.map(card => (card.getBoundingClientRect()[edge] - start) * sign);
      const positions = direction > 0 ? offsets : offsets.reverse();
      const delta = positions.find(offset => offset * direction > 2);
      // A direct assignment works even if WebKit suspends animation frames.
      // Read the live position on every tap. Scroll events can be deferred by Safari.
      if (direction > 0 && position >= limit - 2) rail.scrollLeft = 0;
      else if (direction < 0 && position <= 2) rail.scrollLeft = sign * limit;
      else if (delta !== undefined) rail.scrollLeft += delta * sign;
      sync();
    });
    controls.appendChild(el);
  }

  button(-1, isArabic ? (kind === 'clients' ? 'العميل السابق' : 'الميزة السابقة') : 'Previous ' + label);
  const meter = document.createElement('span');
  meter.className = 'rail-meter';
  meter.setAttribute('aria-hidden', 'true');
  controls.appendChild(meter);
  button(1, isArabic ? (kind === 'clients' ? 'العميل التالي' : 'الميزة التالية') : 'Next ' + label);
  function sync() {
    const limit = rail.scrollWidth - rail.clientWidth;
    controls.hidden = limit <= 2;
    const progress = (Math.abs(rail.scrollLeft) + rail.clientWidth) / rail.scrollWidth;
    meter.style.setProperty('--progress', String(Math.min(1, progress)));
  }
  rail.parentNode.insertBefore(controls, rail);
  rail.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  window.addEventListener('pageshow', sync);
  sync();
}
document.querySelectorAll('.clients-grid, .benefits-grid').forEach(setupRail);

// Only animate elements entering view. Content is visible before JS runs and
// stays readable if observers are unavailable, suspended or interrupted.
const intro = document.querySelector('.site-intro');
if (intro && !reducedMotion.matches && window.innerWidth > 800 && !location.hash) {
  try {
    if (!sessionStorage.getItem('wow-intro-seen')) {
      sessionStorage.setItem('wow-intro-seen', '1');
      intro.hidden = false;
      window.setTimeout(() => { intro.hidden = true; }, 1200);
    }
  } catch (_) { /* Storage can be disabled. Skip the introduction. */ }
}
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.02 });
  document.querySelectorAll('.reveal, .clients-grid, .benefits-grid').forEach(el => observer.observe(el));
}

const hero = document.querySelector('.hero-shell');
const scene = document.querySelector('.scene-depth');
if (hero && scene && !reducedMotion.matches) {
  hero.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    scene.style.setProperty('--rx', `${-y * 10 + 2}deg`);
    scene.style.setProperty('--ry', `${x * 14 - 8}deg`);
  }, { passive: true });
  hero.addEventListener('pointerleave', () => {
    scene.style.setProperty('--rx', '2deg');
    scene.style.setProperty('--ry', '-8deg');
  });
}

const canvas = document.querySelector('#network-canvas');
const context = canvas && canvas.getContext && canvas.getContext('2d');
if (context) {
  let width = 0, height = 0, frame = 0, animation;
  let visible = true;
  const cols = 12, rows = 7;
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(window.devicePixelRatio || 1, width < 600 ? 1.25 : 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }
  function point(c, r, tick) {
    return {
      x: width * (.13 + c * .087) + Math.sin(tick * .00035 + r * .8 + c * .37) * 7,
      y: height * (.08 + r * .14) + Math.cos(tick * .00042 + c * .47 + r * .3) * 7
    };
  }
  function draw(tick = 0) {
    if (!width || !height) return;
    context.clearRect(0, 0, width, height);
    const nodes = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => point(c, r, tick)));
    context.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const origin = nodes[r][c];
        [[r, c + 1], [r + 1, c], [r + 1, c + (r % 2 ? 1 : -1)]].forEach(([nr, nc]) => {
          if (!nodes[nr] || !nodes[nr][nc]) return;
          const next = nodes[nr][nc];
          context.strokeStyle = c < 4 ? 'rgba(168,240,195,.055)' : 'rgba(167,243,197,.11)';
          context.beginPath();context.moveTo(origin.x, origin.y);context.lineTo(next.x, next.y);context.stroke();
        });
        if (c > 4 && (c * 7 + r * 11) % 5 === 0) {
          context.fillStyle = 'rgba(182,251,204,.3)';
          context.beginPath();context.arc(origin.x, origin.y, 1.5, 0, Math.PI * 2);context.fill();
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      const r = (i * 3) % (rows - 1), c = 4 + (i * 5) % (cols - 5);
      const start = nodes[r][c], end = nodes[r][c + 1];
      const t = (tick * .00016 + i * .227) % 1;
      const x = start.x + (end.x - start.x) * t, y = start.y + (end.y - start.y) * t;
      const glow = context.createRadialGradient(x, y, 0, x, y, 10);
      glow.addColorStop(0, 'rgba(186,255,209,.7)');
      glow.addColorStop(1, 'rgba(186,255,209,0)');
      context.fillStyle = glow;context.beginPath();context.arc(x, y, 10, 0, Math.PI * 2);context.fill();
      context.fillStyle = '#c6ffdb';context.beginPath();context.arc(x, y, 1.5, 0, Math.PI * 2);context.fill();
    }
  }
  function animate(tick) {
    if (!visible || document.hidden || reducedMotion.matches) return;
    if (++frame % 2 === 0) draw(tick);
    animation = requestAnimationFrame(animate);
  }

  function refreshAnimation() {
    cancelAnimationFrame(animation);
    if (visible && !document.hidden && !reducedMotion.matches) {
      animation = requestAnimationFrame(animate);
    } else if (reducedMotion.matches) draw();
  }
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      refreshAnimation();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', refreshAnimation);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', refreshAnimation);
  else if (reducedMotion.addListener) reducedMotion.addListener(refreshAnimation);
  refreshAnimation();
}

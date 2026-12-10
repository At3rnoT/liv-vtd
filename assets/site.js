const burger = document.querySelector('.burger');
burger?.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  burger.setAttribute('aria-expanded', open);
});
const header = document.querySelector('.top');
const onScroll = () => header.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', onScroll, { passive: true }); onScroll();

// full-screen photo viewer
document.querySelectorAll('[data-lightbox]').forEach((grid) => {
  const links = [...grid.querySelectorAll('a')];
  links.forEach((a, start) => a.addEventListener('click', (e) => {
    e.preventDefault();
    let i = start, x = null;
    const box = document.createElement('dialog');
    box.className = 'viewer';
    box.innerHTML = '<img alt=""><button class="x">×</button><button class="p">‹</button><button class="n">›</button><span class="c"></span>';
    const [img, close, prev, next, count] = box.children;
    close.setAttribute('aria-label', grid.dataset.close);
    prev.setAttribute('aria-label', grid.dataset.prev);
    next.setAttribute('aria-label', grid.dataset.next);
    const show = (n) => { i = (n + links.length) % links.length; img.src = links[i].href; img.alt = links[i].querySelector('img')?.alt || ''; count.textContent = `${i + 1} / ${links.length}`; [i + 1, i - 1].forEach((k) => { new Image().src = links[(k + links.length) % links.length].href; }); };
    close.onclick = () => box.close();
    prev.onclick = () => show(i - 1);
    next.onclick = () => show(i + 1);
    box.onclick = (ev) => { if (ev.target === box) box.close(); };
    box.onkeydown = (ev) => { if (ev.key === 'ArrowLeft') show(i - 1); if (ev.key === 'ArrowRight') show(i + 1); };
    box.ontouchstart = (ev) => { x = ev.touches[0].clientX; };
    box.ontouchend = (ev) => { const d = ev.changedTouches[0].clientX - x; if (Math.abs(d) > 50) show(i + (d < 0 ? 1 : -1)); };
    box.onclose = () => box.remove();
    show(i);
    document.body.append(box);
    box.showModal();
  }));
});

// contact form: sends through Web3Forms when a key is set, otherwise opens the e-mail app
const form = document.getElementById('contact-form');
form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (d.botcheck) return;
  const { key, email, sending, success, error } = form.dataset;
  const status = form.querySelector('.status');
  if (!key) {
    const body = `${d.message}\n\n${d.name}\n${d.email}\n${d.location}`;
    location.href = `mailto:${email}?subject=${encodeURIComponent('Spolupráca – ' + d.name)}&body=${encodeURIComponent(body)}`;
    return;
  }
  const button = form.querySelector('button');
  button.disabled = true; status.textContent = sending;
  try {
    const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...d, access_key: key, subject: `livtd – ${d.name}` }) });
    if (!(await res.json()).success) throw new Error();
    form.reset(); status.textContent = success;
  } catch { status.textContent = error; }
  button.disabled = false;
});

// recommendations carousel: the active card sits in the middle, its neighbours on both sides; loops around
document.querySelectorAll('[data-carousel]').forEach((root) => {
  const track = root.querySelector('.track');
  let slides = [...track.children];
  if (slides.length < 2) return;
  while (slides.length < 3) slides = slides.concat(slides.map((s) => { const c = s.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.append(c); return c; }));
  const n = slides.length;
  const real = Math.max(1, slides.filter((s) => s.getAttribute('aria-hidden') !== 'true').length);
  root.classList.add('on');
  root.tabIndex = 0;
  const bar = document.createElement('div');
  bar.className = 'arrows';
  bar.innerHTML = '<button type="button" class="prev">‹</button><span class="dots"></span><button type="button" class="next">›</button>';
  root.append(bar);
  const [prev, dotsBox, next] = bar.children;
  prev.setAttribute('aria-label', root.dataset.prev);
  next.setAttribute('aria-label', root.dataset.next);
  const dots = Array.from({ length: real }, (_, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', String(k + 1)); b.onclick = () => go(k); dotsBox.append(b); return b; });
  let active = 0;
  const offset = (k) => { let d = (k - active) % n; if (d > n / 2) d -= n; if (d < -n / 2) d += n; return d; };
  const layout = (first) => {
    slides.forEach((s, k) => {
      const o = offset(k), old = Number(s.dataset.pos ?? o);
      s.classList.toggle('jump', !!first || Math.abs(o - old) > 1);
      s.style.setProperty('--o', Math.max(-2, Math.min(2, o)));
      s.dataset.pos = Math.abs(o) > 1 ? 'x' : o;
      if (o === 0) s.removeAttribute('inert'); else s.setAttribute('inert', '');
    });
    dots.forEach((d, k) => k === active % real ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    requestAnimationFrame(() => slides.forEach((s) => s.classList.remove('jump')));
  };
  // every card gets the height of the tallest one, so the row stays symmetrical
  const fit = () => { track.style.removeProperty('--h'); slides.forEach((s) => { s.style.position = 'static'; s.style.height = 'auto'; });
    const h = Math.max(...slides.map((s) => s.offsetHeight)); slides.forEach((s) => { s.style.position = ''; s.style.height = ''; }); track.style.setProperty('--h', h + 'px'); };
  const go = (k) => { active = (k + n) % n; layout(false); };
  prev.onclick = () => go(active - 1);
  next.onclick = () => go(active + 1);
  slides.forEach((s, k) => s.addEventListener('click', () => { const o = offset(k); if (o) go(k); }));
  root.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); } if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); } });
  let x0 = null;
  track.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
  addEventListener('pointerup', (e) => { if (x0 === null) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 50) go(active + (d < 0 ? 1 : -1)); });
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);
  fit(); layout(true);
  addEventListener('load', fit);
});

// sections fade in softly while scrolling
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('main > section:not(.hero-id)').forEach((s) => { s.classList.add('reveal'); io.observe(s); });
}

// photos sharpen up from a blurred preview as they arrive
document.querySelectorAll('img.lq').forEach((img) => {
  if (img.complete && img.naturalWidth) return;
  img.addEventListener('load', () => img.classList.add('ld'), { once: true });
});

// remember the language; offer English to visitors whose browser is set to English
(() => {
  const sw = document.querySelector('.top .lang');
  if (!sw) return;
  const get = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
  const set = (v) => { try { localStorage.setItem('lang', v); } catch {} };
  sw.addEventListener('click', () => set(sw.hreflang));
  if (document.documentElement.lang !== 'sk' || get() || !/^en/i.test(navigator.language || '')) return;
  const bar = document.createElement('div');
  bar.className = 'lang-hint';
  bar.innerHTML = `<span>This website is also available in English.</span><a href="${sw.href}">Switch to English</a><button type="button" aria-label="Close">×</button>`;
  bar.querySelector('a').addEventListener('click', () => set('en'));
  bar.querySelector('button').onclick = () => { set('sk'); bar.remove(); };
  document.body.append(bar);
})();

// home and Creative pages: one mouse-wheel / trackpad scroll moves to the next section (and back)
(() => {
  if (!document.body.matches('.home, .snap') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const parts = () => [...document.querySelectorAll('main > section, main > .invite, footer')];
  const top = (el) => el.getBoundingClientRect().top + scrollY;
  let until = 0, last = 0, wanted = null;
  const jump = (y) => { const max = document.documentElement.scrollHeight - innerHeight; wanted = Math.max(0, Math.min(y, max)); scrollTo({ top: wanted, behavior: 'smooth' }); until = performance.now() + 1000; };
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX) || e.target.closest?.('dialog, textarea, input') || document.querySelector('dialog[open]')) return;
    const now = performance.now(), gap = now - last; last = now;
    if (now < until || (gap < 120 && wanted !== null && Math.abs(scrollY - wanted) > 2)) { e.preventDefault(); if (now < until + 150) until = Math.max(until, now + 150); return; }
    const dir = Math.sign(e.deltaY); if (!dir) return;
    const list = parts(), y = scrollY, vh = innerHeight, tol = 4;
    let i = 0; list.forEach((s, k) => { if (top(s) <= y + tol) i = k; });
    const cur = list[i], t = top(cur), b = t + cur.offsetHeight;
    if (dir > 0) {
      if (y + vh < b - tol) return;                       // still reading this section: normal scrolling
      const next = list[i + 1]; if (!next) return;
      e.preventDefault(); jump(top(next));
    } else {
      if (y > t + tol) { if (cur.offsetHeight > vh + tol) return; e.preventDefault(); return jump(t); }
      const prev = list[i - 1]; if (!prev) return;
      e.preventDefault(); jump(prev.offsetHeight > vh + tol ? top(prev) + prev.offsetHeight - vh : top(prev));
    }
  }, { passive: false });
})();

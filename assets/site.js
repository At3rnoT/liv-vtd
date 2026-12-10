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
    box.innerHTML = '<img alt=""><button class="x">×</button><button class="p">‹</button><button class="n">›</button>';
    const [img, close, prev, next] = box.children;
    close.setAttribute('aria-label', grid.dataset.close);
    prev.setAttribute('aria-label', grid.dataset.prev);
    next.setAttribute('aria-label', grid.dataset.next);
    const show = (n) => { i = (n + links.length) % links.length; img.src = links[i].href; img.alt = links[i].querySelector('img')?.alt || ''; };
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
    location.href = `mailto:${email}?subject=${encodeURIComponent('Fotenie – ' + d.name)}&body=${encodeURIComponent(body)}`;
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

// recommendations carousel: arrows, dots, keyboard and swipe (native scrolling)
document.querySelectorAll('[data-carousel]').forEach((root) => {
  const track = root.querySelector('.track');
  const slides = [...track.children];
  const bar = document.createElement('div');
  bar.className = 'arrows';
  bar.innerHTML = '<button type="button" class="prev">‹</button><span class="dots"></span><button type="button" class="next">›</button>';
  root.append(bar);
  const [prev, dotsBox, next] = bar.children;
  prev.setAttribute('aria-label', root.dataset.prev);
  next.setAttribute('aria-label', root.dataset.next);
  const dots = slides.map((_, n) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', String(n + 1)); b.onclick = () => go(n); dotsBox.append(b); return b; });
  const current = () => { const mid = track.scrollLeft + track.clientWidth / 2; return slides.reduce((best, s, n) => Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid) < Math.abs(slides[best].offsetLeft + slides[best].offsetWidth / 2 - mid) ? n : best, 0); };
  const go = (n) => { n = Math.max(0, Math.min(slides.length - 1, n)); const s = slides[n]; track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' }); };
  const fit = (n) => { const cs = getComputedStyle(track); track.style.height = slides[n].offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 'px'; };
  const sync = () => { const n = current(); fit(n); dots.forEach((d, k) => k === n ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')); };
  prev.onclick = () => go(current() - 1);
  next.onclick = () => go(current() + 1);
  track.addEventListener('scroll', sync, { passive: true });
  track.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); } if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); } });
  addEventListener('resize', sync);
  sync();
});

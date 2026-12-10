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

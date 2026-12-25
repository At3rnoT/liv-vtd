// Turns the files in content/ and media/ into the finished website in dist/.
// Runs automatically on GitHub after every change. You never need to edit this to add content.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { marked } from 'marked';

const PREVIEW = !!process.env.PREVIEW; // links point at index.html, so pages open straight from disk
const DIST = 'dist';
const CACHE = '.cache';
const warnings = [];
const allRoutes = new Set();

const read = (p, fallback = {}) => {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return fallback; throw new Error(`Problem in ${p}: ${e.message}`); }
};
const folder = (dir) => !fs.existsSync(dir) ? [] : fs.readdirSync(dir).filter(f => f.endsWith('.json'))
  .map(f => ({ ...read(path.join(dir, f)), slug: slugify(f.replace(/\.json$/, '')) }));
const ASSET_V = crypto.createHash('sha1').update(fs.readFileSync('assets/style.css')).update(fs.readFileSync('assets/site.js')).digest('hex').slice(0, 8);
const slugify = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page';
const areas = folder('content/areas').filter(a => a.published !== false).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paras = (s) => String(s ?? '').split(/\n\s*\n/).filter(x => x.trim()).map(x => `<p>${esc(x.trim()).replace(/\n/g, '<br class="dbr">')}</p>`).join('');
const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? esc(u) : '';

const S = read('content/settings.json');
const home = read('content/home.json');
const about = read('content/about.json');
const portfolio = read('content/portfolio.json');
const contact = read('content/contact.json');
const reviews = read('content/reviews.json');
const education = read('content/education.json');
const partners = read('content/partners.json');
const creative = read('content/creative.json');
const iwoc = read('content/iwoc.json');
const iwocSlug = 'neviditelna-vaha-starostlivosti';
const iwocRoute = `areas/${iwocSlug}/`;
const iwocArea = areas.find(a => a.slug === iwocSlug);
const services = read('content/services.json');
const galleries = folder('content/galleries').filter(g => g.published !== false)
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.title_sk).localeCompare(String(b.title_sk)));
const posts = folder('content/blog').filter(p => p.published === true)
  .sort((a, b) => String(b.date).localeCompare(String(a.date)));

const UI = {
  sk: { skip: 'Preskočiť na obsah', project: 'Pozrieť projekt', back: 'Späť na kreatívu', area_soon: 'Ukážky práce tu čoskoro pribudnú.', back_home: 'Späť na domov', li_all: 'Všetky odporúčania na LinkedIne', li_one: 'Na LinkedIne', home: 'Domov', portfolio: 'Portfólio', creative: 'Kreatíva', albums: 'Albumy', prev_r: 'Predchádzajúce odporúčanie', next_r: 'Ďalšie odporúčanie', more_creative: 'Celý kreatívny výber', cert: 'Certifikát',  about: 'O mne', blog: 'Blog', contact: 'Kontakt', menu: 'Menu',
    view: 'Pozrieť galériu', all: 'Celé portfólio', more: 'Viac o mne', write: 'Napíš mi', selected: 'Vybrané momenty', stories: 'Príbehy',
    read: 'Čítať', soon: 'Čoskoro pribudnú prvé príbehy.', name: 'Tvoje meno / názov značky', email: 'Tvoj e-mail', place: 'Predmet spolupráce', message: 'Povedz mi viac o svojej predstave',
    send: 'Odoslať správu', sending: 'Odosielam…', error: 'Správu sa nepodarilo odoslať. Napíš mi, prosím, e-mailom.',
    privacy: 'Údaje z formulára sa použijú len na odpoveď na tvoju správu a doručí ich služba Web3Forms.',
    mailapp: 'Tlačidlo otvorí tvoju e-mailovú aplikáciu.', open_form: 'Otvoriť formulár v novom okne', top: 'Späť hore', also: 'Ďalšie galérie', close: 'Zavrieť', prev: 'Predchádzajúca', next: 'Ďalšia', photo: 'fotografia', notfound: 'Stránka sa nenašla' },
  en: { skip: 'Skip to content', project: 'View project', back: 'Back to creative', area_soon: 'Samples of my work will be added here soon.', back_home: 'Back to home', li_all: 'All recommendations on LinkedIn', li_one: 'On LinkedIn', home: 'Home', portfolio: 'Portfolio', creative: 'Creative', albums: 'Albums', prev_r: 'Previous recommendation', next_r: 'Next recommendation', more_creative: 'Full creative selection', cert: 'Certificate',  about: 'About', blog: 'Blog', contact: 'Contact', menu: 'Menu',
    view: 'View gallery', all: 'Full portfolio', more: 'More about me', write: 'Write to me', selected: 'Selected moments', stories: 'Stories',
    read: 'Read', soon: 'The first stories are coming soon.', name: 'Your name / brand name', email: 'Your e-mail', place: 'Subject of collaboration', message: 'Tell me more about your idea',
    send: 'Send message', sending: 'Sending…', error: 'The message could not be sent. Please write to me by e-mail.',
    privacy: 'Your details are used only to reply to you and are delivered by the Web3Forms service.',
    mailapp: 'The button opens your e-mail app.', open_form: 'Open the form in a new window', top: 'Back to top', also: 'More galleries', close: 'Close', prev: 'Previous', next: 'Next', photo: 'photograph', notfound: 'Page not found' },
};

// ---------- photos: resize once, serve small files to phones ----------
const images = new Map();
async function prepare(src) {
  if (!src || images.has(src)) return;
  const file = path.join('.', decodeURIComponent(src.replace(/^\//, '')));
  if (!file.startsWith('media' + path.sep) || !fs.existsSync(file)) { warnings.push(`Photo not found: ${src}`); images.set(src, null); return; }
  try {
    const buf = fs.readFileSync(file);
    const id = slugify(path.parse(file).name) + '-' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
    const meta = await sharp(buf).metadata();
    const turned = (meta.orientation || 1) >= 5;
    const [w, h] = turned ? [meta.height, meta.width] : [meta.width, meta.height];
    const sizes = [...new Set([640, 1200, 2000].map(s => Math.min(s, w)))];
    for (const s of sizes) {
      const name = `${id}-${s}.webp`;
      const cached = path.join(CACHE, name);
      if (!fs.existsSync(cached)) await sharp(buf).rotate().resize({ width: s }).webp({ quality: 80 }).toFile(cached);
      fs.copyFileSync(cached, path.join(DIST, 'img', name));
    }
    const lq = meta.hasAlpha ? '' : 'data:image/webp;base64,' + (await sharp(buf).rotate().resize({ width: 24 }).blur(.6).webp({ quality: 30 }).toBuffer()).toString('base64');
    images.set(src, { id, sizes, w, h, lq });
  } catch (e) { warnings.push(`Could not read photo ${src} (use JPG, PNG or WEBP): ${e.message}`); images.set(src, null); }
}
const fileOf = (i, s) => `img/${i.id}-${s}.webp`;
function pic(root, src, alt = '', sizes = '100vw', cls = '', eager = false) {
  const i = images.get(src);
  if (!i) return `<span class="ph ${cls}" role="img" aria-label="${esc(alt)}"></span>`;
  return `<img class="${i.lq ? `lq ${cls}` : cls}"${i.lq ? ` style="background-image:url(${i.lq})"` : ''} src="${root}${fileOf(i, i.sizes[Math.min(1, i.sizes.length - 1)])}" srcset="${i.sizes.map(s => `${root}${fileOf(i, s)} ${s}w`).join(', ')}" sizes="${sizes}" width="${i.w}" height="${i.h}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
}

// ---------- page frame ----------
function render(lang, route, { title, description, image, body, cls = '', canonicalRoute = route }) {
  if (canonicalRoute === route) allRoutes.add(route);
  const t = UI[lang];
  const other = lang === 'sk' ? 'en' : 'sk';
  const dir = (lang === 'en' ? 'en/' : '') + route;
  const root = '../'.repeat(dir.split('/').filter(Boolean).length);
  const href = (r, l = lang) => (root + (l === 'en' ? 'en/' : '') + r + (PREVIEW ? 'index.html' : '')) || './';
  const base = String(S.site_url || '').replace(/\/$/, '');
  const abs = (l) => `${base}/${l === 'en' ? 'en/' : ''}${canonicalRoute}`;
  const L = (o, k) => o?.[`${k}_${lang}`] || o?.[`${k}_sk`] || '';
  const nav = [['', t.home], ['#areas', t.creative], ['contact/', t.contact]];
  const current = (r) => r === route || (r && route.startsWith(r)) ? ' aria-current="page"' : '';
  const ctx = { lang, t, root, href, L };
  const og = images.get(image || home.hero_image);
  const fullTitle = title ? `${title} – ${S.site_name}` : L(S, 'seo_title');
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description || L(S, 'seo_description'))}">
<meta name="keywords" content="${esc(S.seo_keywords)}">
<link rel="canonical" href="${esc(abs(lang))}">
<link rel="alternate" hreflang="sk" href="${esc(abs('sk'))}">
<link rel="alternate" hreflang="en" href="${esc(abs('en'))}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description || L(S, 'seo_description'))}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(abs(lang))}">
<meta property="og:locale" content="${lang === 'sk' ? 'sk_SK' : 'en_US'}">
<meta property="og:site_name" content="${esc(S.site_name)}">
${og ? `<meta property="og:image" content="${esc(base)}/${fileOf(og, og.sizes.at(-1))}">\n<meta property="og:image:width" content="${og.sizes.at(-1)}">\n<meta name="twitter:card" content="summary_large_image">` : ''}
${route === '' ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Person', name: S.owner_name, alternateName: S.site_name, jobTitle: lang === 'sk' ? 'Fotografka a tvorkyňa obsahu' : 'Photographer & content creator', url: base || undefined, email: S.email || undefined, image: og ? `${base}/${fileOf(og, og.sizes.at(-1))}` : undefined, address: { '@type': 'PostalAddress', addressLocality: 'Bratislava', addressCountry: 'SK' }, sameAs: [S.instagram, S.linkedin].filter(Boolean), description: L(S, 'seo_description') }).replace(/</g, '\\u003c')}</script>` : ''}
${/^[a-z0-9]+$/i.test(S.cf_analytics_token || '') ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${S.cf_analytics_token}"}'></script>` : ''}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%231a1716'/%3E%3Ctext x='16' y='23' font-family='serif' font-size='22' text-anchor='middle' fill='%23efe8de'%3El%3C/text%3E%3C/svg%3E">
<script>document.documentElement.className='js'</script>
<link rel="stylesheet" href="${root}assets/style.css?v=${ASSET_V}">
</head>
<body class="${cls}">
<a class="skip" href="#main">${t.skip}</a>
<header class="top">
  <a class="logo" href="${href('')}">${esc(S.site_name)}</a>
  <button class="burger" aria-expanded="false" aria-controls="nav">${t.menu}</button>
  <nav id="nav">${nav.map(([r, n]) => `<a href="${r[0] === '#' ? href('') + r : href(r)}"${current(r)}>${n}</a>`).join('')}<a class="lang" href="${href(route, other)}" hreflang="${other}">${other.toUpperCase()}</a></nav>
</header>
<main id="main">${body(ctx)}</main>
<footer>
  <p class="big">${esc(S.owner_name)}</p>
  <p class="links">${S.email ? `<a href="mailto:${esc(S.email)}">E-mail</a>` : ''}${safeUrl(S.instagram) ? `<a href="${safeUrl(S.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}${safeUrl(S.linkedin) ? `<a href="${safeUrl(S.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>` : ''}</p>
  <p class="small">© ${new Date().getFullYear()} ${esc(S.site_name)} · <a href="#">${t.top} ↑</a></p>
</footer>
<script src="${root}assets/site.js?v=${ASSET_V}" defer></script>
</body>
</html>`;
  const out = path.join(DIST, dir);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), html);
}

// ---------- building blocks ----------
const cards = ({ L, root, href, t }, list, base, kicker) => `<div class="cards">${list.map(g => `
  <a class="card" href="${href(`${base}/${g.slug}/`)}">
    ${pic(root, g.cover || g.photos?.[0], L(g, 'title'), '(max-width: 700px) 90vw, 33vw')}
    <span class="card-text"><span class="kicker">${esc(kicker(g, L))}</span><span class="card-title">${esc(L(g, 'title'))}</span><span class="more">${base === 'blog' ? t.read : t.view} →</span></span>
  </a>`).join('')}</div>`;
const galleryKicker = (g, L) => [L(g, 'country'), g.year].filter(Boolean).join(' · ');
const postKicker = (p) => p.date ? String(p.date).slice(0, 10).split('-').reverse().join('. ') : '';
const grid = ({ root, t }, photos = [], title = '') => `<div class="grid" data-lightbox data-close="${t.close}" data-prev="${t.prev}" data-next="${t.next}">${photos.filter(Boolean).map((p, n) => {
  const i = images.get(p);
  const r = i ? (i.w / i.h).toFixed(3) : 0.75;
  const alt = `${title} – ${t.photo} ${n + 1}`;
  return `<a style="--r:${r}" href="${i ? root + fileOf(i, i.sizes.at(-1)) : '#'}">${pic(root, p, alt, '(max-width: 700px) 100vw, 40vw')}</a>`;
}).join('')}</div>`;
const lightboxAttrs = (t) => `data-lightbox data-close="${t.close}" data-prev="${t.prev}" data-next="${t.next}"`;
const quotes = ({ L, root, t }) => !reviews.items?.length ? '' : `<section class="words" id="reviews">
  <h2 class="center">${esc(L(reviews, 'title'))}</h2>${L(reviews, 'intro') ? `<p class="center sub">${esc(L(reviews, 'intro'))}</p>` : ''}
  <div class="carousel" data-carousel data-prev="${esc(t.prev_r)}" data-next="${esc(t.next_r)}">
    <div class="track" tabindex="0">${reviews.items.map(r => `<figure class="slide">
      <div class="who">${r.photo ? pic(root, r.photo, r.name, '80px', 'avatar') : ''}<figcaption><b>${esc(r.name)}</b>${L(r, 'role') ? `<span>${esc(L(r, 'role'))}</span>` : ''}</figcaption></div>
      <blockquote${String(L(r, 'quote')).length > 450 ? ' class="long"' : ''}>${paras(L(r, 'quote'))}</blockquote>${safeUrl(r.link) ? `<a class="link" href="${safeUrl(r.link)}" target="_blank" rel="noopener">${t.li_one} ↗</a>` : ''}</figure>`).join('')}</div>
  </div></section>`;
const educationBlock = ({ L, root, t }) => !(education.schools?.length || education.certificates?.length) ? '' : `<section class="edu" id="education">
  <h2 class="center">${esc(L(education, 'title'))}</h2>${L(education, 'intro') ? `<p class="center sub">${esc(L(education, 'intro'))}</p>` : ''}
  <div class="edu-cols">
  ${education.certificates?.length ? `<div class="edu-col edu-certs">${L(education, 'certs_title') ? `<h3 class="sub-title">${esc(L(education, 'certs_title'))}</h3>` : ''}<div class="certs" ${lightboxAttrs(t)}>${education.certificates.map(x => {
    const i = images.get(x.image);
    return `<figure style="--ar:${i ? (i.w / i.h).toFixed(4) : 1}"><a href="${i ? root + fileOf(i, i.sizes.at(-1)) : '#'}">${pic(root, x.image, L(x, 'title'), '(max-width: 700px) 90vw, 28rem')}</a>
    <figcaption><b>${esc(L(x, 'title'))}</b><span class="kicker">${esc([L(x, 'issuer'), x.year].filter(Boolean).join(' · '))}</span></figcaption></figure>`;
  }).join('')}</div></div>` : ''}
  ${education.schools?.length ? `<div class="edu-col edu-schools">${L(education, 'schools_title') ? `<h3 class="sub-title">${esc(L(education, 'schools_title'))}</h3>` : ''}<div class="tiles">${education.schools.map(x => `<div class="tile-wrap">
    <div class="tile${x.fill ? ' fill' : ''}">${pic(root, x.logo, L(x, 'name'), '160px')}</div>
    <p class="tile-name">${esc(L(x, 'name'))}</p>${L(x, 'detail') ? `<p class="tile-detail">${esc(L(x, 'detail'))}</p>` : ''}</div>`).join('')}</div></div>` : ''}
  </div></section>`;
const partnersBlock = ({ L, root }) => !partners.items?.length ? '' : `<section class="partners" id="partners">
  <h2 class="center">${esc(L(partners, 'title'))}</h2>${L(partners, 'intro') ? `<p class="center sub">${esc(L(partners, 'intro'))}</p>` : ''}
  <ul class="logos">${partners.items.map(x => { const inner = pic(root, x.logo, x.name, '200px'); const u = safeUrl(x.link);
    return `<li title="${esc(x.name)}">${u ? `<a href="${u}" target="_blank" rel="noopener">${inner}</a>` : inner}</li>`; }).join('')}</ul></section>`;
const servicesBlock = ({ L, root, href, t }) => !areas.length ? '' : `<section class="services world" id="services">
  ${L(home, 'world_title') ? `<div id="areas" class="world-intro"><h2>${esc(L(home, 'world_title'))}</h2>${paras(L(home, 'world_text'))}</div>` : ''}
  <div class="offer n${areas.length % 3 === 0 ? 3 : 4}">${areas.map(x => `<a class="offer-item" href="${href(`areas/${x.slug}/`)}">${pic(root, x.photo, L(x, 'title'), '(max-width: 700px) 80vw, 22vw')}<span class="offer-text"><b>${esc(L(x, 'title'))}</b><span>${esc(L(x, 'text'))}</span></span></a>`).join('')}</div>
  ${L(services, 'outro') ? `<p class="center outro">${esc(L(services, 'outro')).replace(/\n/g, '<br>')}</p>` : ''}
  <p class="center"><a class="button" href="${href('contact/')}">${esc(L(services, 'button') || t.write)}</a></p></section>`;
const creativeBlock = (c, { full = false } = {}) => {
  const { L, t } = c;
  const photos = full ? creative.photos : (creative.home_photos?.length ? creative.home_photos : creative.photos);
  if (!photos?.length) return '';
  return `<section class="taupe" id="creative">${full ? '' : `<h2 class="center">${esc(L(creative, 'title'))}</h2>${L(creative, 'intro') ? `<p class="center sub">${esc(L(creative, 'intro'))}</p>` : ''}`}
  ${grid(c, photos, L(creative, 'title'))}${full ? '' : `<p class="center"><a class="link" href="${c.href('creative/')}">${t.more_creative} →</a></p>`}</section>`;
};
const invitation = () => '';
const heading = (title, sub = '') => `<section class="page-head"><h1>${esc(title)}</h1>${sub ? paras(sub) : ''}</section>`;

function iwocBody(c, title) {
  const { L, lang, root, t } = c;
  const s = lang === 'sk';
  const tx = (k) => esc(L(iwoc, k));
  const photo = (src, alt, sizes = '(max-width: 760px) 90vw, 35vw') => {
    const i = images.get(src);
    return `<a class="iwoc-img" href="${i ? root + fileOf(i, i.sizes.at(-1)) : '#'}">${pic(root, src, alt, sizes)}</a>`;
  };
  const illustration = (src, alt) => `<div class="iwoc-art" ${lightboxAttrs(t)}>${photo(src, alt)}</div>`;
  const list = (k) => `<ul>${L(iwoc,k).split('\n').filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const women = s ? 'Ženy' : 'Women', men = s ? 'Muži' : 'Men';
  const format = (n, unit) => `${String(n).replace('.',s ? ',' : '.')} ${unit}`;
  const bars = (rows, max=100, unit='%') => `<div class="iwoc-bars">${rows.map(([label, w, m]) => `<div class="iwoc-pair">${label ? `<h4>${esc(label)}</h4>` : ''}${[[women,w,'women'],[men,m,'men']].map(([who,n,gender]) => `<div class="iwoc-bar-row"><span class="iwoc-bar-label">${who}</span><div class="iwoc-track" aria-hidden="true"><span class="iwoc-fill ${gender}" style="width:${n/max*100}%"></span></div><b>${format(n,unit)}</b></div>`).join('')}</div>`).join('')}</div>`;
  const source = (url, label, details='') => `<p class="iwoc-source">${s?'Zdroj':'Source'}: <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>${details ? ` · ${esc(details)}` : ''}</p>`;
  const index25='https://eige.europa.eu/publications-resources/publications/gender-equality-index-2025-sharper-data-changing-world';
  const survey='https://eige.europa.eu/publications-resources/publications/sharing-care-closing-gender-gaps-care-survey-2024';
  const index21='https://eige.europa.eu/publications-resources/toolkits-guides/gender-equality-index-2021-report/gender-differences-household-chores';
  const merchAlts = {"/media/neviditelna-vaha-starostlivosti/ciapka-panda.jpg":["Šiltovka s ilustráciou pandy červenej","Cap with a red panda illustration"],"/media/neviditelna-vaha-starostlivosti/tricko-zozadu-ram-2.webp":["Tričko zozadu s nápisom You’re not helping me, you live here too.","Back of a T-shirt with the slogan You’re not helping me, you live here too."],"/media/neviditelna-vaha-starostlivosti/ciapka-vydra.jpg":["Šiltovka s ilustráciou vydry","Cap with an otter illustration"],"/media/neviditelna-vaha-starostlivosti/tricko-obojstranne-kremove.webp":["Mockup trička s vydrou spredu a zozadu","Front and back of the otter T-shirt concept"],"/media/neviditelna-vaha-starostlivosti/ciapky.jpg":["Šiltovky s ilustráciou mačky","Caps with a cat illustration"]};
  const merchLabel = s ? 'Galéria merchu' : 'Merchandise gallery';
  const merchPhotos = (iwoc.merch_photos || []).filter(Boolean);
  const merchCarousel = `<div class="iwoc-merch-carousel" data-iwoc-carousel data-slide-label="${s?'Fotografia':'Photo'}" role="region" aria-label="${merchLabel}">
<div class="iwoc-merch-track" tabindex="0" aria-label="${merchLabel}" ${lightboxAttrs(t)}>${merchPhotos.map(src => photo(src,merchAlts[src]?.[s?0:1] || merchLabel,'(max-width: 600px) 78vw, 33vw')).join('')}</div>
<div class="arrows iwoc-merch-controls" hidden><button type="button" class="prev" aria-label="${t.prev}">‹</button><span class="dots" role="group" aria-label="${s?'Výber fotografie':'Choose photo'}"></span><button type="button" class="next" aria-label="${t.next}">›</button></div>
</div>`;

  return `<article class="iwoc">
<header class="page-head iwoc-head"><p class="kicker">${tx('type')}</p><h1>${esc(title)}</h1><div class="iwoc-intro">${paras(L(creative,'project_text'))}</div></header>
<section class="iwoc-wrap iwoc-equality"><h2>${tx('feminist_title')}</h2><div class="iwoc-comparison"><div><h3>${tx('means_title')}</h3>${list('means')}</div><div><h3>${tx('not_title')}</h3>${list('not')}</div></div></section>
<section class="iwoc-wrap iwoc-feature iwoc-visual">
<div class="iwoc-feature-copy"><h2>${tx('visual_title')}</h2>${paras(L(iwoc,'visual_text'))}</div>
${illustration(iwoc.otter_photo,s?'Vydra s toastom – Cook today or romanticise toast.':'Otter with toast – Cook today or romanticise toast.')}
</section>
<section class="iwoc-wrap iwoc-opening"><div class="iwoc-merch-copy"><h2>${tx('merch_title')}</h2>${paras(L(iwoc,'merch_text'))}</div>${merchCarousel}</section>
<section class="iwoc-wrap iwoc-feature iwoc-data iwoc-reverse iwoc-purple">
<div class="iwoc-feature-copy iwoc-feature-intro"><h2>${tx('cats_title')}</h2>${paras(L(iwoc,'cats_text'))}</div>
${illustration(iwoc.cats_photo,s?'Mačka s klbkom vlny – You’re not helping me, you live here too.':'Cat with a ball of yarn – You’re not helping me, you live here too.')}
<div class="iwoc-feature-copy iwoc-feature-stats">
<div class="iwoc-chart"><h3>${s?'Každodenné vykonávanie domácich prác v EÚ':'Daily housework in the EU'}</h3>
<p class="iwoc-chart-unit">${s?'Podiel populácie vo veku 16 – 74 rokov':'Share of the population aged 16–74'}</p>
${bars([[s?'Celková populácia':'Overall population',59,33],[s?'Páry bez detí':'Couples without children',57,33],[s?'Páry s deťmi':'Couples with children',67,33]])}
${source(index25,'EIGE Gender Equality Index 2025',s?'CARE Survey 2024, graf 24':'CARE Survey 2024, figure 24')}
</div>
<div class="iwoc-chart"><h3>${s?'Podiel ľudí žijúcich s partnerom, ktorí vnímajú domáce práce ako rovnomerne rozdelené':'Share of people living with a partner who consider household chores equally divided'}</h3>
${bars([['',26,41]])}
${source(survey,'EIGE, CARE Survey 2024',s?'správa 2026, graf 39':'2026 report, figure 39')}
</div></div></section>
<section class="iwoc-wrap iwoc-feature iwoc-data iwoc-rust">
<div class="iwoc-feature-copy iwoc-feature-intro"><h2>${tx('panda_title')}</h2>${paras(L(iwoc,'panda_text'))}</div>
${illustration(iwoc.panda_photo,s?'Panda červená s účtami – Pay the bills or enjoy the candlelight.':'Red panda with bills – Pay the bills or enjoy the candlelight.')}
<div class="iwoc-feature-copy iwoc-feature-stats">
<div class="iwoc-chart"><h3>${s?'Priemerný denný čas venovaný domácim prácam u zamestnaných ľudí':'Average daily time spent on housework among employed people'}</h3>
${bars([['',2.3,1.6]],3,'h')}
<p class="iwoc-chart-unit">${s?'Stupnica: 0 – 3 hodiny':'Scale: 0–3 hours'}</p>
${source(index21,'EIGE Gender Equality Index 2021')}
</div>
<div class="iwoc-chart"><h3>${s?'Zamestnaní ľudia pravidelne vykonávajúci neplatené domáce práce':'Employed people regularly doing unpaid housework'}</h3>
<p class="iwoc-chart-unit">${s?'Denne alebo niekoľkokrát týždenne':'Daily or several times a week'}</p>
${bars([['',93,53]])}
${source(index21,'EIGE Gender Equality Index 2021')}
</div></div></section>

<section class="iwoc-wrap iwoc-closing"><p>${tx('cats_conclusion')}</p></section>
<p class="center"><a class="button" href="${c.href('contact/')}">${esc(L(services, 'button') || t.write)}</a></p>
<p class="center back"><a class="link" href="${c.href('')}#areas">← ${t.back_home}</a></p>
</article>`;
}

// ---------- pages ----------
function pages(lang) {
  const t = UI[lang];
  const L = (o, k) => o?.[`${k}_${lang}`] || o?.[`${k}_sk`] || '';

  render(lang, '', { cls: 'home', body: (c) => `
<section class="hero-id">
  <div class="hero-text">
    <h1 class="greet">${esc(L(home, 'intro_title'))}</h1>${paras(L(home, 'intro_text'))}
    <p class="actions"><a class="button" href="${c.href('')}#areas">${esc(L(home, 'hero_button') || t.all)}</a><a class="link" href="${c.href('contact/')}">${esc(L(home, 'hero_link') || t.write)} →</a></p>
  </div>
  <div class="hero-photo">${pic(c.root, home.hero_image, S.owner_name, '(max-width: 860px) 100vw, 50vw', '', true)}</div>
</section>
${educationBlock(c)}
${partnersBlock(c)}
${quotes(c)}
${servicesBlock(c)}
${posts.length && S.show_blog !== false ? `<section class="band"><h2 class="center">${t.stories}</h2>${cards(c, posts.slice(0, 3), 'blog', postKicker)}</section>` : ''}
${invitation(c)}` });

  render(lang, 'creative/', { title: t.creative, image: creative.photos?.[0], body: (c) => `${heading(L(creative, 'title'), L(creative, 'intro'))}
${creativeBlock(c, { full: true })}
${creative.design?.length ? `<section class="design"><h2 class="center">${esc(L(creative, 'design_title'))}</h2>${L(creative, 'design_text') ? `<p class="center sub">${esc(L(creative, 'design_text'))}</p>` : ''}${grid(c, creative.design, L(creative, 'design_title'))}${iwocArea ? `<p class="center"><a class="link" href="${c.href(iwocRoute)}">${t.project} →</a></p>` : ''}</section>` : ''}
${galleries.length ? `<section class="band"><h2 class="center">${t.albums}</h2>${cards(c, galleries, 'portfolio', galleryKicker)}</section>` : ''}${invitation(c)}` });

  // Former essay addresses redirect to the project’s canonical address.
  if (iwocArea) {
    const prefix = lang === 'en' ? 'en/' : '';
    const base = String(S.site_url || '').replace(/\/$/, '');
    for (const oldRoute of ['areas/autorsky-projekt/', `creative/${slugify(creative.project_slug || 'essay')}/`]) {
      const dir = prefix + oldRoute;
      const root = '../'.repeat(dir.split('/').filter(Boolean).length);
      const target = root + prefix + iwocRoute + (PREVIEW ? 'index.html' : '');
      const out = path.join(DIST, dir);
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(L(iwocArea, 'title'))}</title><link rel="canonical" href="${esc(base + '/' + prefix + iwocRoute)}"><meta http-equiv="refresh" content="0; url=${esc(target)}"></head><body><a href="${esc(target)}">${esc(L(iwocArea, 'title'))}</a></body></html>`);
    }
  }

  for (const x of areas) {
    if (x.slug === iwocSlug) {
      render(lang, iwocRoute, { title: L(x, 'title'), description: L(x, 'text'), image: x.photo, body: c => iwocBody(c, L(x, 'title')) });
      continue;
    }
    render(lang, `areas/${x.slug}/`, { title: L(x, 'title'), description: L(x, 'text'), image: x.photos?.[0] || x.photo, body: (c) => `
${heading(L(x, 'title'), x.series ? (x[`detail_text_${lang}`] || '') : L(x, 'text'))}
${x.photos?.length ? `<section class="wide">${grid(c, x.photos, L(x, 'title'))}</section>` : (x.sections || []).some(s => s.photos?.length) ? '' : `<p class="center">${t.area_soon}</p>`}
${(x.sections || []).filter(s => s.photos?.length).map((s, n) => `<section class="wide area-sec"><h2>${String(n + 1).padStart(2, '0')} — ${esc(L(s, 'title'))}</h2>${grid(c, s.photos, L(s, 'title'))}</section>`).join('')}
<p class="center"><a class="button" href="${c.href('contact/')}">${esc(L(services, 'button') || t.write)}</a></p>
<p class="center back"><a class="link" href="${c.href('')}#areas">← ${t.back_home}</a></p>` });
  }

  render(lang, 'portfolio/', { title: t.portfolio, body: (c) => `${heading(L(portfolio, 'title'), L(portfolio, 'subtitle'))}
<section class="band">${cards(c, galleries, 'portfolio', galleryKicker)}</section>${invitation(c)}` });

  for (const g of galleries) {
    const others = galleries.filter(o => o !== g).slice(0, 3);
    render(lang, `portfolio/${g.slug}/`, { title: L(g, 'title'), description: L(g, 'description'), image: g.cover, body: (c) => `
${heading(L(g, 'title'), L(g, 'description'))}<p class="kicker center">${esc(galleryKicker(g, L))}</p>
<section class="wide">${grid(c, g.photos, L(g, 'title'))}</section>
${others.length ? `<section class="band"><h2 class="center">${t.also}</h2>${cards(c, others, 'portfolio', galleryKicker)}</section>` : ''}` });
  }

  render(lang, 'about/', { title: L(about, 'title'), image: about.photo, body: (c) => `${heading(L(about, 'title'))}
<section class="split"><div class="split-photo">${pic(c.root, about.photo, S.owner_name, '(max-width: 800px) 100vw, 50vw')}</div>
<div class="split-text prose">${marked.parse(L(about, 'text'))}</div></section>${quotes(c)}${invitation(c)}` });

  render(lang, 'blog/', { title: t.blog, body: (c) => `${heading(t.stories)}<section class="band">${posts.length ? cards(c, posts, 'blog', postKicker) : `<p class="center">${t.soon}</p>`}</section>${invitation(c)}` });

  for (const p of posts) {
    render(lang, `blog/${p.slug}/`, { title: L(p, 'title'), description: L(p, 'summary'), image: p.cover, body: (c) => `
${heading(L(p, 'title'), L(p, 'summary'))}<p class="kicker center">${esc(postKicker(p))}</p>
${p.cover ? `<div class="cover">${pic(c.root, p.cover, L(p, 'title'), '100vw', '', true)}</div>` : ''}
<article class="prose narrow">${marked.parse(L(p, 'body')).replace(/(<img[^>]+src=")\/media\//g, `$1${c.root}media/`)}</article>
${p.photos?.length ? `<section class="wide">${grid(c, p.photos, L(p, 'title'))}</section>` : ''}${invitation(c)}` });
  }


  const tallyId = (String((lang === 'en' ? S.tally_form_en || S.tally_form : S.tally_form) || '').trim().match(/^(?:https?:\/\/tally\.so\/(?:r|embed)\/)?([A-Za-z0-9_-]{3,24})(?:[?#/].*)?$/) || [])[1];
  const tallyBlock = tallyId ? `<div class="tally"><iframe data-tally-src="https://tally.so/embed/${tallyId}?alignLeft=1&hideTitle=1&dynamicHeight=1" loading="lazy" width="100%" height="460" frameborder="0" marginheight="0" marginwidth="0" title="${esc(L(contact, 'title'))}"></iframe></div>
<p class="note"><a class="link" href="https://tally.so/r/${tallyId}" target="_blank" rel="noopener">${t.open_form} ↗</a></p><script async src="https://tally.so/widgets/embed.js"></script>` : '';
  render(lang, 'contact/', { title: t.contact, image: contact.image, body: (c) => `
<section class="split contact"><div class="split-photo">${pic(c.root, contact.image, '', '(max-width: 800px) 100vw, 50vw')}</div>
<div class="split-text"><h1>${esc(L(contact, 'title'))}</h1>${tallyId ? '' : paras(L(contact, 'text'))}
${tallyBlock}${tallyId ? '' : `<form id="contact-form" data-key="${esc(S.web3forms_key)}" data-email="${esc(S.email)}" data-sending="${t.sending}" data-error="${esc(t.error)}" data-success="${esc(L(contact, 'success'))}">
  <label>${t.name}<input name="name" required autocomplete="name"></label>
  <label>${t.email}<input name="email" type="email" required autocomplete="email"></label>
  <label>${t.place}<input name="topic" required></label>
  <label>${t.message}<textarea name="message" rows="5" required></textarea></label>
  <input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
  <button class="button" type="submit">${t.send}</button>
  <p class="note">${S.web3forms_key ? t.privacy : t.mailapp}</p>
  <p class="status" role="status"></p>
</form>`}</div></section>` });
}

// ---------- go ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'img'), { recursive: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

const wanted = new Set([home.hero_image, home.intro_image, about.photo, contact.image,
  ...(home.featured_photos || []), ...galleries.flatMap(g => [g.cover, ...(g.photos || [])]),
  ...posts.flatMap(p => [p.cover, ...(p.photos || [])]), ...(reviews.items || []).map(r => r.photo),
  ...(education.schools || []).map(x => x.logo), ...(education.certificates || []).map(x => x.image),
  ...(partners.items || []).map(x => x.logo), ...(creative.photos || []), ...(creative.design || []), ...(iwoc.merch_photos || []), iwoc.cats_photo, iwoc.panda_photo, iwoc.otter_photo, ...areas.flatMap(x => [x.photo, ...(x.photos || []), ...(x.sections || []).flatMap(s => s.photos || [])])]);
for (const src of wanted) await prepare(src);

for (const f of ['style.css', 'site.js']) fs.copyFileSync(`assets/${f}`, `${DIST}/assets/${f}`);
for (const [pkg, files] of [
  ['@fontsource/instrument-serif', ['instrument-serif-latin-400-normal', 'instrument-serif-latin-ext-400-normal', 'instrument-serif-latin-400-italic', 'instrument-serif-latin-ext-400-italic']],
  ['@fontsource-variable/montserrat', ['montserrat-latin-wght-normal', 'montserrat-latin-ext-wght-normal']],
]) for (const f of files) fs.copyFileSync(`node_modules/${pkg}/files/${f}.woff2`, `${DIST}/assets/${f}.woff2`);
// photos inserted inside a story's text are served as uploaded
if (fs.existsSync('media') && posts.some(p => /\/media\//.test(`${p.body_sk}${p.body_en}`))) fs.cpSync('media', `${DIST}/media`, { recursive: true });

pages('sk');
pages('en');

// addresses used by the previous website keep working
for (const [from, to] of [['home', ''], ['autumn-seria', 'portfolio/jesenne-momenty/'], ['selected-photography', 'portfolio/autorska-fotografia/']]) {
  fs.mkdirSync(`${DIST}/${from}`, { recursive: true });
  const target = `../${to}${PREVIEW ? 'index.html' : ''}`;
  fs.writeFileSync(`${DIST}/${from}/index.html`, `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=${target}"><a href="${target}">→</a>`);
}
fs.writeFileSync(`${DIST}/404.html`, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404</title><body style="background:#1a1716;color:#efe8de;font-family:serif;text-align:center;padding:20vh 1rem"><h1>${UI.sk.notfound} / ${UI.en.notfound}</h1><a style="color:inherit" href="/">${esc(S.site_name)}</a>`);
fs.writeFileSync(`${DIST}/.nojekyll`, '');
{
  const base = String(S.site_url || '').replace(/\/$/, '');
  const loc = (l, r) => `${base}/${l === 'en' ? 'en/' : ''}${r}`;
  const urls = [...allRoutes].sort().map(r => `<url><loc>${loc('sk', r)}</loc><xhtml:link rel="alternate" hreflang="sk" href="${loc('sk', r)}"/><xhtml:link rel="alternate" hreflang="en" href="${loc('en', r)}"/></url>\n<url><loc>${loc('en', r)}</loc><xhtml:link rel="alternate" hreflang="sk" href="${loc('sk', r)}"/><xhtml:link rel="alternate" hreflang="en" href="${loc('en', r)}"/></url>`).join('\n');
  fs.writeFileSync(`${DIST}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
  fs.writeFileSync(`${DIST}/robots.txt`, `User-agent: *\nAllow: /\n${base ? `Sitemap: ${base}/sitemap.xml\n` : ''}`);
}

const unique = [...new Set(warnings)];
if (unique.length) console.warn(`\n${unique.length} warning(s):\n` + unique.slice(0, 60).join('\n'));
console.log(`\nWebsite built: ${galleries.length} galleries, ${posts.length} stories, ${[...images.values()].filter(Boolean).length} photos.`);

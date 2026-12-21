#!/usr/bin/env node
/*
 * Kinetix Media static site generator. Zero dependencies.
 *   node build.js            -> dist/   (clean URLs, for production hosting)
 *   node build.js --preview  -> preview/ (links end in index.html, for file or artifact preview)
 */
const fs = require('fs');
const path = require('path');

const PREVIEW = process.argv.includes('--preview');
const ROOT = __dirname;
const OUT = path.join(ROOT, PREVIEW ? 'preview' : 'dist');
const site = require('./src/data/site');
const services = require('./src/data/services');
const industries = require('./src/data/industries');
const posts = require('./src/data/posts').sort((a, b) => b.date.localeCompare(a.date));
const work = require('./src/data/work');
const concepts = require('./src/data/concepts');

/* ------------------------------------------------------------------ utils */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmtDate = (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = (seed) => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)), ((seed ^= seed >>> 16) >>> 0) / 4294967296);

let CUR = ''; // current page route, e.g. 'services/digital-marketing/'
function L(route) {
  // route: '' for home, 'about/' etc, or 'assets/..' file, optional #hash
  const [r, h] = route.split('#');
  const depth = CUR.split('/').filter(Boolean).length;
  let rel = '../'.repeat(depth) + r;
  if (PREVIEW && (r === '' || r.endsWith('/'))) rel += 'index.html';
  if (!rel) rel = './';
  return rel + (h ? '#' + h : '');
}
const A = (p) => L('assets/' + p);
const abs = (route) => site.url + '/' + route;

const I = {
  arrow: '<svg class="arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
  arrowPlain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h16M14 6l6 6-6 6"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 12H4M10 6l-6 6 6 6"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1s-.5-.1-.7.1-.8 1-.9 1.2-.3.2-.6.1a8.2 8.2 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.1 1.1 0 0 0-.8.4 3.4 3.4 0 0 0-1.1 2.5 5.9 5.9 0 0 0 1.2 3.1 13.5 13.5 0 0 0 5.2 4.6c1.9.8 2.7.9 3.6.7a3.1 3.1 0 0 0 2-1.4 2.5 2.5 0 0 0 .2-1.4c-.1-.2-.3-.3-.6-.4ZM12 21.8a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1 1 12 21.8Zm0-21.6A11.8 11.8 0 0 0 1.8 17.9L.1 24l6.3-1.6A11.8 11.8 0 1 0 12 .2Z"/></svg>',
  ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  fb: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 8V6.3c0-.8.5-1 .9-1H17V2h-3c-3.3 0-4 2.4-4 4v2H8v3.3h2V22h4V11.3h2.7L17 8h-3Z"/></svg>',
  li: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.5h4V21H3V9.5Zm6.5 0h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.2c0-1.3 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4V9.5Z"/></svg>',
  grad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 9l10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>',
  quote: '<svg viewBox="0 0 48 36" fill="currentColor" aria-hidden="true"><path d="M0 36V22C0 9 7 2 19 0l2 5C14 7 11 11 11 17h9v19H0Zm27 0V22C27 9 34 2 46 0l2 5c-7 2-10 6-10 12h9v19H27Z"/></svg>',
};

/* -------------------------------------------------------- generative art */
// Abstract, on-brand SVG compositions (no stock photos, no clip-art icons).
function art(seed, kind = 'lines', label = '', dark = false) {
  const BG = dark ? '#2b0b5e' : '#f4edfd', FG = dark ? '#ffffff' : '#5425A8';
  const r = rng(hash(seed));
  const id = 'g' + hash(seed).toString(36);
  const pal = [['#5425A8', '#287BFF'], ['#287BFF', '#5425A8'], ['#3a1a78', '#5425A8'], ['#1b3f99', '#287BFF']][Math.floor(r() * 4)];
  let shapes = '';
  if (kind === 'lines') {
    for (let i = 0; i < 26; i++) { const y = 40 + i * 22 + r() * 6; shapes += `<path d="M-20 ${y} C 200 ${y - 120 * r()}, 420 ${y + 160 * r()}, 820 ${y - 60}" stroke="url(#${id}l)" stroke-width="${(0.6 + r()).toFixed(2)}" fill="none" opacity="${(0.25 + r() * 0.6).toFixed(2)}"/>`; }
  } else if (kind === 'rings') {
    const cx = 400 + r() * 200, cy = 260 + r() * 100;
    for (let i = 0; i < 14; i++) shapes += `<ellipse cx="${cx}" cy="${cy}" rx="${60 + i * 26}" ry="${30 + i * 13}" transform="rotate(${(-20 + r() * 10).toFixed(1)} ${cx} ${cy})" stroke="url(#${id}l)" fill="none" stroke-width="1" opacity="${(1 - i / 16).toFixed(2)}"/>`;
  } else if (kind === 'grid') {
    for (let x = 0; x < 12; x++) for (let y = 0; y < 8; y++) { if (r() > 0.62) { const s = 64; shapes += `<rect x="${x * s + 8}" y="${y * s + 8}" width="${s - 16}" height="${s - 16}" fill="${r() > 0.85 ? '#B8FF39' : 'url(#' + id + 'l)'}" opacity="${(0.15 + r() * 0.7).toFixed(2)}"/>`; } }
  } else if (kind === 'towers') {
    for (let i = 0; i < 16; i++) { const w = 26 + r() * 40, h = 120 + r() * 340, x = i * 52 + r() * 10; shapes += `<rect x="${x}" y="${600 - h}" width="${w}" height="${h}" fill="url(#${id}v)" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`; for (let k = 0; k < h / 22; k++) if (r() > 0.55) shapes += `<rect x="${x + 6}" y="${600 - h + 10 + k * 22}" width="${w - 12}" height="2" fill="${FG}" opacity="${(0.08 + r() * 0.3).toFixed(2)}"/>`; }
  } else if (kind === 'horizon') {
    shapes += `<circle cx="${560 + r() * 80}" cy="300" r="150" fill="url(#${id}v)" opacity="0.9"/>`;
    for (let i = 0; i < 22; i++) { const y = 330 + i * i * 0.7 + i * 4; shapes += `<line x1="0" y1="${y}" x2="800" y2="${y}" stroke="${FG}" stroke-width="1" opacity="${(0.03 + i * 0.012).toFixed(3)}"/>`; }
    for (let i = -10; i <= 10; i++) shapes += `<line x1="400" y1="330" x2="${400 + i * 120}" y2="620" stroke="${FG}" opacity="0.06"/>`;
  } else if (kind === 'orbit') {
    for (let i = 0; i < 40; i++) { const a = r() * 6.28, d = 60 + r() * 240; shapes += `<circle cx="${(400 + Math.cos(a) * d * 1.4).toFixed(1)}" cy="${(300 + Math.sin(a) * d * 0.7).toFixed(1)}" r="${(1 + r() * 4).toFixed(1)}" fill="${r() > 0.9 ? '#B8FF39' : FG}" opacity="${(0.2 + r() * 0.7).toFixed(2)}"/>`; }
    for (let i = 1; i < 6; i++) shapes += `<ellipse cx="400" cy="300" rx="${i * 70}" ry="${i * 34}" stroke="url(#${id}l)" fill="none" opacity="0.6"/>`;
  }
  return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label || 'Abstract Kinetix Media visual')}"><defs><linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient><linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[0]}" stop-opacity="0.2"/></linearGradient><radialGradient id="${id}r" cx="70%" cy="20%" r="80%"><stop offset="0" stop-color="${pal[0]}" stop-opacity="0.55"/><stop offset="1" stop-color="${BG}" stop-opacity="0"/></radialGradient></defs><rect width="800" height="600" fill="${BG}"/><rect width="800" height="600" fill="url(#${id}r)"/>${shapes}</svg>`;
}
const svcArt = { 'digital-marketing': 'orbit', 'social-media-management': 'grid', 'performance-marketing': 'lines', 'branding-creative-design': 'rings', 'website-design-development': 'grid', 'content-creation-video-marketing': 'lines' };
const indArt = { hospitality: 'horizon', realestate: 'towers', restaurants: 'rings', startups: 'orbit', retail: 'grid', corporate: 'lines' };
const postArt = (p) => art(p.slug, ['lines', 'rings', 'orbit', 'grid', 'horizon', 'towers'][hash(p.category) % 6], p.title);

/* ------------------------------------------------------------- partials */
const NAV = [
  ['Home', ''],
  ['About', 'about/'],
  ['Services', 'services/'],
  ['Our Work', 'work/'],
  ['Industries', 'industries/'],
  ['Insights', 'insights/'],
  ['Contact', 'contact/'],
];
const waHref = (text) => (site.whatsapp ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text || 'Hi Kinetix Media, I would like to discuss a project.')}` : L('contact/'));
const waAttrs = site.whatsapp ? ' target="_blank" rel="noopener"' : '';

const GLYPH = {
  'digital-marketing': '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="10"/><circle cx="24" cy="24" r="3" fill="currentColor"/><path d="M24 2v8M24 38v8M2 24h8M38 24h8"/></svg>',
  'social-media-management': '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="6" width="36" height="36" rx="10"/><circle cx="24" cy="24" r="8"/><circle cx="35" cy="13" r="1.6" fill="currentColor"/></svg>',
  'performance-marketing': '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 40h40"/><path d="M8 34l10-10 8 6 14-16"/><path d="M32 14h8v8"/></svg>',
  'branding-creative-design': '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 38L30 8l8 6-20 30H10z"/><path d="M26 14l8 6"/><circle cx="12" cy="12" r="5"/></svg>',
  'website-design-development': '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="8" width="40" height="30" rx="5"/><path d="M4 16h40M18 24l-5 4 5 4M30 24l5 4-5 4"/></svg>',
  'content-creation-video-marketing': '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="12" y="4" width="24" height="40" rx="6"/><path d="M21 18l9 6-9 6z" fill="currentColor"/></svg>',
};
function header(route) {
  const cur = (r) => (r === '' ? route === '' : route.startsWith(r)) ? ' aria-current="page"' : '';
  return `<a class="skip" href="#main">Skip to content</a>
<header class="nav" role="banner">
  <div class="wrap nav__in">
    <a class="nav__logo" href="${L('')}" aria-label="Kinetix Media home"><img class="logo-d" src="${A('img/logo-dark.webp')}" alt="Kinetix Media" width="138" height="34"><img class="logo-l" src="${A('img/logo-light.webp')}" alt="Kinetix Media" width="138" height="34"></a>
    <nav aria-label="Main"><ul class="nav__links">${NAV.map(([t, r]) => {
      const mega = r === 'services/' ? services.map((x) => [x.title, 'services/' + x.slug + '/', x.short, GLYPH[x.slug]]) : r === 'industries/' ? industries.map((x) => [x.navTitle, 'industries/' + x.slug + '/', x.short, '']) : null;
      if (!mega) return `<li><a href="${L(r)}"${cur(r)}>${t}</a></li>`;
      return `<li class="has-mega"><a href="${L(r)}"${cur(r)} aria-haspopup="true">${t}<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></a><div class="mega" role="menu"><div class="mega__grid">${mega.map(([mt, mr, md, mi]) => `<a class="mega__item" role="menuitem" href="${L(mr)}">${mi ? `<span class="mega__icon">${mi}</span>` : ''}<span><b>${mt}</b><small>${md}</small></span></a>`).join('')}</div><div class="mega__foot"><span>${r === 'services/' ? 'Not sure what you need?' : 'Hospitality and real estate are our focus industries.'}</span><a href="${L(r === 'services/' ? '' + '#planner' : r)}">${r === 'services/' ? 'Build your growth plan' : 'See all industries'} ${I.arrowPlain}</a></div></div></li>`;
    }).join('')}</ul></nav>
    <a class="btn btn--sm nav__cta magnetic" href="${L('contact/')}"><span>Let's talk</span>${I.arrow}</a>
    <button class="nav__burger" aria-label="Menu" aria-expanded="false" aria-controls="mnav"><span></span><span></span></button>
  </div>
</header>
<div class="mnav dark" id="mnav" aria-hidden="true">
  <ul>${NAV.map(([t, r], i) => `<li><a href="${L(r)}" style="transition-delay:${0.05 * i + 0.1}s">${t}<small>0${i + 1}</small></a></li>`).join('')}</ul>
  <div class="btn-row"><a class="btn" href="${L('contact/')}"><span>Let's talk</span>${I.arrow}</a><a class="btn btn--ghost" href="${waHref()}"${waAttrs}><span>WhatsApp</span></a></div>
</div>`;
}

function footer() {
  const soc = [['Instagram', site.social.instagram, I.ig], ['Facebook', site.social.facebook, I.fb], ['LinkedIn', site.social.linkedin, I.li], ['WhatsApp', site.whatsapp ? waHref() : '', I.wa]].filter((s) => s[1]);
  return `<footer class="footer dark" role="contentinfo">
  <div class="wrap">
    <div class="footer__top">
      <div class="footer__brand"><img src="${A('img/logo-dark.webp')}" alt="Kinetix Media" width="163" height="40" loading="lazy"><p>A creative digital growth agency from Pune, India, combining strategy, creativity and technology to help ambitious businesses build stronger brands and grow, in India and around the world.</p>
        <div class="socials">${soc.map(([n, u, ic]) => `<a class="icon-btn" href="${u}" target="_blank" rel="noopener" aria-label="${n}">${ic}</a>`).join('')}</div></div>
      <div><h4>Navigate</h4><ul>${NAV.slice(1).map(([t, r]) => `<li><a href="${L(r)}">${t}</a></li>`).join('')}<li><a href="${L('founders/')}">Our Founders</a></li></ul></div>
      <div><h4>Services</h4><ul>${services.map((s) => `<li><a href="${L('services/' + s.slug + '/')}">${s.title}</a></li>`).join('')}</ul></div>
      <div><h4>Industries</h4><ul>${industries.map((s) => `<li><a href="${L('industries/' + s.slug + '/')}">${s.navTitle}</a></li>`).join('')}</ul></div>
      <div><h4>Contact</h4><ul>
        <li><a href="mailto:${site.email}">${site.email}</a></li>
        ${site.phone ? `<li><a href="tel:${site.phone.replace(/\s/g, '')}">${site.phone}</a></li>` : ''}
        ${site.whatsapp ? `<li><a href="${waHref()}" target="_blank" rel="noopener">WhatsApp us</a></li>` : ''}
        <li><span class="muted">${site.city}, ${site.region}, ${site.country}</span></li>
        <li><span class="muted">Serving India, US, UK &amp; UAE</span></li>
        <li><span class="clock"><i></i>Pune <time data-clock>--:--</time> IST</span></li>
      </ul></div>
    </div>
    <p class="footer__tag" aria-label="${esc(site.footerTagline)}">Designed to create.<br><span>Built to grow.</span></p>
    <div class="footer__bottom"><span>© ${new Date().getFullYear()} Kinetix Media. All rights reserved.</span><nav aria-label="Legal"><a href="${L('privacy-policy/')}">Privacy Policy</a><a href="${L('terms/')}">Terms &amp; Conditions</a></nav></div>
  </div>
</footer>
${site.whatsapp ? `<a class="wa-float" href="${waHref()}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${I.wa}</a>` : ''}`;
}

function layout({ route, title, desc, body, jsonld = [], ogType = 'website', noindex = false }) {
  CUR = route;
  const fullTitle = route === '' ? `Kinetix Media | Creative Digital Growth Agency in Pune, India` : `${title} | Kinetix Media`;
  const org = {
    '@context': 'https://schema.org', '@type': 'Organization', name: 'Kinetix Media', url: site.url, logo: abs('assets/img/mark.png'),
    slogan: site.tagline, email: site.email, ...(site.phone ? { telephone: site.phone } : {}),
    address: { '@type': 'PostalAddress', addressLocality: site.city, addressRegion: site.region, addressCountry: 'IN' },
    founder: site.founders.map((f) => ({ '@type': 'Person', name: f.name, jobTitle: f.role })),
    sameAs: Object.values(site.social).filter(Boolean),
    areaServed: ['IN', 'US', 'GB', 'AE'],
  };
  const ld = [org, ...jsonld].map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n');
  const kx = { plan: { goals: PLAN_GOALS.map((g) => ({ t: g.t, svc: g.svc.map((x) => { const o = services.find((y) => y.slug === x); return { t: o.title, d: o.short, u: L('services/' + x + '/') }; }) })) }, email: site.email, whatsapp: site.whatsapp, formEndpoint: site.formEndpoint, web3formsKey: site.web3formsKey };
  const html = `<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${abs(route)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#2b0b5e">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="Kinetix Media">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${abs(route)}">
<meta property="og:image" content="${abs('assets/img/og.jpg')}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="${A('img/favicon.png')}">
<link rel="apple-touch-icon" href="${A('img/apple-touch-icon.png')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Sora:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${A('css/styles.css')}">
${ld}
</head>
<body>
<div class="progress" aria-hidden="true"></div><div class="pt" aria-hidden="true"></div><div class="cursor" aria-hidden="true"></div><div class="cursor-dot" aria-hidden="true"></div>
${header(route)}
<main id="main">
${body}
</main>
${footer()}
<div class="dock" aria-label="Quick contact"><button class="dock__toggle" aria-expanded="false" aria-controls="dock-menu"><span class="dock__pulse"></span><span>Let's talk</span></button><div class="dock__menu" id="dock-menu"><a href="${L('contact/')}"><b>Start a project</b><small>Send a brief, reply within 1 business day</small></a><a href="mailto:${site.email}"><b>Email us</b><small>${site.email}</small></a>${site.whatsapp ? `<a href="${waHref()}" target="_blank" rel="noopener"><b>WhatsApp</b><small>Chat with the team</small></a>` : ''}<a href="${L('contact/')}?offer=audit"><b>Free growth audit</b><small>Honest review of your Instagram and website in 48 hours</small></a><a href="${L('') }#planner"><b>Growth plan builder</b><small>Get a recommended plan in 30 seconds</small></a></div></div>
${route !== 'contact/' && !noindex ? `<div class="hpop" id="hpop" role="dialog" aria-modal="true" aria-labelledby="hpop-h" hidden>
<div class="hpop__scrim" data-close></div>
<div class="hpop__card">
<button class="hpop__x" type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
<div class="hpop__side dark"><div class="blob blob--a" aria-hidden="true"></div><p class="pill-tag"><i></i>Free, no-obligation chat</p><h2 id="hpop-h">How can we help you?</h2><p>Tell us in 20 seconds. A founder will get back to you within one business day.</p><div class="hpop__who"><span class="avs">${site.founders.filter((f) => f.photo).map((f) => `<img src="${A('img/' + f.photo + '-sq-600.webp')}" alt="" width="44" height="44" loading="lazy">`).join('')}</span><span><b>Rahul &amp; Nakul</b>Co-Founders, Kinetix Media</span></div></div>
<form class="hpop__form" novalidate>
<fieldset><legend>I'm looking for</legend><div class="hpop__chips">${['More leads & sales', 'Social media growth', 'A new website', 'Branding & design', 'Ads (Meta / Google)', 'Free growth audit'].map((t) => `<label><input type="checkbox" name="need" value="${esc(t)}"><span>${esc(t)}</span></label>`).join('')}</div></fieldset>
<div class="hpop__row"><label><span>Your name</span><input name="name" autocomplete="name" placeholder="Full name" required></label><label><span>Phone / WhatsApp</span><input name="phone" type="tel" autocomplete="tel" placeholder="+91 98765 43210" required></label></div>
<label class="hpop__msg"><span>Anything else? <em>(optional)</em></span><textarea name="message" rows="2" placeholder="Your business, website or Instagram handle"></textarea></label>
<p class="hpop__err" aria-live="polite"></p>
<button class="btn btn--block" type="submit"><span>Let's connect</span>${I.arrow}</button>
<p class="hpop__alt">Prefer email? <a href="mailto:${site.email}">${site.email}</a></p>
</form>
<div class="hpop__done" hidden><span class="hpop__tick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M4 12l5 5L20 6"/></svg></span><h3>Thank you!</h3><p>We've got your details and a founder will reach out soon.</p><button class="btn btn--ghost" type="button" data-close><span>Continue browsing</span></button></div>
</div>
</div>` : ''}
<button class="totop" aria-label="Back to top"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="22"/><circle class="totop__ring" cx="24" cy="24" r="22"/></svg><svg class="totop__arr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
<script>window.KX=${JSON.stringify(kx)};</script>
<script src="${A('js/main.js')}" defer></script>
</body>
</html>`;
  const file = path.join(OUT, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  pages.push({ route, noindex });
}
const pages = [];

const pageHero = ({ crumbs = [], eyebrow, title, lead, extra = '' }) => `
<section class="phero dark">
  <div class="wrap">
    ${crumbs.length ? `<ol class="crumbs" aria-label="Breadcrumb"><li><a href="${L('')}">Home</a></li>${crumbs.map(([t, r]) => (r != null ? `<li><a href="${L(r)}">${esc(t)}</a></li>` : `<li aria-current="page">${esc(t)}</li>`)).join('')}</ol>` : ''}
    ${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}
    <h1 class="d2" data-split>${title}</h1>
    ${lead ? `<p class="lead rv" style="--d:.1s">${lead}</p>` : ''}
    ${extra}
  </div>
</section>`;
const crumbLD = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', ''], ...items].map(([n, r], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: abs(r) })) });

const ctaBlock = (h = 'Ready to move your brand forward?', p = "Let's create something meaningful together. Tell us about your business, your goals and where you want to go.") => `
<section class="cta3" aria-labelledby="cta-h">
  <div class="wrap">
    <div class="cta3__panel dark" data-anim>
      <div class="blob blob--a" aria-hidden="true"></div><div class="blob blob--b" aria-hidden="true"></div>
      <p class="pill-tag"><i></i>Start a conversation</p>
      <h2 id="cta-h" class="t1" data-split>${h}</h2>
      <p class="lead">${p}</p>
      <div class="btn-row"><a class="btn btn--glow magnetic" href="${L('contact/')}"><span>Start a project</span>${I.arrow}</a><a class="btn btn--ghost magnetic" href="${waHref()}"${waAttrs}>${I.wa.replace('<svg', '<svg class="arr"')}<span>Connect on WhatsApp</span></a></div>
    </div>
  </div>
</section>`;

const PROCESS = [
  ['Discover', 'Understand the business, audience and objectives.'],
  ['Strategize', 'Develop the right digital and creative strategy.'],
  ['Create', 'Build the branding, content and digital assets.'],
  ['Execute', 'Launch campaigns and implement digital solutions.'],
  ['Optimize', 'Monitor performance, analyse results and improve.'],
];
const processBlock = () => `<div class="process" role="list">
  <div class="process__bar" aria-hidden="true"><i></i></div>
  ${PROCESS.map(([t, p], i) => `<div class="step rv" role="listitem" style="--d:${i * 0.08}s"><div class="step__dot">0${i + 1}</div><h3 class="up">${t}</h3><p>${p}</p></div>`).join('')}
</div>`;

const photoTag = (f, sizes, loading = 'lazy', extra = '') => `<picture><source type="image/webp" srcset="${[480, 800, 1200].map((w) => `${A('img/' + f.photo + '-' + w + '.webp')} ${w}w`).join(', ')}" sizes="${sizes}"><img src="${A('img/' + f.photo + '-800.jpg')}" alt="${esc(f.name)}, ${esc(f.role)} of Kinetix Media, professional headshot" width="800" height="1000" loading="${loading}" decoding="async"${extra}></picture>`;

const spotlight = (f) => {
  const s = f.spotlight;
  if (!s) return '';
  return `<section class="sec lead-spot" aria-labelledby="spot-${f.slug}" id="meet-${f.slug}">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">Our leadership</p><h2 id="spot-${f.slug}" class="d2 up rv">Meet the <span class="grad-text">founder.</span></h2></div></div>
    <div class="spot">
      <div class="spot__media rv">
        <div class="spot__frame">${f.photo ? photoTag(f, '(max-width: 960px) 90vw, 520px', 'eager', ' fetchpriority="high"') : ''}</div>
        <div class="spot__badge"><b>${esc(f.lens)}</b><span>${esc(f.education)}</span></div>
      </div>
      <div class="spot__body">
        <p class="founder__role rv">${esc(f.role)} · ${esc(f.credential)}</p>
        <h3 class="spot__name rv">${esc(f.name)}</h3>
        <p class="lead rv">${esc(s.intro)}</p>
        ${f.linkedin ? `<div class="btn-row rv"><a class="btn" href="${f.linkedin}" target="_blank" rel="noopener noreferrer" aria-label="Connect with ${esc(f.name)} on LinkedIn (opens in a new tab)">${I.li.replace('<svg', '<svg class="arr"')}<span>Connect on LinkedIn</span></a></div>` : ''}
        <div class="spot__block rv"><h4>Career journey</h4><ol class="journey">${s.journey.map(([k, t, p]) => `<li><span>${esc(k)}</span><b>${esc(t)}</b><p>${esc(p)}</p></li>`).join('')}</ol></div>
        <div class="spot__block rv"><h4>Expertise &amp; skills</h4><ul class="focus">${f.focus.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div class="spot__block rv"><h4>Vision &amp; contribution</h4><p class="spot__vision">${esc(s.vision)}</p><ul class="checklist">${s.contribution.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>
    </div>
  </div>
</section>`;
};

const founderCard = (f, full = true) => {
  const initials = f.name.split(' ').map((n) => n[0]).join('');
  return `<article class="founder rv" id="${f.slug}">
  <div class="founder__photo">
    ${f.photo ? photoTag(f, '(max-width: 860px) 92vw, 600px', 'lazy') : `<div class="founder__mono" aria-hidden="true"><span>${initials}</span><em>Photograph coming soon</em></div>`}
    <span class="founder__lens">${f.lens}</span>
  </div>
  <div class="founder__body">
    <div><p class="founder__role">${esc(f.role)} · ${esc(f.credential)}</p><h3>${esc(f.name)}</h3></div>
    <p class="founder__edu">${I.grad}${esc(f.education)}</p>
    <p>${esc(f.bio)}</p>
    ${full ? `<div><p class="eyebrow" style="margin-bottom:14px">Areas of focus</p><ul class="focus">${f.focus.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <div class="founder__foot"><span class="muted">${esc(f.name)}, Kinetix Media</span>${f.linkedin ? `<a class="li-btn" href="${f.linkedin}" target="_blank" rel="noopener noreferrer" aria-label="Connect with ${esc(f.name)} on LinkedIn (opens in a new tab)">${I.li}<span>Connect on LinkedIn</span></a>` : `<span class="muted small">LinkedIn coming soon</span>`}</div>
  </div>
</article>`;
};

const testimonialsBlock = () => {
  const real = site.testimonials.length > 0;
  const items = real
    ? site.testimonials
    : [
        { quote: 'Your first client story will appear here, in the client’s own words.', name: 'Client name', role: 'Role', company: 'Company' },
        { quote: 'We only publish genuine feedback from verified clients, with their permission.', name: 'Client name', role: 'Role', company: 'Company' },
      ];
  return `<div class="tst${real ? '' : ' tst--empty'}" aria-roledescription="carousel" aria-label="Client testimonials">
  <div style="overflow:hidden"><div class="tst__track">
  ${items.map((t) => `<figure class="tst__slide" aria-roledescription="slide"><blockquote>“${esc(t.quote)}”</blockquote><figcaption><span class="tst__avatar" aria-hidden="true">${real ? esc(t.name.split(' ').map((n) => n[0]).join('').slice(0, 2)) : ''}</span><div><b>${esc(t.name)}</b><span>${esc(t.role)}, ${esc(t.company)}</span></div></figcaption></figure>`).join('')}
  </div></div>
  <div class="sec-head" style="margin:48px 0 0;grid-template-columns:1fr auto">
    ${real ? '<span></span>' : '<p class="note" style="margin:0">Client testimonials are being collected. Only verified feedback will be published.</p>'}
    <div class="tst__nav"><button data-prev aria-label="Previous testimonial">${I.left}</button><span class="tst__count">01 / 0${items.length}</span><button data-next aria-label="Next testimonial">${I.arrowPlain}</button></div>
  </div>
</div>`;
};

const postCard = (p, i = 0) => `<a class="post-card rv" data-cursor="Read" href="${L('insights/' + p.slug + '/')}" data-cats="${esc(p.category)}" style="--d:${(i % 3) * 0.08}s">
  <div class="post-card__art">${postArt(p)}</div>
  <div class="post-card__meta"><b>${esc(p.category)}</b><span>${p.read} min read</span></div>
  <h3>${esc(p.title)}</h3>
  <p>${esc(p.excerpt)}</p>
</a>`;

const workCard = (w) => `<a class="work-card rv" data-cursor="View" href="${L('work/' + w.slug + '/')}" data-cats="${esc(w.categories.join('|'))}">
  <div class="work-card__img"><div class="work-collage">${w.gallery.filter((_, i) => i % 2 === 0).slice(0, 3).map((g) => `<img src="${A(g)}" alt="" loading="lazy">`).join('')}</div></div>
  <div class="work-card__meta"><div><h3>${esc(w.title)}</h3><p class="work-card__tags">${esc(w.client)} · ${esc(w.industry)}</p></div><span class="muted small">${w.year}</span></div>
</a>`;
const workSlot = () => `<div class="work-placeholder rv" data-cats="Branding|Website Development|Social Media Marketing|Performance Marketing|Creative Campaigns"><span class="eyebrow" style="margin:0">Your project here</span><h3>Become one of our five founding clients.</h3><p>Founding-client pricing and direct founder involvement, in return for honest feedback and permission to feature the work.</p><a class="link" href="${L('contact/')}?offer=founding">Apply as a founding client ${I.arrowPlain}</a></div>`;

/* ---- V5 trust components: concept mockups, offers */
const cVars = (c) => `--c-bg:${c.palette.bg};--c-ink:${c.palette.ink};--c-ac:${c.palette.accent};--c-soft:${c.palette.soft}`;
const conceptMock = (c) => `<div class="cmock" style="${cVars(c)}" aria-hidden="true">
  <div class="cmock__head"><span class="cmock__av">${esc(c.brand[0])}</span><div><b>${esc(c.handle)}</b><small>${esc(c.brand)} · ${esc(c.place)}</small></div><span class="cmock__tag">Concept</span></div>
  <div class="cmock__grid">${c.posts.map((p) => `<div class="cpost cpost--${p.k}"><b>${esc(p.t)}</b><small>${esc(p.s)}</small></div>`).join('')}</div>
</div>`;
const adMock = (c) => `<div class="cad" style="${cVars(c)}" aria-hidden="true">
  <div class="cad__head"><span class="cmock__av">${esc(c.brand[0])}</span><div><b>${esc(c.brand)}</b><small>Sponsored · concept ad</small></div></div>
  <p class="cad__body">${esc(c.ad.body)}</p>
  <div class="cad__visual"><b>${esc(c.ad.head)}</b></div>
  <div class="cad__cta"><span>${esc(c.brand)} · ${esc(c.place)}</span><em>${esc(c.ad.cta)}</em></div>
</div>`;
const conceptCard = (c, i = 0) => `<a class="ccard" data-cursor="View" href="${L('work/' + c.slug + '/')}" data-anim style="--d:${i * 0.08}s">
  <div class="ccard__art">${conceptMock(c)}</div>
  <div class="ccard__meta"><span class="ccard__label">Concept · ${esc(c.industry)}</span><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p></div>
</a>`;
const conceptNote = 'Concept projects are ideas we created ourselves to show how we think. They are not client work, the brands are fictional, and no results are claimed.';
const offersBlock = () => `<div class="offers">
  <article class="offer offer--main dark" data-anim>
    <div class="blob blob--a" aria-hidden="true"></div>
    <p class="pill-tag"><i></i>Limited to 5 businesses</p>
    <h3>Founding client programme</h3>
    <p>We're choosing our first five founding clients. You get founding-client pricing and both founders working directly on your account. In return, we ask for honest feedback and permission to feature the work once it's live.</p>
    <ul class="checklist"><li>Founding-client pricing for your first engagement</li><li>Direct access to the founders</li><li>Priority onboarding and a dedicated strategy session</li></ul>
    <a class="btn btn--glow magnetic" href="${L('contact/')}?offer=founding"><span>Apply as a founding client</span>${I.arrow}</a>
  </article>
  <article class="offer" data-anim style="--d:.1s">
    <p class="pill-tag"><i></i>Free · no obligation</p>
    <h3>Free growth audit</h3>
    <p>Send us your Instagram handle and website. Within 48 hours we'll send a short, honest review of what's working, what to fix first and a few quick wins you can do yourself.</p>
    <ul class="checklist"><li>Instagram profile and content review</li><li>Website speed, clarity and lead-capture check</li><li>3 practical next steps</li></ul>
    <a class="btn magnetic" href="${L('contact/')}?offer=audit"><span>Get my free audit</span>${I.arrow}</a>
  </article>
</div>`;

/* ================================================================ PAGES */
fs.rmSync(OUT, { recursive: true, force: true });

/* ---- Home (v3 redesign) */
const PLAN_GOALS = [
  { t: 'Get more leads and enquiries', d: 'Fill the pipeline with qualified prospects', svc: ['performance-marketing', 'website-design-development', 'digital-marketing'] },
  { t: 'Launch or refresh my brand', d: 'Look credible and stand out', svc: ['branding-creative-design', 'website-design-development', 'social-media-management'] },
  { t: 'Grow on Instagram', d: 'Reach, engagement and community', svc: ['social-media-management', 'content-creation-video-marketing', 'performance-marketing'] },
  { t: 'Build a new website', d: 'Fast, SEO-ready, built to convert', svc: ['website-design-development', 'branding-creative-design', 'digital-marketing'] },
  { t: 'Increase bookings or sales', d: 'Turn attention into revenue', svc: ['performance-marketing', 'content-creation-video-marketing', 'website-design-development'] },
];

CUR = '';

const FORCES = [
  { k: 'strategy', t: 'Strategy', p: 'Business-first thinking that connects marketing to your growth goals.', pts: ['Audience and competitor research', 'Channel and content roadmap', 'Clear goals and KPIs from day one'], svc: 'digital-marketing', cta: 'Digital marketing',
    vis: '<svg viewBox="0 0 200 140"><circle class="fv-ring r1" cx="100" cy="70" r="54"/><circle class="fv-ring r2" cx="100" cy="70" r="36"/><circle class="fv-ring r3" cx="100" cy="70" r="18"/><circle class="fv-dot" cx="100" cy="70" r="6"/><path class="fv-path" d="M34 112 C62 108 74 90 100 70"/><circle class="fv-ping" cx="100" cy="70" r="6"/></svg>' },
  { k: 'creativity', t: 'Creativity', p: 'Brand, content and design crafted to be remembered.', pts: ['Brand identity and design systems', 'Reels, photo and video content', 'Campaign ideas that stop the scroll'], svc: 'branding-creative-design', cta: 'Branding & design',
    vis: '<svg viewBox="0 0 200 140"><rect class="fv-card c1" x="38" y="22" width="62" height="86" rx="12"/><rect class="fv-card c2" x="70" y="30" width="62" height="86" rx="12"/><rect class="fv-card c3" x="102" y="22" width="62" height="86" rx="12"/><circle class="fv-sw s1" cx="70" cy="126" r="7"/><circle class="fv-sw s2" cx="90" cy="126" r="7"/><circle class="fv-sw s3" cx="110" cy="126" r="7"/><circle class="fv-sw s4" cx="130" cy="126" r="7"/></svg>' },
  { k: 'technology', t: 'Technology', p: 'Websites, tracking and tools engineered to perform.', pts: ['Fast, SEO-ready websites', 'Pixels, tracking and analytics set up right', 'Automation and WhatsApp integration'], svc: 'website-design-development', cta: 'Websites & development',
    vis: '<svg viewBox="0 0 200 140"><rect class="fv-win" x="22" y="16" width="156" height="108" rx="12"/><path class="fv-bar" d="M22 36h156"/><circle class="fv-b" cx="36" cy="26" r="3"/><circle class="fv-b" cx="46" cy="26" r="3"/><circle class="fv-b" cx="56" cy="26" r="3"/><rect class="fv-code l1" x="38" y="50" width="70" height="7" rx="3.5"/><rect class="fv-code l2" x="50" y="66" width="92" height="7" rx="3.5"/><rect class="fv-code l3" x="50" y="82" width="58" height="7" rx="3.5"/><rect class="fv-code l4" x="38" y="98" width="82" height="7" rx="3.5"/><rect class="fv-caret" x="124" y="96" width="3" height="11" rx="1.5"/></svg>' },
  { k: 'growth', t: 'Growth', p: 'Campaigns measured, optimised and improved every month.', pts: ['Meta and Google ad campaigns', 'Clear monthly reporting', 'Test, learn and optimise'], svc: 'performance-marketing', cta: 'Performance marketing',
    vis: '<svg viewBox="0 0 200 140"><path class="fv-grid" d="M20 120h164M20 90h164M20 60h164M20 30h164"/><rect class="fv-col g1" x="34" y="92" width="22" height="28" rx="6"/><rect class="fv-col g2" x="70" y="74" width="22" height="46" rx="6"/><rect class="fv-col g3" x="106" y="54" width="22" height="66" rx="6"/><rect class="fv-col g4" x="142" y="30" width="22" height="90" rx="6"/><path class="fv-line" d="M45 86 L81 68 L117 48 L153 22"/><circle class="fv-end" cx="153" cy="22" r="5"/></svg>' },
];
const homeWhy = [
  ['Strategy-first approach', 'Every project starts with your business goals, not a list of deliverables.'],
  ['Creative thinking', 'Original ideas and craft that make brands distinctive.'],
  ['Technology-driven execution', 'An engineering mindset behind websites, tracking and automation.'],
  ['Customised solutions', 'No packaged templates. Plans built around your market and stage.'],
  ['Transparent communication', 'Clear scopes, honest timelines and reporting you can understand.'],
  ['Data-informed decisions', 'We measure what matters and let evidence guide what we do next.'],
  ['Business-focused marketing', 'Success measured in enquiries, bookings and sales, not likes.'],
];
const reels = work[0] ? work[0].videos : [];
const split = (t) => t.split(' ').map((w) => `<span class="w"><span>${w}</span></span>`).join(' ');
CUR = '';
layout({
  route: '',
  title: 'Home',
  desc: site.description,
  jsonld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Kinetix Media', url: site.url }],
  body: `
<div class="loader" aria-hidden="true"><div class="loader__in"><img src="${A('img/mark.png')}" alt="" width="64" height="64"><div class="loader__bar"><i></i></div></div></div>
<section class="h3ro dark" aria-labelledby="hero-h">
  <canvas class="hero__canvas" aria-hidden="true"></canvas>
  <div class="blob blob--a" aria-hidden="true"></div><div class="blob blob--b" aria-hidden="true"></div>
  <div class="wrap h3ro__grid">
    <div class="h3ro__copy">
      <p class="pill-tag" data-anim><i></i>Where creativity meets technology</p>
      <h1 id="hero-h" class="h3ro__title" data-split>We turn ideas into <span class="rotator" aria-label="digital growth"><span class="rotator__track"><b>digital growth.</b><b>bold brands.</b><b>more leads.</b><b>viral content.</b><b>digital growth.</b></span></span></h1>
      <p class="h3ro__lead" data-anim style="--d:.5s">We combine strategy, creativity and technology to help ambitious businesses build stronger brands, connect with their audiences and grow in the digital world.</p>
      <div class="btn-row" data-anim style="--d:.65s"><a class="btn btn--glow magnetic" href="${L('contact/')}"><span>Start a project</span>${I.arrow}</a><a class="btn btn--ghost magnetic" href="${L('work/')}"><span>Explore our work</span></a></div>
      <ul class="h3ro__meta" data-anim style="--d:.8s"><li><b>6</b> core services</li><li><b>4</b> markets: India · US · UK · UAE</li><li><b>Pune</b> headquarters</li></ul>
    </div>
    <div class="phones" data-tilt aria-label="Kinetix Media Reels">
      ${reels.map((v, i) => `<figure class="phone phone--${i}" data-speed="${[0.06, -0.04, 0.09][i]}"><div class="phone__screen"><video src="${A(v.src)}" poster="${A(v.poster)}" muted loop playsinline preload="metadata" data-autoplay aria-label="${esc(v.label)} Reel"></video></div></figure>`).join('')}
      <div class="float-chip float-chip--1"><i></i>Reels that convert</div>
      <div class="float-chip float-chip--2">${I.arrowPlain}Meta &amp; Google Ads</div>
    </div>
  </div>
  <a class="scroll-cue" href="#intro" aria-label="Scroll to content"><span></span></a>
</section>

<div class="ticker" aria-hidden="true"><div class="ticker__track">${[0, 1].map(() => ['Digital Marketing', 'Social Media', 'Performance Marketing', 'Branding', 'Web Development', 'Reels & Video', 'Hospitality', 'Real Estate', 'Startups', 'E-commerce'].map((t) => `<span>${t}</span><i>✦</i>`).join('')).join('')}</div></div>

<section class="sec" id="intro" aria-labelledby="trust-h">
  <div class="wrap">
    <div class="intro">
      <p class="eyebrow" data-anim>Built for ambitious businesses</p>
      <h2 id="trust-h" class="intro__text" data-words>From hotels and property developers to restaurants, startups and retailers, we partner with businesses in India, the US, the UK and the UAE that want more than a social media vendor. They want a team that understands growth.</h2>
      <div class="btn-row" data-anim><a class="link" href="${L('about/')}">About Kinetix ${I.arrowPlain}</a><a class="link" href="${L('industries/')}">Industries we serve ${I.arrowPlain}</a></div>
    </div>
    <div class="forces">
      <div class="forces__head"><p class="eyebrow" data-anim>How we create impact</p><h3 class="t2" data-split>Four forces. One growth engine.</h3><p class="muted" data-anim>Every project runs through all four, so nothing we make is pretty but pointless, or clever but invisible.</p></div>
      <div class="forces__row" role="list">${FORCES.map((f, i) => `<article class="force force--${f.k}${i === 0 ? ' is-on' : ''}" role="listitem" tabindex="0" data-anim style="--d:${i * 0.08}s">
        <div class="force__top"><span class="force__n">0${i + 1}</span><span class="force__arrow" aria-hidden="true">${I.arrowPlain}</span></div>
        <div class="force__vis" aria-hidden="true">${f.vis}</div>
        <div class="force__body"><h4>${f.t}</h4><p>${f.p}</p>
          <div class="force__more"><ul>${f.pts.map((x) => `<li>${x}</li>`).join('')}</ul><a class="link" href="${L('services/' + f.svc + '/')}">${f.cta} ${I.arrowPlain}</a></div>
        </div>
      </article>`).join('')}</div>
    </div>
  </div>
</section>

<section class="sec sec--alt" aria-labelledby="svc-h">
  <div class="wrap">
    <div class="head2"><p class="eyebrow" data-anim>What we do</p><h2 id="svc-h" class="t2" data-split>Digital solutions designed to move businesses forward.</h2><a class="link" href="${L('services/')}" data-anim>All services ${I.arrowPlain}</a></div>
    <div class="bento">
      ${services.map((s, i) => `<a class="bento__card bento__card--${i}${i === 0 ? ' dark' : ''}" href="${L('services/' + s.slug + '/')}" data-anim data-spot style="--d:${(i % 3) * 0.08}s">
        <div class="bento__top"><span class="bento__icon">${GLYPH[s.slug]}</span><span class="bento__n">${s.num}</span></div>
        <div><h3>${s.title}</h3><p>${s.short}</p><ul>${s.items.slice(0, i === 0 ? 5 : 3).map((x) => `<li>${x}</li>`).join('')}</ul></div>
        <span class="bento__go" aria-hidden="true">${I.arrowPlain}</span>
      </a>`).join('')}
    </div>
  </div>
</section>

<section class="sec why3" aria-labelledby="why-h">
  <div class="wrap why3__grid">
    <div class="why3__sticky"><p class="eyebrow" data-anim>Why Kinetix Media</p><h2 id="why-h" class="t2" data-split>More than an agency. Your digital growth partner.</h2><p class="muted" data-anim>Seven principles that shape every engagement, from the first call to the monthly report.</p><a class="btn magnetic" href="${L('about/')}" data-anim><span>How we work</span>${I.arrow}</a></div>
    <ol class="why3__list">${homeWhy.map(([h, p], i) => `<li data-anim><span>${String(i + 1).padStart(2, '0')}</span><div><h3>${h}</h3><p>${p}</p></div></li>`).join('')}</ol>
  </div>
</section>

<section class="sec showcase dark" aria-labelledby="work-h">
  <div class="wrap">
    <div class="head2"><p class="eyebrow" data-anim>Our work</p><h2 id="work-h" class="t2" data-split>Ideas into impact.</h2><a class="link" href="${L('work/')}" data-anim>View portfolio ${I.arrowPlain}</a></div>
    ${work.map((w) => `<a class="case" data-cursor="View" href="${L('work/' + w.slug + '/')}" data-anim>
      <div class="case__media">${w.videos.map((v, i) => `<div class="case__phone" style="--i:${i}"><video src="${A(v.src)}" poster="${A(v.poster)}" muted loop playsinline preload="none" data-autoplay></video></div>`).join('')}</div>
      <div class="case__body"><span class="pill-tag"><i></i>${esc(w.categories.join(' · '))}</span><h3>${esc(w.title)}</h3><p>${esc(w.summary)}</p><dl><div><dt>Client</dt><dd>${esc(w.client)}</dd></div><div><dt>Services</dt><dd>${w.services.map(esc).join(', ')}</dd></div></dl><span class="link">View case study ${I.arrowPlain}</span></div>
    </a>`).join('')}
    <div class="concepts3">${concepts.map(conceptCard).join('')}</div>
    <p class="note" data-anim>${conceptNote}</p>
  </div>
</section>

<section class="sec" aria-labelledby="ind-h">
  <div class="wrap">
    <div class="head2"><p class="eyebrow" data-anim>Industries</p><h2 id="ind-h" class="t2" data-split>We help businesses build their digital future.</h2><a class="link" href="${L('industries/')}" data-anim>All industries ${I.arrowPlain}</a></div>
    <div class="ind3">
      <div class="ind3__list" role="list">${industries.map((i, k) => `<a role="listitem" class="ind3__item${k === 0 ? ' is-on' : ''}" href="${L('industries/' + i.slug + '/')}" data-ind="${k}"><span class="ind3__n">0${k + 1}</span><span class="ind3__t">${i.navTitle}</span>${i.featured ? '<span class="ind3__tag">Focus</span>' : ''}<span class="ind3__go">${I.arrowPlain}</span></a>`).join('')}</div>
      <div class="ind3__stage dark" aria-hidden="true">${industries.map((i, k) => `<div class="ind3__panel${k === 0 ? ' is-on' : ''}" data-panel="${k}"><div class="ind3__art">${art(i.slug, indArt[i.key], '', true)}</div><div class="ind3__copy"><h3>${i.headline}</h3><p>${i.short}</p><ul>${i.solutions.slice(0, 3).map(([h]) => `<li>${h}</li>`).join('')}</ul></div></div>`).join('')}</div>
    </div>
  </div>
</section>

<section class="sec sec--alt hscroll" aria-labelledby="proc-h">
  <div class="hscroll__pin">
    <div class="wrap"><div class="head2"><p class="eyebrow">Our process</p><h2 id="proc-h" class="t2">From first conversation to measurable growth.</h2><div class="hscroll__progress" aria-hidden="true"><i></i></div></div></div>
    <div class="hscroll__track">${PROCESS.map(([t, p], i) => `<article class="pcard"><span class="pcard__n">0${i + 1}</span><div class="pcard__orb" aria-hidden="true"></div><h3>${t}</h3><p>${p}</p></article>`).join('')}</div>
  </div>
</section>

<section class="sec" aria-labelledby="fnd-h">
  <div class="wrap">
    <div class="head2"><p class="eyebrow" data-anim>Founders</p><h2 id="fnd-h" class="t2" data-split>The people behind the vision.</h2><a class="link" href="${L('founders/')}" data-anim>Meet the founders ${I.arrowPlain}</a></div>
    <div class="founders">${site.founders.map((f) => founderCard(f, false)).join('')}</div>
    <div class="quote-band" data-anim>${I.quote}<p>Two different perspectives. One shared ambition: helping businesses move forward through creativity, technology and intelligent strategy.</p></div>
  </div>
</section>

${site.testimonials.length ? `<section class="sec sec--alt" aria-labelledby="tst-h">
  <div class="wrap"><div class="head2"><p class="eyebrow" data-anim>Testimonials</p><h2 id="tst-h" class="t2" data-split>What our clients say.</h2></div>${testimonialsBlock()}</div>
</section>` : `<section class="sec sec--alt" id="offers" aria-labelledby="off-h">
  <div class="wrap"><div class="head2"><p class="eyebrow" data-anim>Work with us</p><h2 id="off-h" class="t2" data-split>Two easy ways to start.</h2></div>${offersBlock()}</div>
</section>`}

<section class="sec" aria-labelledby="ins-h">
  <div class="wrap">
    <div class="head2"><p class="eyebrow" data-anim>Insights</p><h2 id="ins-h" class="t2" data-split>Thinking beyond digital.</h2><a class="link" href="${L('insights/')}" data-anim>All insights ${I.arrowPlain}</a></div>
    <div class="posts">${posts.slice(0, 3).map(postCard).join('')}</div>
  </div>
</section>
<section class="sec planner-sec" id="planner" aria-labelledby="plan-h">
  <div class="wrap">
    <div class="planner" data-anim>
      <div class="planner__intro">
        <p class="eyebrow">Growth plan builder</p>
        <h2 id="plan-h" class="t2">Build your growth plan in 30 seconds.</h2>
        <p class="muted">Answer three quick questions and get a recommended service mix and a 90-day roadmap. Send it to us and we will turn it into a proposal.</p>
        <ol class="planner__steps" aria-hidden="true"><li class="is-on">Goal</li><li>Industry</li><li>Market</li><li>Your plan</li></ol>
      </div>
      <form class="planner__app" id="planner-form" aria-live="polite">
        <fieldset class="pstep is-on" data-step="0"><legend>What is your main goal right now?</legend><div class="opts">${PLAN_GOALS.map((g, i) => `<label class="opt"><input type="radio" name="goal" value="${i}"><span><b>${g.t}</b><small>${g.d}</small></span></label>`).join('')}</div></fieldset>
        <fieldset class="pstep" data-step="1"><legend>Which industry are you in?</legend><div class="opts opts--sm">${[...industries.map((i) => i.title), 'Lifestyle Brands', 'Other'].map((t) => `<label class="opt"><input type="radio" name="industry" value="${esc(t)}"><span><b>${esc(t)}</b></span></label>`).join('')}</div></fieldset>
        <fieldset class="pstep" data-step="2"><legend>Where are your customers?</legend><div class="opts opts--sm">${['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Multiple markets'].map((t) => `<label class="opt"><input type="radio" name="market" value="${t}"><span><b>${t}</b></span></label>`).join('')}</div></fieldset>
        <div class="pstep presult" data-step="3"><p class="eyebrow">Your recommended plan</p><h3 class="presult__title"></h3><div class="presult__grid"><div><h4>Service mix</h4><ul class="presult__svc"></ul></div><div><h4>First 90 days</h4><ol class="presult__road"></ol></div></div><div class="btn-row"><a class="btn btn--glow magnetic presult__send" href="${L('contact/')}"><span>Send me this plan</span>${I.arrow}</a><button type="button" class="btn btn--ghost presult__reset"><span>Start again</span></button></div><p class="small muted">A starting point, not a quote. We tailor every plan after a short discovery call.</p></div>
        <div class="planner__nav"><button type="button" class="btn btn--ghost btn--sm" data-back disabled><span>Back</span></button><span class="planner__count">Step 1 of 3</span></div>
      </form>
    </div>
  </div>
</section>
${ctaBlock()}`,
});

/* ---- About */
CUR = 'about/';
layout({
  route: 'about/',
  title: 'About Kinetix Media',
  desc: 'Kinetix Media is a creative digital growth agency in Pune, India, combining strategy, creativity and technology to help businesses grow in India, the US, UK and UAE.',
  jsonld: [crumbLD([['About', 'about/']])],
  body: `${pageHero({ crumbs: [['About']], eyebrow: 'About Kinetix Media', title: 'Where creativity meets <span class="grad-text">technology.</span>', lead: 'Kinetix Media is a creative digital growth agency that combines strategy, creativity and technology to help businesses build powerful brands, strengthen their digital presence, connect with the right audiences and achieve sustainable growth.' })}
<section class="sec">
  <div class="wrap split">
    <div><p class="eyebrow">Our story</p><h2 class="d3 up rv">Built on two perspectives.</h2></div>
    <div class="prose rv">
      <p class="lead">Kinetix Media was founded in Pune by two brothers with complementary strengths: an IT engineer who thinks in systems and technology, and a US-educated MBA who thinks in strategy and markets.</p>
      <p>We saw too many businesses stuck between agencies that make things look good and consultants who only talk strategy. Kinetix Media exists to bring the two together, with the technical skill to execute properly.</p>
      <p>We work with ambitious businesses in India and internationally, with a particular focus on hospitality, real estate, restaurants, startups, retail and professional services.</p>
    </div>
  </div>
</section>
<section class="sec sec--alt">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">What we believe</p><h2 class="d3 up rv">Strategy. Innovation. Digital growth.</h2></div></div>
    <div class="grid g3">
      ${[['We build brands that move business forward.', 'Branding is not decoration. It is the reason customers choose, trust and pay more.'], ['Think beyond digital. Create what matters.', 'Channels change. Clear thinking about customers and value lasts.'], ['Your vision. Our digital expertise.', 'You know your business. We bring the strategy, creativity and technology to grow it.']].map(([h, p], i) => `<div class="card rv" style="--d:${i * 0.08}s"><span class="n">0${i + 1}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}
    </div>
  </div>
</section>
<section class="sec">
  <div class="wrap">
    <div class="sec-head"><div><p class="eyebrow">Where we work</p><h2 class="d3 up rv">Headquartered in Pune. Built for the world.</h2></div></div>
    <div class="caps rv">${[['India', 'Our home market and headquarters in Pune, Maharashtra.'], ['United States', 'Campaigns and brands for US audiences and NRI buyers.'], ['United Kingdom', 'Digital growth for UK businesses and the diaspora market.'], ['United Arab Emirates', 'Hospitality, real estate and retail in the Gulf.']].map(([b, p]) => `<div class="cap"><b>${b}</b><p>${p}</p></div>`).join('')}</div>
  </div>
</section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">How we work</p><h2 class="d3 up rv">From first conversation to measurable growth.</h2></div></div>${processBlock()}</div></section>
${site.founders.map(spotlight).join('')}
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Leadership</p><h2 class="d3 up rv">The people behind the vision.</h2></div><a class="link" href="${L('founders/')}">Founder profiles ${I.arrowPlain}</a></div><div class="founders">${site.founders.map((f) => founderCard(f, false)).join('')}</div></div></section>
${ctaBlock()}`,
});

/* ---- Founders */
CUR = 'founders/';
layout({
  route: 'founders/',
  title: 'Our Founders: Rahul Rathod & Nakul Rathod',
  desc: 'Meet Rahul Rathod (IT Engineer) and Nakul Rathod (MBA, United States), co-founders of Kinetix Media, a creative digital growth agency in Pune.',
  jsonld: [crumbLD([['Our Founders', 'founders/']]), ...site.founders.map((f) => ({ '@context': 'https://schema.org', '@type': 'Person', name: f.name, jobTitle: f.role, ...(f.photo ? { image: abs('assets/img/' + f.photo + '-800.jpg') } : {}), alumniOf: f.education, worksFor: { '@type': 'Organization', name: 'Kinetix Media' }, ...(f.linkedin ? { sameAs: [f.linkedin] } : {}) }))],
  body: `${pageHero({ crumbs: [['Our Founders']], eyebrow: 'Our founders', title: 'Two perspectives. <span class="outline-text">One vision.</span>', lead: '“Technology creates possibilities. Business strategy gives them direction. Creativity brings them to life.”' })}
${site.founders.map(spotlight).join('')}
<section class="sec sec--alt">
  <div class="wrap">
    <div class="founders">${site.founders.map((f) => founderCard(f, true)).join('')}</div>
    <div class="equation rv"><div><b>Technology</b><span>creates possibilities</span></div><i>+</i><div><b>Strategy</b><span>gives them direction</span></div><i>+</i><div><b>Creativity</b><span>brings them to life</span></div></div>
    <div class="quote-band rv">${I.quote}<p>Two different perspectives. One shared ambition: helping businesses move forward through creativity, technology and intelligent strategy.</p></div>
  </div>
</section>
${ctaBlock('Work directly with the founders.', 'Every Kinetix Media engagement has founder involvement from strategy to delivery. Tell us what you are building.')}`,
});

/* ---- Services overview */
const SVC_VIS = {
  'digital-marketing': { k: 'strategy', svg: FORCES[0].vis },
  'social-media-management': { k: 'social', svg: '<svg viewBox="0 0 200 140"><rect class="fv-win" x="66" y="6" width="68" height="128" rx="14"/><rect class="fv-code l1" x="76" y="22" width="48" height="40" rx="6"/><rect class="fv-code l2" x="76" y="70" width="48" height="6" rx="3"/><rect class="fv-code l3" x="76" y="82" width="32" height="6" rx="3"/><path class="fv-heart h1" d="M150 60c-6-8-18-4-14 6l14 12 14-12c4-10-8-14-14-6Z"/><path class="fv-heart h2" d="M44 86c-4-6-13-3-10 4l10 9 10-9c3-7-6-10-10-4Z"/><circle class="fv-dot" cx="160" cy="104" r="6"/><circle class="fv-dot" cx="36" cy="40" r="4"/></svg>' },
  'performance-marketing': { k: 'growth', svg: FORCES[3].vis },
  'branding-creative-design': { k: 'creativity', svg: FORCES[1].vis },
  'website-design-development': { k: 'technology', svg: FORCES[2].vis },
  'content-creation-video-marketing': { k: 'content', svg: '<svg viewBox="0 0 200 140"><rect class="fv-win" x="30" y="20" width="140" height="84" rx="14"/><circle class="fv-play-bg" cx="100" cy="62" r="22"/><path class="fv-play" d="M93 50v24l20-12Z"/><g class="fv-wave"><rect x="40" y="116" width="6" height="12" rx="3"/><rect x="52" y="112" width="6" height="20" rx="3"/><rect x="64" y="118" width="6" height="8" rx="3"/><rect x="76" y="110" width="6" height="24" rx="3"/><rect x="88" y="116" width="6" height="12" rx="3"/><rect x="100" y="112" width="6" height="20" rx="3"/><rect x="112" y="118" width="6" height="8" rx="3"/><rect x="124" y="110" width="6" height="24" rx="3"/><rect x="136" y="115" width="6" height="14" rx="3"/><rect x="148" y="118" width="6" height="8" rx="3"/></g></svg>' },
};
CUR = 'services/';
layout({
  route: 'services/',
  title: 'Digital Marketing, Branding & Web Development Services',
  desc: 'Digital marketing, social media management, Meta and Google Ads, branding, website development and video content from Kinetix Media, Pune.',
  jsonld: [crumbLD([['Services', 'services/']])],
  body: `${pageHero({ crumbs: [['Services']], eyebrow: 'Services', title: 'Digital solutions designed to move businesses forward.', lead: 'Six connected capabilities, one team. Use one service or combine them into a complete growth programme.' })}
<section class="sec">
  <div class="wrap forces forces--svc">
    <div class="forces__head"><p class="eyebrow" data-anim>What we do</p><h2 class="t2" data-split>Six services. One connected team.</h2><p class="muted" data-anim>Hover or tap a service to see what's included. Use one on its own, or combine them into a complete growth programme.</p></div>
    ${[services.slice(0, 3), services.slice(3, 6)].map((row) => `<div class="forces__row" role="list">${row.map((s, i) => { const v = SVC_VIS[s.slug] || SVC_VIS['digital-marketing']; return `<article class="force force--${v.k}${i === 0 ? ' is-on' : ''}" role="listitem" tabindex="0" data-href="${L('services/' + s.slug + '/')}" data-anim style="--d:${i * 0.08}s">
        <div class="force__top"><span class="force__n">${s.num}</span><span class="force__arrow" aria-hidden="true">${I.arrowPlain}</span></div>
        <div class="force__vis" aria-hidden="true">${v.svg}</div>
        <div class="force__body"><h3 class="force__t">${s.title}</h3><p>${s.short}</p>
          <div class="force__more"><ul>${s.items.slice(0, 4).map((x) => `<li>${x}</li>`).join('')}</ul><a class="link" href="${L('services/' + s.slug + '/')}">Explore this service ${I.arrowPlain}</a></div>
        </div>
      </article>`; }).join('')}</div>`).join('')}
  </div>
</section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">How every engagement runs</p><h2 class="d3 up rv">From first conversation to measurable growth.</h2></div></div>${processBlock()}</div></section>
${ctaBlock('Not sure which service you need?', 'Tell us where your business is today and where you want it to go. We will recommend the right mix.')}`,
});

/* ---- Service detail pages */
services.forEach((s, idx) => {
  const route = `services/${s.slug}/`;
  CUR = route;
  const others = services.filter((x) => x.slug !== s.slug).slice(0, 3);
  const inds = industries.filter((i) => i.services.includes(s.slug));
  layout({
    route,
    title: `${s.title} Services`,
    desc: `${s.title} by Kinetix Media: ${s.short}`,
    jsonld: [
      crumbLD([['Services', 'services/'], [s.title, route]]),
      { '@context': 'https://schema.org', '@type': 'Service', name: s.title, serviceType: s.title, provider: { '@type': 'Organization', name: 'Kinetix Media', url: site.url }, areaServed: ['India', 'United States', 'United Kingdom', 'United Arab Emirates'], description: s.overview },
      { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: s.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
    body: `${pageHero({ crumbs: [['Services', 'services/'], [s.title]], eyebrow: `Service ${s.num}`, title: esc(s.title), lead: esc(s.short), extra: `<div class="svc-hero-tags">${s.items.map((x) => `<span class="chip" style="cursor:default">${x}</span>`).join('')}</div><div class="btn-row" style="margin-top:40px"><a class="btn" href="${L('contact/')}?service=${encodeURIComponent(s.title)}"><span>Start a project</span>${I.arrow}</a></div>` })}
<section class="sec">
  <div class="wrap split split--even" style="align-items:center">
    <div><p class="eyebrow">Overview</p><h2 class="d3 up rv">${esc(s.headline)}</h2><p class="lead rv" style="margin-top:28px">${esc(s.overview)}</p></div>
    <div class="svc-visual rv">${art(s.slug, svcArt[s.slug], s.title + ' visual')}</div>
  </div>
</section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Benefits</p><h2 class="d3 up rv">What it does for your business.</h2></div></div>
  <div class="benefits">${s.benefits.map(([b, p], i) => `<div class="benefit rv"><span class="n">0${i + 1}</span><b>${b}</b><p>${p}</p></div>`).join('')}</div></div></section>
<section class="sec"><div class="wrap split"><div><p class="eyebrow">Deliverables</p><h2 class="d3 up rv">What you get.</h2><p class="muted rv" style="margin-top:20px">Scope is tailored to each client. A typical engagement includes:</p></div><ul class="checklist rv">${s.deliverables.map((d) => `<li>${d}</li>`).join('')}</ul></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Process</p><h2 class="d3 up rv">How we deliver ${esc(s.title.toLowerCase())}.</h2></div></div>
  <div class="mini-steps">${PROCESS.map(([t, p], i) => `<div class="rv" style="--d:${i * 0.06}s"><span>0${i + 1}</span><b>${t}</b><p>${p}</p></div>`).join('')}</div></div></section>
<section class="sec"><div class="wrap split"><div><p class="eyebrow">FAQ</p><h2 class="d3 up rv">Questions, answered.</h2></div><div class="faq rv">${s.faqs.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}<i aria-hidden="true"></i></summary><p>${esc(a)}</p></details>`).join('')}</div></div></section>
${inds.length ? `<section class="sec sec--tight sec--line"><div class="wrap"><p class="eyebrow">Popular with</p><div class="related">${inds.slice(0, 3).map((i) => `<a href="${L('industries/' + i.slug + '/')}">${i.navTitle}${I.arrowPlain}</a>`).join('')}</div></div></section>` : ''}
<section class="sec sec--tight sec--line"><div class="wrap"><p class="eyebrow">Other services</p><div class="related">${others.map((o) => `<a href="${L('services/' + o.slug + '/')}">${o.title}${I.arrowPlain}</a>`).join('')}</div></div></section>
${ctaBlock(`Let's talk ${s.title.toLowerCase()}.`, 'Tell us about your business and goals. We will reply within one business day with next steps.')}`,
  });
});

/* ---- Work */
const workCats = ['Branding', 'Website Development', 'Social Media Marketing', 'Performance Marketing', 'Creative Campaigns'];
CUR = 'work/';
layout({
  route: 'work/',
  title: 'Our Work & Case Studies',
  desc: 'Selected branding, website, social media, performance marketing and creative campaign work by Kinetix Media.',
  jsonld: [crumbLD([['Our Work', 'work/']])],
  body: `${pageHero({ crumbs: [['Our Work']], eyebrow: 'Portfolio', title: 'Ideas into <span class="grad-text">impact.</span>', lead: 'Real projects, real craft. We only show work we produced and have permission to publish, and we only quote results we can verify.' })}
<section class="sec">
  <div class="wrap">
    <div class="filters" role="group" aria-label="Filter projects" data-filter-group="#work-list" data-empty="#work-empty"><button class="chip is-on" data-filter="all" aria-pressed="true">All work</button>${workCats.map((c) => `<button class="chip" data-filter="${c}" aria-pressed="false">${c}</button>`).join('')}</div>
    <div class="work-grid" id="work-list">${work.map(workCard).join('')}${workSlot()}</div>
  </div>
</section>
<section class="sec sec--alt" aria-labelledby="concept-h">
  <div class="wrap">
    <div class="head2"><p class="eyebrow" data-anim>Concept work</p><h2 id="concept-h" class="t2" data-split>How we'd approach your industry.</h2></div>
    <p class="note concept-note" data-anim>${conceptNote}</p>
    <div class="concepts3">${concepts.map(conceptCard).join('')}</div>
  </div>
</section>
${ctaBlock('Your project could be next.', "Let's create something meaningful together. Tell us about your business, your goals and where you want to go.")}`,
});
work.forEach((w) => {
  const route = `work/${w.slug}/`;
  CUR = route;
  layout({
    route,
    title: `${w.title} | Case Study`,
    desc: w.summary,
    ogType: 'article',
    jsonld: [crumbLD([['Our Work', 'work/'], [w.title, route]]), { '@context': 'https://schema.org', '@type': 'CreativeWork', name: w.title, creator: { '@type': 'Organization', name: 'Kinetix Media' }, description: w.summary, dateCreated: w.year }],
    body: `${pageHero({ crumbs: [['Our Work', 'work/'], [w.title]], eyebrow: 'Case study', title: esc(w.title), lead: esc(w.summary), extra: `<div class="facts rv"><div><h4>Client</h4><p>${esc(w.client)}</p></div><div><h4>Industry</h4><p>${esc(w.industry)}</p></div><div><h4>Services</h4><p>${w.services.map(esc).join('<br>')}</p></div><div><h4>Year</h4><p>${w.year}</p></div></div>` })}
<section class="sec"><div class="wrap split"><div><p class="eyebrow">Overview</p><h2 class="d3 up rv">The brief.</h2></div><div class="prose rv"><p class="lead">${esc(w.overview)}</p><h3>The challenge</h3><p>${esc(w.challenge)}</p></div></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Approach</p><h2 class="d3 up rv">Three creative routes.</h2></div></div><div class="grid g3">${w.approach.map(([h, p], i) => `<div class="card rv" style="--d:${i * 0.08}s"><span class="n">0${i + 1}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></div></section>
${w.videos.length ? `<section class="sec"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">The work</p><h2 class="d3 up rv">Watch the series.</h2></div></div><div class="reels">${w.videos.map((v) => `<figure class="reel rv"><video src="${A(v.src)}" poster="${A(v.poster)}" controls playsinline preload="none"></video><figcaption>${esc(v.label)}</figcaption></figure>`).join('')}</div></div></section>` : ''}
<section class="sec sec--line"><div class="wrap"><p class="eyebrow">Gallery</p><div class="gallery rv">${w.gallery.map((g) => `<img src="${A(g)}" alt="Frame from ${esc(w.title)}" loading="lazy">`).join('')}</div></div></section>
<section class="sec sec--alt"><div class="wrap split"><div><p class="eyebrow">Results</p><h2 class="d3 up rv">Outcomes.</h2></div><div class="rv">${w.results.length ? `<ul class="checklist">${w.results.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : `<p class="lead">Performance results will be added once verified. We never publish estimated or unverified numbers.</p>`}</div></div></section>
${ctaBlock('Want content like this for your brand?')}`,
  });
});

/* ---- Concept projects */
concepts.forEach((c) => {
  const route = `work/${c.slug}/`;
  CUR = route;
  layout({
    route,
    title: `${c.title} | Concept`,
    desc: `Concept project: ${c.summary}`,
    jsonld: [crumbLD([['Our Work', 'work/'], [c.title, route]])],
    body: `${pageHero({ crumbs: [['Our Work', 'work/'], ['Concept']], eyebrow: 'Concept project', title: esc(c.title), lead: esc(c.summary), extra: `<div class="facts rv"><div><h4>Type</h4><p>Concept (not client work)</p></div><div><h4>Brand</h4><p>${esc(c.brand)} (fictional)</p></div><div><h4>Industry</h4><p>${esc(c.industry)}</p></div><div><h4>Services</h4><p>${c.services.map(esc).join('<br>')}</p></div></div>` })}
<section class="sec sec--tight"><div class="wrap"><div class="concept-banner rv"><b>About this concept</b><span>${conceptNote}</span></div></div></section>
<section class="sec" style="padding-top:0"><div class="wrap split"><div><p class="eyebrow">The challenge</p><h2 class="d3 up rv">The problem.</h2></div><div class="prose rv"><p class="lead">${esc(c.challenge)}</p><h3>${esc(c.idea[1])}</h3><p>${esc(c.idea[2])}</p></div></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">What it could look like</p><h2 class="d3 up rv">Feed and ad mockups.</h2></div></div><div class="concept-visuals" style="${cVars(c)}"><div class="rv">${conceptMock(c)}</div><div class="rv" style="--d:.1s">${adMock(c)}</div></div></div></section>
<section class="sec"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Reel ideas</p><h2 class="d3 up rv">Three scripts to start.</h2></div></div><div class="grid g3">${c.reels.map(([h, p], i) => `<div class="card rv" style="--d:${i * 0.08}s"><span class="n">0${i + 1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">The plan</p><h2 class="d3 up rv">How we'd roll it out.</h2></div></div><div class="grid g4">${c.plan.map(([h, p], i) => `<div class="card rv" style="--d:${i * 0.08}s"><span class="n">0${i + 1}</span><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join('')}</div></div></section>
<section class="sec"><div class="wrap split"><div><p class="eyebrow">Measurement</p><h2 class="d3 up rv">What we'd track.</h2><p class="muted rv" style="margin-top:20px">Targets are agreed with you after a discovery call. We don't promise numbers in advance.</p></div><ul class="checklist rv">${c.measure.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></div></section>
<section class="sec sec--tight sec--line"><div class="wrap"><p class="eyebrow">More concepts</p><div class="related">${concepts.filter((o) => o !== c).map((o) => `<a href="${L('work/' + o.slug + '/')}">${esc(o.title)}${I.arrowPlain}</a>`).join('')}<a href="${L('industries/' + c.industrySlug + '/')}">${esc(c.industry)} marketing${I.arrowPlain}</a></div></div></section>
${ctaBlock('Want a plan like this for your business?', 'Start with a free growth audit, or tell us about your goals and we will put together a plan built around your market.')}`,
  });
});

/* ---- Industries */
CUR = 'industries/';
layout({
  route: 'industries/',
  title: 'Industries We Serve',
  desc: 'Digital marketing for hotels and hospitality, real estate developers, restaurants and cafes, startups, retail and e-commerce, and professional services.',
  jsonld: [crumbLD([['Industries', 'industries/']])],
  body: `${pageHero({ crumbs: [['Industries']], eyebrow: 'Industries', title: 'We help businesses build their digital future.', lead: 'Every industry buys differently. We bring sector-specific strategy, content and campaigns, with particular depth in hospitality and real estate.' })}
<section class="sec">
  <div class="wrap">
    <div class="ind-feature">${industries.filter((i) => i.featured).map((i) => `<a class="ind-big dark rv" href="${L('industries/' + i.slug + '/')}"><div class="ind-big__art" aria-hidden="true">${art(i.slug, indArt[i.key], '', true)}</div><span class="tag">Focus industry</span><h3 class="up">${i.title}</h3><p>${i.intro}</p><span class="link">Explore ${I.arrowPlain}</span></a>`).join('')}</div>
    <div class="ind-row">${industries.filter((i) => !i.featured).map((i) => `<a class="ind-sm rv" href="${L('industries/' + i.slug + '/')}"><h3>${i.navTitle}${I.arrowPlain}</h3><p>${i.short}</p></a>`).join('')}</div>
  </div>
</section>
${ctaBlock()}`,
});
industries.forEach((ind) => {
  const route = `industries/${ind.slug}/`;
  CUR = route;
  const svc = ind.services.map((s) => services.find((x) => x.slug === s));
  const rel = posts.filter((p) => (ind.key === 'hospitality' && p.category === 'Hospitality Marketing') || (ind.key === 'realestate' && p.category === 'Real Estate Marketing')).concat(posts).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3);
  layout({
    route,
    title: ind.featured ? `${ind.navTitle} Agency` : `Digital Marketing for ${ind.title}`,
    desc: `${ind.short} Kinetix Media helps ${ind.title.toLowerCase()} businesses grow in India, the US, UK and UAE.`,
    jsonld: [crumbLD([['Industries', 'industries/'], [ind.navTitle, route]])],
    body: `${pageHero({ crumbs: [['Industries', 'industries/'], [ind.navTitle]], eyebrow: ind.title, title: esc(ind.headline), lead: esc(ind.intro), extra: `<div class="btn-row" style="margin-top:40px"><a class="btn" href="${L('contact/')}?industry=${encodeURIComponent(ind.title)}"><span>Start a project</span>${I.arrow}</a><a class="btn btn--ghost" href="${waHref('Hi Kinetix Media, I would like to discuss ' + ind.navTitle.toLowerCase() + '.')}"${waAttrs}><span>Connect on WhatsApp</span></a></div>` })}
${ind.featured ? `<div class="wrap" style="padding-top:clamp(40px,5vw,72px)"><div class="svc-visual rv" style="aspect-ratio:21/8">${art(ind.slug + 'hero', indArt[ind.key], ind.title)}</div></div>` : ''}
<section class="sec"><div class="wrap split"><div><p class="eyebrow">The challenge</p><h2 class="d3 up rv">What holds ${ind.key === 'corporate' ? 'firms' : 'businesses'} back.</h2></div><ul class="checklist rv">${ind.challenges.map((c) => `<li>${c}</li>`).join('')}</ul></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Solutions</p><h2 class="d3 up rv">Marketing built for ${esc(ind.title.toLowerCase())}.</h2></div></div><div class="grid ${ind.solutions.length > 4 ? 'g3' : 'g2'}">${ind.solutions.map(([h, p], i) => `<div class="card rv" style="--d:${(i % 3) * 0.06}s"><span class="n">0${i + 1}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></div></section>
<section class="sec"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Recommended services</p><h2 class="d3 up rv">The right mix.</h2></div></div><div class="svc-list">${svc.map((s) => `<a class="svc-row rv" href="${L('services/' + s.slug + '/')}"><span class="svc-row__n">${s.num}</span><h3>${s.title}</h3><div><p>${s.short}</p></div><span class="svc-row__go" aria-hidden="true">${I.arrowPlain}</span></a>`).join('')}</div></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Insights</p><h2 class="d3 up rv">Further reading.</h2></div></div><div class="posts">${rel.map(postCard).join('')}</div></div></section>
${concepts.filter((c) => c.industrySlug === ind.slug).map((c) => `<section class="sec"><div class="wrap"><div class="head2"><p class="eyebrow">Concept</p><h2 class="t2" style="font-size:clamp(28px,3.4vw,46px)">See how we'd approach it.</h2></div><div class="concepts3 concepts3--one">${conceptCard(c)}</div><p class="note">${conceptNote}</p></div></section>`).join('')}
${ctaBlock(`Grow your ${ind.key === 'hospitality' ? 'property' : ind.key === 'realestate' ? 'next project' : 'business'} with Kinetix.`)}`,
  });
});

/* ---- Insights */
const cats = [...new Set(posts.map((p) => p.category))];
CUR = 'insights/';
layout({
  route: 'insights/',
  title: 'Insights: Digital Marketing, Branding & Growth',
  desc: 'Practical articles on digital marketing, social media, branding, SEO, Meta Ads, Google Ads, websites, hospitality and real estate marketing.',
  jsonld: [crumbLD([['Insights', 'insights/']]), { '@context': 'https://schema.org', '@type': 'Blog', name: 'Kinetix Media Insights', url: abs('insights/') }],
  body: `${pageHero({ crumbs: [['Insights']], eyebrow: 'Insights & blog', title: 'Thinking beyond digital.', lead: 'Practical ideas on marketing, branding, technology and growth, written by the Kinetix Media team.' })}
<section class="sec">
  <div class="wrap">
    <a class="post-feature rv" href="${L('insights/' + posts[0].slug + '/')}"><div class="post-card__art">${postArt(posts[0])}</div><div><div class="post-card__meta"><b>${posts[0].category}</b><span>${fmtDate(posts[0].date)}</span><span>${posts[0].read} min read</span></div><h2>${esc(posts[0].title)}</h2><p class="lead" style="margin:20px 0 28px">${esc(posts[0].excerpt)}</p><span class="link">Read article ${I.arrowPlain}</span></div></a>
    <div class="filters" role="group" aria-label="Filter by category" data-filter-group="#post-list" data-empty="#post-empty"><button class="chip is-on" data-filter="all" aria-pressed="true">All</button>${cats.map((c) => `<button class="chip" data-filter="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>
    <div class="posts" id="post-list">${posts.slice(1).map(postCard).join('')}</div>
    <p id="post-empty" class="muted" hidden>The featured article above is the latest in this category. More coming soon.</p>
  </div>
</section>
${ctaBlock()}`,
});
posts.forEach((p) => {
  const route = `insights/${p.slug}/`;
  CUR = route;
  const related = posts.filter((x) => x.slug !== p.slug).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 3);
  layout({
    route,
    title: p.title,
    desc: p.excerpt,
    ogType: 'article',
    jsonld: [crumbLD([['Insights', 'insights/'], [p.title, route]]), { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.excerpt, datePublished: p.date, articleSection: p.category, author: { '@type': 'Organization', name: 'Kinetix Media' }, publisher: { '@type': 'Organization', name: 'Kinetix Media', logo: { '@type': 'ImageObject', url: abs('assets/img/mark.png') } }, mainEntityOfPage: abs(route) }],
    body: `<section class="phero dark"><div class="wrap article-head"><ol class="crumbs" aria-label="Breadcrumb"><li><a href="${L('')}">Home</a></li><li><a href="${L('insights/')}">Insights</a></li><li aria-current="page">${esc(p.category)}</li></ol><p class="eyebrow">${esc(p.category)}</p><h1 class="d3 rv">${esc(p.title)}</h1><div class="article-meta"><b>Kinetix Media</b><span>${fmtDate(p.date)}</span><span>${p.read} min read</span></div></div></section>
<div class="wrap" style="padding-top:clamp(40px,5vw,72px)"><div class="svc-visual" style="aspect-ratio:21/8">${postArt(p)}</div></div>
<section class="sec" style="padding-top:clamp(48px,6vw,88px)"><div class="wrap article-layout"><article class="prose"><p class="lead">${esc(p.excerpt)}</p>${p.body}</article>
<aside class="article-aside"><h4>Need help with this?</h4><p class="muted" style="font-size:15px">Talk to the Kinetix Media team about ${esc(p.category.toLowerCase())} for your business.</p><a class="btn btn--sm" href="${L('contact/')}"><span>Let's talk</span>${I.arrow}</a></aside></div></section>
<section class="sec sec--alt"><div class="wrap"><div class="sec-head"><div><p class="eyebrow">Related articles</p><h2 class="d3 up">Keep reading.</h2></div><a class="link" href="${L('insights/')}">All insights ${I.arrowPlain}</a></div><div class="posts">${related.map(postCard).join('')}</div></div></section>
${ctaBlock()}`,
  });
});

/* ---- Contact */
const opts = (arr) => arr.map((x) => `<option>${esc(x)}</option>`).join('');
const I_MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>';
const I_SPARK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>';
const I_ROCKET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M9 15l-3-3c1-4 4.5-9 12-9 0 7.5-5 11-9 12Z"/><circle cx="15" cy="9" r="1.6"/></svg>';
const I_STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/></svg>';
const waPretty = site.whatsapp ? '+' + site.whatsapp.replace(/^(\d{2})(\d{5})(\d{5})$/, '$1 $2 $3') : '';
const CONTACT_FAQ = [
  ['How quickly will you reply?', 'Within one business day. WhatsApp is usually the fastest way to reach us.'],
  ['Do you work with businesses outside India?', 'Yes. We work with businesses in India, the United States, the United Kingdom and the UAE, and schedule calls around your time zone.'],
  ['What does the free growth audit include?', 'A short, honest review of your Instagram profile and website: what is working, what to fix first, and a few quick wins you can do yourself.'],
  ["I'm not sure which service I need. Is that okay?", 'Absolutely. Just describe your business and goals, and we will recommend the right mix. You can also try the growth plan builder on our home page.'],
];
CUR = 'contact/';
const typeTile = (v, t, d, ic, checked) => `<label class="ctype"><input type="radio" name="enquiry_type" value="${v}"${checked ? ' checked' : ''}><span class="ctype__box"><span class="ctype__ic">${ic}</span><b>${t}</b><small>${d}</small></span></label>`;
CUR = 'contact/';
layout({
  route: 'contact/',
  title: 'Contact Us | Start a Project',
  desc: 'Start a project with Kinetix Media. Tell us about your business and goals and we will reply within one business day.',
  jsonld: [crumbLD([['Contact', 'contact/']]), { '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contact Kinetix Media', url: abs('contact/') }],
  body: `<section class="phero dark chero">
  <div class="wrap chero__grid">
    <div>
      <ol class="crumbs" aria-label="Breadcrumb"><li><a href="${L('')}">Home</a></li><li aria-current="page">Contact</li></ol>
      <p class="eyebrow">Let's talk</p>
      <h1 class="d2" data-split>Let's build what's next.</h1>
      <p class="lead rv" style="--d:.1s">Tell us where your business is today and where you want it to go. You'll hear back from a founder, not a sales team.</p>
      <ul class="chero__chips rv" style="--d:.2s"><li>Reply within 1 business day</li><li>No-obligation first call</li><li>India · US · UK · UAE</li></ul>
    </div>
    <div class="qcards rv" style="--d:.15s">
      ${site.whatsapp ? `<a class="qcard qcard--wa" href="${waHref()}" target="_blank" rel="noopener"><span class="qcard__ic">${I.wa}</span><span><small>Fastest reply</small><b>Chat on WhatsApp</b><em>${waPretty}</em></span>${I.arrowPlain}</a>` : ''}
      <a class="qcard" href="mailto:${site.email}"><span class="qcard__ic">${I_MAIL}</span><span><small>Email us</small><b>Send an email</b><em>${site.email}</em></span>${I.arrowPlain}</a>
      <a class="qcard" href="?offer=audit#start" data-offer="audit"><span class="qcard__ic">${I_SPARK}</span><span><small>Free</small><b>Get a growth audit</b><em>Instagram + website review in 48 hours</em></span>${I.arrowPlain}</a>
    </div>
  </div>
</section>

<section class="sec csec" id="start">
  <div class="wrap cshell">
    <aside class="cside dark">
      <div class="blob blob--a" aria-hidden="true"></div>
      <p class="eyebrow">What happens next</p>
      <ol class="csteps">
        <li><span>01</span><div><b>We read your brief</b><p>A founder reviews every enquiry and replies within one business day.</p></div></li>
        <li><span>02</span><div><b>Discovery call</b><p>A short, no-obligation call to understand your business, audience and goals.</p></div></li>
        <li><span>03</span><div><b>Your plan</b><p>A clear recommendation with scope, timeline and a transparent quote.</p></div></li>
      </ol>
      <div class="cfounder">
        <span class="avs">${site.founders.filter((f) => f.photo).map((f) => `<img src="${A('img/' + f.photo + '-sq-600.webp')}" alt="${esc(f.name)}, ${esc(f.role)} of Kinetix Media" width="56" height="56" loading="lazy">`).join('')}</span>
        <div><b>You'll speak with the founders</b><span>Rahul &amp; Nakul Rathod, Co-Founders</span></div>
      </div>
      <dl class="cmeta">
        <div><dt>Studio</dt><dd>${site.city}, ${site.region}, ${site.country}</dd></div>
        <div><dt>Follow</dt><dd><span class="socials" style="margin:0">${[['Instagram', site.social.instagram, I.ig], ['Facebook', site.social.facebook, I.fb], ['LinkedIn', site.social.linkedin, I.li]].filter((s) => s[1]).map(([n, u, ic]) => `<a class="icon-btn" href="${u}" target="_blank" rel="noopener" aria-label="${n}">${ic}</a>`).join('')}</span></dd></div>
      </dl>
    </aside>

    <form id="enquiry" class="cform" novalidate aria-label="Project enquiry form">
      <div class="cform__head"><h2>Tell us about your project</h2><p>Takes about 2 minutes. Fields marked <em>*</em> are required.</p></div>

      <fieldset class="cgroup">
        <legend><span>01</span>What can we help with?</legend>
        <div class="ctypes">
          ${typeTile('A project', 'Start a project', 'Branding, social, ads, website or content', I_ROCKET, true)}
          ${typeTile('Free growth audit', 'Free growth audit', 'An honest review of your Instagram and website', I_SPARK)}
          ${typeTile('Founding client programme', 'Founding client', 'Founding pricing for our first five clients', I_STAR)}
        </div>
        <div class="offer-note" id="offer-note" hidden></div>
      </fieldset>

      <fieldset class="cgroup">
        <legend><span>02</span>About you</legend>
        <div class="cgrid">
          <div class="field" data-field="name"><label for="f-name">Full name <em>*</em></label><input id="f-name" name="name" autocomplete="name" placeholder="Your name" required><span class="err" aria-live="polite"></span></div>
          <div class="field" data-field="business"><label for="f-biz">Business name</label><input id="f-biz" name="business" autocomplete="organization" placeholder="Company or brand"></div>
          <div class="field" data-field="email"><label for="f-email">Email <em>*</em></label><input id="f-email" name="email" type="email" autocomplete="email" placeholder="you@company.com" required><span class="err" aria-live="polite"></span></div>
          <div class="field" data-field="phone"><label for="f-phone">Phone / WhatsApp <em>*</em></label><input id="f-phone" name="phone" type="tel" autocomplete="tel" placeholder="+91 98765 43210" required><span class="err" aria-live="polite"></span></div>
        </div>
      </fieldset>

      <fieldset class="cgroup">
        <legend><span>03</span>Your project</legend>
        <div class="field" data-field="services"><span class="flabel">Services you're interested in</span><div class="pills">${services.map((s) => `<label class="pill"><input type="checkbox" name="services" value="${esc(s.title)}"><span>${s.title}</span></label>`).join('')}</div><span class="err" aria-live="polite"></span></div>
        <div class="cgrid">
          <div class="field" data-field="industry"><label for="f-ind">Industry</label><select id="f-ind" name="industry"><option value="">Select industry</option>${opts([...industries.map((i) => i.title), 'Lifestyle Brands', 'Other'])}</select><span class="err" aria-live="polite"></span></div>
          <div class="field" data-field="country"><label for="f-country">Country</label><select id="f-country" name="country"><option value="">Select country</option>${opts(['India', 'United States', 'United Kingdom', 'United Arab Emirates', 'Other'])}</select></div>
          <div class="field" data-field="budget"><label for="f-budget">Estimated budget</label><select id="f-budget" name="budget"><option value="">Select a range</option>${opts(['Under ₹50,000', '₹50,000 – ₹1,50,000', '₹1,50,000 – ₹5,00,000', '₹5,00,000+', 'USD / GBP / AED: discuss on call', 'Not sure yet'])}</select></div>
          <div class="field" data-field="timeline"><label for="f-time">Timeline</label><select id="f-time" name="timeline"><option value="">Select a timeline</option>${opts(['As soon as possible', 'Within 1 month', '1–3 months', '3+ months', 'Just exploring'])}</select></div>
        </div>
        <div class="field" data-field="message"><label for="f-msg">Tell us about your goals <em>*</em></label><textarea id="f-msg" name="message" placeholder="What does your business do, and what would success look like in 6 months?" required></textarea><span class="err" aria-live="polite"></span></div>
      </fieldset>

      <fieldset class="cgroup cgroup--last">
        <div class="cgrid">
          <div class="field" data-field="contact_pref"><label for="f-pref">Best way to reach you</label><select id="f-pref" name="contact_preference">${opts(['WhatsApp', 'Phone call', 'Email'])}</select></div>
          <div class="field" data-field="source"><label for="f-src">How did you find us?</label><select id="f-src" name="source"><option value="">Select</option>${opts(['Instagram', 'Google search', 'LinkedIn', 'Referral', 'Other'])}</select></div>
        </div>
        <input class="hp" type="text" name="company_website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="field" data-field="consent"><label class="consent"><input type="checkbox" name="consent" value="yes"><span>I agree to Kinetix Media contacting me about this enquiry, as described in the <a href="${L('privacy-policy/')}">Privacy Policy</a>.</span></label><span class="err" aria-live="polite"></span></div>
      </fieldset>

      <div class="cform__foot"><button class="btn btn--block" type="submit"><span>Send enquiry</span>${I.arrow}</button><p>Prefer to chat? <a href="${waHref()}"${waAttrs}>Message us on WhatsApp</a></p></div>
      <div class="form-status" role="status" aria-live="polite"></div>
    </form>
  </div>
</section>

<section class="sec sec--alt cfaq">
  <div class="wrap split"><div><p class="eyebrow">Before you ask</p><h2 class="d3 rv">Good to know.</h2></div><div class="faq rv">${CONTACT_FAQ.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></div>
</section>
<script>(function(){var q=new URLSearchParams(location.search);var s=q.getAll('service'),i=q.get('industry'),c=q.get('country'),g=q.get('goal');document.querySelectorAll('input[name=services]').forEach(function(x){if(s.indexOf(x.value)>-1)x.checked=true});var pick=function(id,v){if(!v)return;var e=document.getElementById(id);for(var k=0;k<e.options.length;k++)if(e.options[k].text===v)e.selectedIndex=k};pick('f-ind',i);pick('f-country',c);var m=document.getElementById('f-msg'),n=document.getElementById('offer-note');if(g){m.value='My main goal: '+g+'.\\n\\n'}
var NOTES={'Free growth audit':['<b>Free growth audit.</b> Add your Instagram handle and website in the goals box. We will send your review within 48 hours.','Instagram: @\\nWebsite: \\n\\nWhat I want to improve: '],'Founding client programme':['<b>Founding client programme.</b> We are choosing five founding clients. Tell us about your business and goals and we will reply within one business day.','']};
var setType=function(v,fill){var r=document.querySelector('input[name=enquiry_type][value="'+v+'"]');if(r)r.checked=true;var x=NOTES[v];if(x){n.innerHTML=x[0];n.hidden=false;if(fill&&x[1]&&!m.value)m.value=x[1]}else{n.hidden=true}};
document.querySelectorAll('input[name=enquiry_type]').forEach(function(r){r.addEventListener('change',function(){setType(r.value,true)})});
var o=q.get('offer');if(o==='audit'){setType('Free growth audit',true);['Social Media Management','Website Design & Development'].forEach(function(v){var x=document.querySelector('input[name=services][value="'+v+'"]');if(x)x.checked=true})}else if(o==='founding'){setType('Founding client programme',true)}
document.querySelectorAll('[data-offer=audit]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();var r=document.querySelector('input[name=enquiry_type][value="Free growth audit"]');if(r){r.checked=true;r.dispatchEvent(new Event('change'))}document.getElementById('start').scrollIntoView({behavior:'smooth'});setTimeout(function(){document.getElementById('f-name').focus({preventScroll:true})},600)})});})();</script>`,
});

/* ---- Legal */
const legalNote = '<p class="legal-note">This is a template prepared for Kinetix Media. Please have it reviewed by a qualified legal professional before launch.</p>';
const updated = fmtDate('2026-12-16');
CUR = 'privacy-policy/';
layout({
  route: 'privacy-policy/',
  title: 'Privacy Policy',
  desc: 'How Kinetix Media collects, uses and protects personal information.',
  body: `${pageHero({ crumbs: [['Privacy Policy']], eyebrow: 'Legal', title: 'Privacy policy.', lead: `Last updated ${updated}` })}
<section class="sec legal"><div class="wrap prose">${legalNote}
<p>Kinetix Media ("we", "us", "our") respects your privacy. This policy explains what personal information we collect through ${site.url.replace('https://', '')} and how we use it. It is intended to align with India's Digital Personal Data Protection Act, 2023 and, for visitors in the UK and EU, the GDPR.</p>
<h2>Information we collect</h2><ul><li><strong>Information you give us:</strong> your name, business name, email address, phone number, industry, country, services of interest, budget, timeline and message when you submit an enquiry or contact us by email or WhatsApp.</li><li><strong>Usage information:</strong> pages visited, device and browser type, approximate location and referral source, collected through cookies and analytics tools if enabled.</li></ul>
<h2>How we use it</h2><ul><li>To respond to your enquiry and provide proposals and services.</li><li>To communicate about an ongoing project.</li><li>To improve our website and marketing.</li><li>To meet legal and accounting obligations.</li></ul><p>We do not sell your personal information.</p>
<h2>Legal basis and consent</h2><p>We process enquiry data on the basis of your consent and to take steps at your request before entering into a contract. You can withdraw consent at any time by emailing us.</p>
<h2>Sharing</h2><p>We share information only with service providers that help us operate, such as hosting, form processing, email, analytics and advertising platforms, and only as needed for those purposes, or where required by law.</p>
<h2>Cookies and analytics</h2><p>We may use cookies and similar technologies for analytics and advertising measurement (for example Google Analytics and Meta Pixel). You can control cookies in your browser settings.</p>
<h2>Retention</h2><p>We keep enquiry information for as long as necessary for the purposes above, normally no longer than 24 months after our last contact unless a client relationship requires longer.</p>
<h2>Your rights</h2><p>You can ask to access, correct or delete your personal information, or object to its use, by writing to <a href="mailto:${site.email}">${site.email}</a>.</p>
<h2>Security</h2><p>We use reasonable technical and organisational measures to protect personal information. No method of transmission over the internet is completely secure.</p>
<h2>International transfers</h2><p>As we work with clients in several countries and use global service providers, your information may be processed outside your country. We take steps to ensure it remains protected.</p>
<h2>Contact</h2><p>Kinetix Media, ${site.city}, ${site.region}, ${site.country}. Email: <a href="mailto:${site.email}">${site.email}</a>.</p>
</div></section>`,
});
CUR = 'terms/';
layout({
  route: 'terms/',
  title: 'Terms & Conditions',
  desc: 'Terms and conditions for using the Kinetix Media website.',
  body: `${pageHero({ crumbs: [['Terms & Conditions']], eyebrow: 'Legal', title: 'Terms & conditions.', lead: `Last updated ${updated}` })}
<section class="sec legal"><div class="wrap prose">${legalNote}
<p>These terms govern your use of the Kinetix Media website. By using the website you agree to them.</p>
<h2>Use of the website</h2><p>You may use this website for lawful purposes only. You must not misuse it, attempt to gain unauthorised access, or interfere with its operation.</p>
<h2>Intellectual property</h2><p>All content on this website, including text, graphics, logos, videos and design, belongs to Kinetix Media or its licensors and may not be copied or reused without written permission. Client work shown is published with permission and remains subject to the client's rights.</p>
<h2>Information on this website</h2><p>Content is provided for general information. Articles do not constitute professional advice for your specific situation. We try to keep information accurate but make no warranties about completeness or accuracy.</p>
<h2>Services</h2><p>Any services we provide are governed by a separate proposal, statement of work or agreement. Nothing on this website is a binding offer.</p>
<h2>Third-party links</h2><p>We are not responsible for the content or practices of websites we link to.</p>
<h2>Limitation of liability</h2><p>To the extent permitted by law, Kinetix Media is not liable for any indirect or consequential loss arising from use of this website.</p>
<h2>Governing law</h2><p>These terms are governed by the laws of India, and the courts of Pune, Maharashtra have jurisdiction.</p>
<h2>Changes</h2><p>We may update these terms from time to time. The date above shows when they were last changed.</p>
<h2>Contact</h2><p>Questions? Email <a href="mailto:${site.email}">${site.email}</a>.</p>
</div></section>`,
});

/* ---- 404 (root) */
CUR = '';
(function () {
  const before = pages.length;
  layout({ route: '404/', title: 'Page not found', desc: 'Page not found.', noindex: true, body: `<section class="nf dark" style="background:var(--purple-bg)"><div class="wrap"><p class="eyebrow">Error 404</p><h1 class="d1 up">Lost in <span class="grad-text">space.</span></h1><p class="lead" style="margin:28px auto 40px">The page you are looking for has moved or does not exist.</p><div class="btn-row" style="justify-content:center"><a class="btn" href="/"><span>Back home</span>${I.arrow}</a></div></div></section>` });
  // also expose as /404.html for static hosts; rewrite relative asset paths to absolute
  const html = fs.readFileSync(path.join(OUT, '404/index.html'), 'utf8').replace(/(href|src)="\.\.\//g, '$1="/');
  fs.writeFileSync(path.join(OUT, '404.html'), html);
  pages.length = before;
})();

/* ---- assets, sitemap, robots */
fs.cpSync(path.join(ROOT, 'src/assets'), path.join(OUT, 'assets'), { recursive: true });
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => !p.noindex).map((p) => `  <url><loc>${abs(p.route)}</loc><lastmod>${today}</lastmod><priority>${p.route === '' ? '1.0' : p.route.split('/').length > 2 ? '0.7' : '0.8'}</priority></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${abs('sitemap.xml')}\n`);
console.log(`Built ${pages.length} pages into ${path.relative(ROOT, OUT)}/`);

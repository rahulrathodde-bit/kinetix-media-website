/* Kinetix Media: site interactions. No dependencies. */
(function () {
  'use strict';
  var d = document, w = window;
  d.documentElement.classList.remove('no-js');
  var reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KX = w.KX || {};

  /* Navigation: background on scroll, hide on scroll down ------------------ */
  var nav = d.querySelector('.nav');
  var lastY = 0;
  function onScroll() {
    var y = w.scrollY;
    if (nav) {
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > 500 && y > lastY && !d.body.classList.contains('nav-open'));
    }
    lastY = y;
  }
  w.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var burger = d.querySelector('.nav__burger');
  if (burger) {
    burger.addEventListener('click', function () {
      var open = d.body.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', open);
      var m = d.getElementById('mnav');
      if (m) m.setAttribute('aria-hidden', !open);
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && d.body.classList.contains('nav-open')) burger.click();
    });
  }

  /* Reveal on scroll -------------------------------------------------------- */
  var rv = d.querySelectorAll('.rv');
  if ('IntersectionObserver' in w && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('is-in'); });

  /* Process timeline progress ---------------------------------------------- */
  var proc = d.querySelector('.process');
  if (proc) {
    var bar = proc.querySelector('.process__bar');
    var steps = proc.querySelectorAll('.step');
    var tick = function () {
      var r = proc.getBoundingClientRect();
      var vh = w.innerHeight;
      var p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      bar.style.setProperty('--p', p.toFixed(3));
      steps.forEach(function (s, i) { s.classList.toggle('is-on', p >= (i + 0.2) / steps.length); });
    };
    w.addEventListener('scroll', tick, { passive: true });
    w.addEventListener('resize', tick);
    tick();
  }

  /* Testimonials carousel --------------------------------------------------- */
  d.querySelectorAll('.tst').forEach(function (t) {
    var track = t.querySelector('.tst__track');
    var n = track.children.length, i = 0;
    var count = t.querySelector('.tst__count');
    function go(k) {
      i = (k + n) % n;
      track.style.transform = 'translateX(' + -100 * i + '%)';
      if (count) count.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(n).padStart(2, '0');
      Array.prototype.forEach.call(track.children, function (s, j) { s.setAttribute('aria-hidden', j !== i); });
    }
    var prev = t.querySelector('[data-prev]'), next = t.querySelector('[data-next]');
    if (prev) prev.addEventListener('click', function () { go(i - 1); });
    if (next) next.addEventListener('click', function () { go(i + 1); });
    var timer = !reduce && n > 1 ? setInterval(function () { go(i + 1); }, 7000) : null;
    t.addEventListener('pointerenter', function () { clearInterval(timer); });
    go(0);
  });

  /* Filters (portfolio + insights) ----------------------------------------- */
  d.querySelectorAll('[data-filter-group]').forEach(function (g) {
    var target = d.querySelector(g.getAttribute('data-filter-group'));
    if (!target) return;
    var empty = d.querySelector(g.getAttribute('data-empty'));
    g.addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      g.querySelectorAll('.chip').forEach(function (c) { c.classList.toggle('is-on', c === b); c.setAttribute('aria-pressed', c === b); });
      var f = b.getAttribute('data-filter');
      var shown = 0;
      target.querySelectorAll('[data-cats]').forEach(function (it) {
        var ok = f === 'all' || it.getAttribute('data-cats').split('|').indexOf(f) > -1;
        it.hidden = !ok;
        if (ok) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    });
  });

  /* WhatsApp links --------------------------------------------------------- */
  function waUrl(text) {
    return KX.whatsapp ? 'https://wa.me/' + KX.whatsapp + '?text=' + encodeURIComponent(text || 'Hi Kinetix Media, I would like to discuss a project.') : null;
  }

  /* Contact form ------------------------------------------------------------ */
  var form = d.getElementById('enquiry');
  if (form) {
    var status = form.querySelector('.form-status');
    var submit = form.querySelector('[type=submit]');
    var setErr = function (name, msg) {
      var f = form.querySelector('[data-field="' + name + '"]');
      if (!f) return;
      f.classList.toggle('is-invalid', !!msg);
      var e = f.querySelector('.err');
      if (e) e.textContent = msg || '';
    };
    var validate = function () {
      var ok = true, v = function (n) { return (form.elements[n] && form.elements[n].value || '').trim(); };
      var checks = {
        name: v('name').length > 1 ? '' : 'Please enter your full name.',
        email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email')) ? '' : 'Please enter a valid email address.',
        phone: /^[+()\d\s-]{7,20}$/.test(v('phone')) ? '' : 'Please enter a valid phone number with country code.',
        message: v('message').length > 9 ? '' : 'Tell us a little about your goals (10+ characters).',
        consent: form.elements.consent.checked ? '' : 'Please agree so we can contact you.',
      };
      Object.keys(checks).forEach(function (k) { setErr(k, checks[k]); if (checks[k]) ok = false; });
      return ok;
    };
    form.addEventListener('input', function (e) { var f = e.target.closest('.field'); if (f && f.classList.contains('is-invalid')) validate(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      status.className = 'form-status';
      if (form.elements.company_website && form.elements.company_website.value) return; // bot
      if (!validate()) {
        var first = form.querySelector('.is-invalid input, .is-invalid select, .is-invalid textarea');
        if (first) first.focus();
        return;
      }
      var fd = new FormData(form);
      var data = {};
      fd.forEach(function (val, key) {
        if (key === 'company_website') return;
        data[key] = data[key] ? data[key] + ', ' + val : val;
      });
      data.page = location.href;
      var summary = 'New project enquiry\n\n' + Object.keys(data).map(function (k) { return k.replace(/_/g, ' ') + ': ' + data[k]; }).join('\n');

      if (KX.formEndpoint) {
        submit.disabled = true; submit.querySelector('span').textContent = 'Sending…';
        var body = Object.assign({}, data, KX.web3formsKey ? { access_key: KX.web3formsKey, subject: 'New enquiry from ' + data.name } : {});
        fetch(KX.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r; })
          .then(function () {
            form.reset();
            status.className = 'form-status is-ok';
            status.textContent = 'Thank you. Your enquiry has reached us and we will reply within one business day.';
            if (w.gtag) w.gtag('event', 'generate_lead');
            if (w.fbq) w.fbq('track', 'Lead');
          })
          .catch(function () {
            status.className = 'form-status is-err';
            status.innerHTML = 'Something went wrong. Please email us at <a href="mailto:' + KX.email + '">' + KX.email + '</a>' + (KX.whatsapp ? ' or <a href="' + waUrl(summary) + '">message us on WhatsApp</a>.' : '.');
          })
          .finally(function () { submit.disabled = false; submit.querySelector('span').textContent = 'Send enquiry'; });
      } else {
        // No backend configured yet: hand the enquiry to WhatsApp or email so it is never lost.
        var wa = waUrl(summary);
        status.className = 'form-status is-ok';
        status.textContent = wa ? 'Opening WhatsApp with your enquiry…' : 'Opening your email app with your enquiry…';
        location.href = wa || 'mailto:' + KX.email + '?subject=' + encodeURIComponent('Project enquiry: ' + (data.business || data.name)) + '&body=' + encodeURIComponent(summary);
      }
    });
  }

  /* Pause case-study videos except the one playing ------------------------ */
  d.querySelectorAll('.reel video').forEach(function (v) {
    v.addEventListener('play', function () { d.querySelectorAll('.reel video').forEach(function (o) { if (o !== v) o.pause(); }); });
  });


  /* ================= V3 motion layer ================= */
  var fine = w.matchMedia('(hover: hover) and (pointer: fine)').matches && w.innerWidth > 900;
  var root = d.documentElement;

  // Loader (home only, once per session)
  var loader = d.querySelector('.loader');
  var heroDelay = 0;
  if (loader) {
    var seen = false;
    try { seen = sessionStorage.getItem('kx-seen') === '1'; sessionStorage.setItem('kx-seen', '1'); } catch (e) {}
    if (seen || reduce) { d.body.classList.add('no-loader', 'is-loaded'); }
    else {
      heroDelay = 900;
      var done = function () { d.body.classList.add('is-loaded'); };
      setTimeout(done, 1100);
    }
  } else d.body.classList.add('is-loaded');

  // Split headings into words
  function splitWords(el, cls) {
    var i = 0;
    var walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/);
          var frag = d.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
            if (cls === 'ww') { var s1 = d.createElement('span'); s1.className = 'ww'; s1.textContent = p; frag.appendChild(s1); }
            else { var o = d.createElement('span'); o.className = 'w'; var inn = d.createElement('span'); inn.textContent = p; inn.style.setProperty('--i', i++); o.appendChild(inn); frag.appendChild(o); }
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && !n.classList.contains('rotator')) walk(n);
      });
    };
    walk(el);
  }
  var splits = d.querySelectorAll('[data-split]');
  splits.forEach(function (el) { el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim()); splitWords(el); });
  var animEls = d.querySelectorAll('[data-split], [data-anim]');
  if ('IntersectionObserver' in w && !reduce) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var t = e.target, inHero = t.closest('.h3ro');
        setTimeout(function () { t.classList.add('is-in'); }, inHero ? heroDelay : 0);
        io2.unobserve(t);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    animEls.forEach(function (el) { io2.observe(el); });
  } else animEls.forEach(function (el) { el.classList.add('is-in'); });

  // Scroll-lit intro words
  var lit = d.querySelectorAll('[data-words]');
  lit.forEach(function (el) { splitWords(el, 'ww'); });
  // Parallax + progress + scroll-driven bits
  var bar = d.querySelector('.progress');
  var para = d.querySelectorAll('[data-speed]');
  var hs = d.querySelector('.hscroll'), track = hs && hs.querySelector('.hscroll__track'), hprog = hs && hs.querySelector('.hscroll__progress');
  var whyItems = d.querySelectorAll('.why3__list li');
  function sizeH() {
    if (!hs) return;
    if (w.innerWidth > 900 && !reduce) { var extra = track.scrollWidth - w.innerWidth; hs.style.height = (w.innerHeight + Math.max(0, extra)) + 'px'; }
    else { hs.style.height = ''; track.style.transform = ''; }
  }
  sizeH(); w.addEventListener('resize', sizeH);
  var ticking = false;
  function onFrame() {
    ticking = false;
    var y = w.scrollY, vh = w.innerHeight, H = d.documentElement.scrollHeight - vh;
    if (bar) bar.style.transform = 'scaleX(' + (H > 0 ? y / H : 0) + ')';
    if (!reduce) para.forEach(function (el) { el.style.setProperty('--py', (y * parseFloat(el.dataset.speed) * -1).toFixed(1) + 'px'); });
    lit.forEach(function (el) {
      var r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return;
      var words = el._ww || (el._ww = el.querySelectorAll('.ww'));
      var p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      var n = Math.round(p * words.length);
      words.forEach(function (wd, k) { wd.classList.toggle('on', k < n || reduce); });
    });
    if (hs && w.innerWidth > 900 && !reduce) {
      var r2 = hs.getBoundingClientRect(), total = hs.offsetHeight - vh;
      var p2 = Math.min(1, Math.max(0, -r2.top / (total || 1)));
      track.style.transform = 'translate3d(' + (-p2 * Math.max(0, track.scrollWidth - w.innerWidth)) + 'px,0,0)';
      if (hprog) hprog.style.setProperty('--p', p2.toFixed(3));
    }
    whyItems.forEach(function (li) { var r3 = li.getBoundingClientRect(); li.classList.toggle('is-active', r3.top < vh * 0.55 && r3.bottom > vh * 0.45); });
  }
  w.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onFrame); } }, { passive: true });
  onFrame();

  // Videos: play only while visible
  var vids = d.querySelectorAll('video[data-autoplay]');
  if ('IntersectionObserver' in w && !reduce) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var v = e.target; if (e.isIntersecting) { v.preload = 'auto'; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause(); });
    }, { threshold: 0.25 });
    vids.forEach(function (v) { vio.observe(v); });
  }

  // Industries switcher
  var indItems = d.querySelectorAll('.ind3__item');
  indItems.forEach(function (it) {
    var act = function () {
      var k = it.dataset.ind;
      indItems.forEach(function (o) { o.classList.toggle('is-on', o === it); });
      d.querySelectorAll('.ind3__panel').forEach(function (p) { p.classList.toggle('is-on', p.dataset.panel === k); });
    };
    it.addEventListener('mouseenter', act); it.addEventListener('focus', act);
  });

  if (fine && !reduce) {
    // Custom cursor
    var cur = d.querySelector('.cursor'), dot = d.querySelector('.cursor-dot');
    if (cur && dot) {
      var cx2 = -100, cy2 = -100, rx = -100, ry = -100;
      d.addEventListener('pointermove', function (e) { cx2 = e.clientX; cy2 = e.clientY; d.body.classList.add('has-cursor'); dot.style.transform = 'translate(' + cx2 + 'px,' + cy2 + 'px)'; }, { passive: true });
      d.addEventListener('pointerleave', function () { d.body.classList.remove('has-cursor'); });
      var looping = false; var loop = function () { rx += (cx2 - rx) * 0.2; ry += (cy2 - ry) * 0.2; cur.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)'; if (Math.abs(cx2 - rx) + Math.abs(cy2 - ry) > 0.5) requestAnimationFrame(loop); else looping = false; };
      d.addEventListener('pointermove', function () { if (!looping) { looping = true; requestAnimationFrame(loop); } }, { passive: true });
      d.addEventListener('pointerover', function (e) { cur.classList.toggle('is-hover', !!e.target.closest('a, button, summary, label, [data-ind]')); });
    }
    // Magnetic buttons
    d.querySelectorAll('.magnetic').forEach(function (b) {
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.25) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.35) + 'px)'; });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
    // Spotlight cards
    d.querySelectorAll('[data-spot]').forEach(function (c) {
      c.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); });
    });
    // Hero phones tilt
    var tilt = d.querySelector('[data-tilt]'), heroEl = d.querySelector('.h3ro');
    if (tilt && heroEl) {
      heroEl.addEventListener('pointermove', function (e) { var r = heroEl.getBoundingClientRect(); var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; tilt.style.transform = 'rotateY(' + (x * 12) + 'deg) rotateX(' + (-y * 10) + 'deg)'; });
      heroEl.addEventListener('pointerleave', function () { tilt.style.transform = ''; });
    }
  }


  /* ================= V4 advanced layer ================= */
  // Page transitions: purple wipe on internal navigation
  var pt = d.querySelector('.pt');
  if (pt && !reduce) {
    d.body.classList.add('pt-enter');
    requestAnimationFrame(function () { requestAnimationFrame(function () { d.body.classList.add('pt-ready'); }); });
    d.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(mailto|tel|https?|javascript):/i.test(href)) return;
      var url = new URL(href, location.href);
      if (url.pathname === location.pathname && url.hash) return;
      e.preventDefault();
      d.body.classList.add('pt-leave');
      setTimeout(function () { location.href = url.href; }, 520);
    });
    w.addEventListener('pageshow', function (e) { if (e.persisted) d.body.classList.remove('pt-leave'); });
  }

  // (Custom smooth scrolling removed: native scrolling is faster and never fights the browser.)

  // Velocity-reactive ticker
  var tickEl = d.querySelector('.ticker__track');
  if (tickEl && !reduce) {
    var lastS = w.scrollY, x = 0, vel = 0;
    var tickOn = true;
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { var was = tickOn; tickOn = es[0].isIntersecting; if (tickOn && !was) { lastS = w.scrollY; requestAnimationFrame(run); } }).observe(tickEl);
    function run() {
      if (!tickOn) return;
      var y = w.scrollY; vel += ((y - lastS) - vel) * 0.1; lastS = y;
      x -= 0.6 + Math.abs(vel) * 0.25;
      var half = tickEl.scrollWidth / 2; if (-x > half) x += half;
      tickEl.style.animation = 'none';
      tickEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0) skewX(' + Math.max(-12, Math.min(12, -vel * 0.4)).toFixed(2) + 'deg)';
      requestAnimationFrame(run);
    }
    requestAnimationFrame(run);
  }

  // Cursor labels
  var curEl = d.querySelector('.cursor');
  if (curEl && fine && !reduce) {
    d.addEventListener('pointerover', function (e) {
      var t = e.target.closest('[data-cursor]');
      curEl.textContent = t ? t.getAttribute('data-cursor') : '';
      curEl.classList.toggle('is-label', !!t);
    });
  }

  // Quick-contact dock
  var dock = d.querySelector('.dock'), dockBtn = dock && dock.querySelector('.dock__toggle');
  if (dockBtn) {
    dockBtn.addEventListener('click', function () { var o = dock.classList.toggle('is-open'); dockBtn.setAttribute('aria-expanded', o); });
    d.addEventListener('click', function (e) { if (!dock.contains(e.target)) { dock.classList.remove('is-open'); dockBtn.setAttribute('aria-expanded', 'false'); } });
  }
  // Back to top with progress ring
  var top = d.querySelector('.totop');
  if (top) {
    var ring = top.querySelector('.totop__ring'), C = 2 * Math.PI * 22;
    ring.style.strokeDasharray = C;
    var upd = function () { var H = d.documentElement.scrollHeight - w.innerHeight, p = H > 0 ? w.scrollY / H : 0; ring.style.strokeDashoffset = C * (1 - p); top.classList.toggle('is-on', w.scrollY > 700); if (dock) dock.classList.toggle('is-up', w.scrollY > 700); };
    w.addEventListener('scroll', upd, { passive: true }); upd();
    top.addEventListener('click', function () { w.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });
  }

  // Live Pune clock
  var clocks = d.querySelectorAll('[data-clock]');
  if (clocks.length) {
    var setClock = function () { var t = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }); clocks.forEach(function (c) { c.textContent = t; }); };
    setClock(); setInterval(setClock, 30000);
  }

  // Mega menu: close on Escape
  d.querySelectorAll('.has-mega').forEach(function (li) {
    li.addEventListener('keydown', function (e) { if (e.key === 'Escape') { li.querySelector('a').focus(); li.classList.add('is-closed'); } });
    li.addEventListener('mouseleave', function () { li.classList.remove('is-closed'); });
    li.addEventListener('focusout', function () { setTimeout(function () { if (!li.contains(d.activeElement)) li.classList.remove('is-closed'); }, 0); });
  });

  // Growth plan builder
  var pf = d.getElementById('planner-form');
  if (pf && KX.plan) {
    var steps = pf.querySelectorAll('.pstep'), back = pf.querySelector('[data-back]'), count = pf.querySelector('.planner__count');
    var dots = d.querySelectorAll('.planner__steps li'), pcur = 0;
    var ROAD = ['Weeks 1–2: discovery call, audit and goals', 'Weeks 3–4: strategy, plan and creative direction', 'Month 2: build and launch the first assets and campaigns', 'Month 3: measure, optimise and scale what works'];
    var show = function (k) {
      pcur = k;
      steps.forEach(function (st, i) { st.classList.toggle('is-on', i === k); });
      dots.forEach(function (dt, i) { dt.classList.toggle('is-on', i <= k); });
      back.disabled = k === 0 || k === 3;
      count.textContent = k < 3 ? 'Step ' + (k + 1) + ' of 3' : 'Plan ready';
      pf.classList.toggle('is-done', k === 3);
    };
    var build = function () {
      var g = KX.plan.goals[+pf.elements.goal.value], ind = pf.elements.industry.value, mk = pf.elements.market.value;
      pf.querySelector('.presult__title').textContent = g.t + ' for ' + ind.toLowerCase() + (mk ? (mk === 'Multiple markets' ? ' across multiple markets' : ' in ' + (mk === 'India' ? '' : 'the ') + mk) : '');
      var ul = pf.querySelector('.presult__svc'); ul.innerHTML = '';
      g.svc.forEach(function (s, i) { var li = d.createElement('li'); var a = d.createElement('a'); a.href = s.u; var b = d.createElement('b'); b.textContent = (i === 0 ? 'Lead: ' : 'Support: ') + s.t; var sm = d.createElement('small'); sm.textContent = s.d; a.appendChild(b); a.appendChild(sm); li.appendChild(a); ul.appendChild(li); });
      var ol = pf.querySelector('.presult__road'); ol.innerHTML = '';
      ROAD.forEach(function (r) { var li = d.createElement('li'); li.textContent = r; ol.appendChild(li); });
      var send = pf.querySelector('.presult__send'), u = new URL(send.getAttribute('href'), location.href);
      u.search = '';
      g.svc.forEach(function (s) { u.searchParams.append('service', s.t); });
      u.searchParams.set('industry', ind); if (mk && mk !== 'Multiple markets') u.searchParams.set('country', mk); u.searchParams.set('goal', g.t);
      send.href = u.href;
    };
    pf.addEventListener('change', function (e) {
      if (e.target.type !== 'radio') return;
      setTimeout(function () { if (pcur === 2) { build(); show(3); } else show(pcur + 1); }, 220);
    });
    back.addEventListener('click', function () { if (pcur > 0) show(pcur - 1); });
    pf.querySelector('.presult__reset').addEventListener('click', function () { pf.reset(); show(0); });
    show(0);
  }


  /* V7 welcome popup: "How can we help?" ------------------------------------ */
  (function () {
    var pop = d.getElementById('hpop');
    if (!pop) return;
    var KEY = 'kx-pop', ls = w.localStorage, ss = w.sessionStorage, shown = false, lastFocus = null;
    try {
      var st = JSON.parse(ls.getItem(KEY) || 'null');
      if (st && (st.done || Date.now() - st.t < 3 * 864e5)) return; // sent, or closed in the last 3 days
      if (ss.getItem(KEY)) return;
    } catch (e) {}
    var form = pop.querySelector('form'), done = pop.querySelector('.hpop__done'), err = pop.querySelector('.hpop__err');
    var remember = function (o) { try { ls.setItem(KEY, JSON.stringify(Object.assign({ t: Date.now() }, o || {}))); ss.setItem(KEY, '1'); } catch (e) {} };
    var open = function () {
      if (shown) return; shown = true;
      try { ss.setItem(KEY, '1'); } catch (e) {}
      lastFocus = d.activeElement;
      pop.hidden = false; d.documentElement.classList.add('hpop-open');
      requestAnimationFrame(function () { pop.classList.add('is-open'); });
      setTimeout(function () { var f = pop.querySelector('.hpop__chips input'); if (f) f.focus({ preventScroll: true }); }, 350);
      d.removeEventListener('mouseout', exitIntent);
    };
    var close = function () {
      pop.classList.remove('is-open'); d.documentElement.classList.remove('hpop-open');
      if (!pop.dataset.sent) remember();
      setTimeout(function () { pop.hidden = true; }, 350);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    };
    pop.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
    d.addEventListener('keydown', function (e) {
      if (pop.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { // keep focus inside the dialog
        var f = [].slice.call(pop.querySelectorAll('button, input, textarea, a[href]')).filter(function (x) { return x.offsetParent; });
        if (!f.length) return;
        if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    // When: 8 seconds after landing, or when a desktop visitor moves to leave the page.
    var exitIntent = function (e) { if (!e.relatedTarget && e.clientY < 8) open(); };
    var start = function () {
      setTimeout(open, 8000);
      setTimeout(function () { d.addEventListener('mouseout', exitIntent); }, 3000);
    };
    if (d.readyState === 'complete') start(); else w.addEventListener('load', start);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = function (n) { return (form.elements[n].value || '').trim(); };
      var needs = [].slice.call(form.querySelectorAll('input[name=need]:checked')).map(function (x) { return x.value; });
      form.querySelectorAll('.is-bad').forEach(function (x) { x.classList.remove('is-bad'); });
      var bad = [];
      if (v('name').length < 2) bad.push('name');
      if (!/^[+()\d\s-]{7,20}$/.test(v('phone'))) bad.push('phone');
      if (bad.length) {
        bad.forEach(function (n) { form.elements[n].closest('label').classList.add('is-bad'); });
        err.textContent = bad.indexOf('name') > -1 ? 'Please add your name and a valid phone number.' : 'Please add a valid phone number with country code.';
        form.elements[bad[0]].focus(); return;
      }
      err.textContent = '';
      var data = { name: v('name'), phone: v('phone'), looking_for: needs.join(', ') || 'Not specified', message: v('message'), source: 'Website popup', page: location.href };
      var summary = 'Hi Kinetix Media, I would like to connect.\n\nName: ' + data.name + '\nPhone: ' + data.phone + '\nLooking for: ' + data.looking_for + (data.message ? '\nMessage: ' + data.message : '');
      var finish = function () {
        pop.dataset.sent = '1'; remember({ done: 1 });
        form.hidden = true; done.hidden = false; done.querySelector('button').focus();
        if (w.gtag) w.gtag('event', 'generate_lead', { method: 'popup' });
        if (w.fbq) w.fbq('track', 'Lead');
      };
      if (KX.formEndpoint) {
        var btn = form.querySelector('[type=submit] span'); btn.textContent = 'Sending…';
        var body = Object.assign({}, data, KX.web3formsKey ? { access_key: KX.web3formsKey, subject: 'New popup enquiry from ' + data.name } : {});
        fetch(KX.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
          .then(function (r) { if (!r.ok) throw new Error(r.status); finish(); })
          .catch(function () { btn.textContent = "Let's connect"; err.textContent = 'Something went wrong. Please try WhatsApp or email instead.'; });
      } else {
        var wa = waUrl(summary);
        if (wa) w.open(wa, '_blank', 'noopener');
        else location.href = 'mailto:' + KX.email + '?subject=' + encodeURIComponent('New enquiry: ' + data.name) + '&body=' + encodeURIComponent(summary);
        done.querySelector('p').textContent = wa ? 'WhatsApp has opened with your details. Just press send and a founder will reply soon.' : 'Your email app has opened with your details. Just press send and a founder will reply soon.';
        finish();
      }
    });
  })();


  /* V8 four forces accordion (home forces + services page rows) -------------- */
  (function () {
    var fine = w.matchMedia('(hover: hover) and (min-width: 901px)').matches;
    d.querySelectorAll('.forces__row').forEach(function (row) {
      var cards = [].slice.call(row.querySelectorAll('.force'));
      var set = function (c) { cards.forEach(function (x) { x.classList.toggle('is-on', x === c); }); };
      cards.forEach(function (c) {
        if (fine) c.addEventListener('mouseenter', function () { set(c); });
        c.addEventListener('focus', function () { set(c); });
        c.addEventListener('click', function (e) {
          if (e.target.closest('a')) return;
          if (c.classList.contains('is-on') && c.dataset.href) { location.href = c.dataset.href; return; }
          set(c);
        });
        c.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && c.classList.contains('is-on') && c.dataset.href) { location.href = c.dataset.href; return; }
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(c); }
        });
      });
    });
  })();

  /* Hero: kinetic 3D structure (canvas 2D, no libraries) -------------------- */
  var cv = d.querySelector('.hero__canvas');
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d');
    var DPR = Math.min(w.devicePixelRatio || 1, 1.25);
    var W, H, cx, cy, S;
    var mx = 0, my = 0, tx = 0, ty = 0;
    var pts = [], edges = [], dust = [];
    var PHI = (1 + Math.sqrt(5)) / 2;

    // Icosahedron, subdivided once, for a crisp geometric core.
    var V = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]];
    var F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    var norm = function (p) { var l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
    var core = V.map(norm), cache = {}, edgeSet = {};
    var mid = function (a, b) { var k = a < b ? a + '_' + b : b + '_' + a; if (cache[k] == null) { var A = core[a], B = core[b]; core.push(norm([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2])); cache[k] = core.length - 1; } return cache[k]; };
    var addE = function (a, b) { var k = a < b ? a + '_' + b : b + '_' + a; if (!edgeSet[k]) { edgeSet[k] = 1; edges.push([a, b]); } };
    F.forEach(function (f) { var a = mid(f[0], f[1]), b = mid(f[1], f[2]), c = mid(f[2], f[0]); [[f[0], a, c], [f[1], b, a], [f[2], c, b], [a, b, c]].forEach(function (t) { addE(t[0], t[1]); addE(t[1], t[2]); addE(t[2], t[0]); }); });
    core.forEach(function (p) { pts.push({ x: p[0] * 0.62, y: p[1] * 0.62, z: p[2] * 0.62, k: 0 }); });

    // Orbit rings
    var rings = [{ r: 1.05, tilt: 1.15, spin: 0.35, n: 120, k: 1 }, { r: 1.32, tilt: -0.55, spin: -0.22, n: 150, k: 2 }, { r: 1.62, tilt: 0.25, spin: 0.14, n: 180, k: 3 }];
    rings.forEach(function (R) { for (var i = 0; i < R.n; i++) { var a = (i / R.n) * Math.PI * 2; R.pts = R.pts || []; R.pts.push(a); } });

    for (var i = 0; i < 110; i++) dust.push({ x: (Math.random() - 0.5) * 6, y: (Math.random() - 0.5) * 4, z: (Math.random() - 0.5) * 4, s: Math.random() * 1.2 + 0.3, v: Math.random() * 0.002 + 0.0006 });

    var resize = function () {
      var r = cv.getBoundingClientRect();
      W = r.width; H = r.height;
      cv.width = W * DPR; cv.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      var mobile = W < 860;
      cx = mobile ? W * 0.7 : W * 0.7;
      cy = mobile ? H * 0.17 : H * 0.42;
      S = mobile ? W * 0.3 : Math.min(W, H) * 0.3;
    };
    resize();
    w.addEventListener('resize', resize);
    w.addEventListener('pointermove', function (e) { tx = e.clientX / W - 0.5; ty = e.clientY / H - 0.5; }, { passive: true });

    var rot = function (p, ax, ay) {
      var cosy = Math.cos(ay), siny = Math.sin(ay), cosx = Math.cos(ax), sinx = Math.sin(ax);
      var x = p.x * cosy - p.z * siny, z = p.x * siny + p.z * cosy;
      var y = p.y * cosx - z * sinx; z = p.y * sinx + z * cosx;
      return { x: x, y: y, z: z };
    };
    var proj = function (p) { var f = 3.2 / (3.2 + p.z); return { x: cx + p.x * S * f, y: cy + p.y * S * f, f: f, z: p.z }; };
    var col = function (z, a) {
      var t = Math.min(1, Math.max(0, (z + 1.2) / 2.4)); // near = white, far = lavender (on purple)
      var r = Math.round(255 + (196 - 255) * t), g = Math.round(255 + (160 - 255) * t), b = 255;
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    };

    var visible = true, t0 = performance.now();
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible && !reduce) requestAnimationFrame(frame); }).observe(cv);

    function frame(now) {
      var t = ((now || performance.now()) - t0) / 1000;
      mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
      ctx.clearRect(0, 0, W, H);
      var ay = t * 0.12 + mx * 0.6, ax = 0.35 + my * 0.4;

      // dust
      dust.forEach(function (p) {
        p.y -= p.v; if (p.y < -2) p.y = 2;
        var q = proj(rot(p, ax * 0.3, ay * 0.2));
        ctx.fillStyle = 'rgba(200,200,230,' + (0.25 * q.f) + ')';
        ctx.fillRect(q.x, q.y, p.s, p.s);
      });

      // rings
      rings.forEach(function (R, ri) {
        var prev = null;
        for (var i = 0; i <= R.n; i++) {
          var a = R.pts[i % R.n] + t * R.spin;
          var p = { x: Math.cos(a) * R.r, y: 0, z: Math.sin(a) * R.r };
          var c = Math.cos(R.tilt), s = Math.sin(R.tilt);
          p = { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
          var q = proj(rot(p, ax, ay));
          if (prev) {
            ctx.strokeStyle = col(q.z, 0.12 + 0.35 * (q.f - 0.6));
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
          if (i % (ri === 0 ? 10 : 15) === 0) {
            ctx.fillStyle = col(q.z, 0.9 * q.f);
            ctx.beginPath(); ctx.arc(q.x, q.y, 1.6 * q.f, 0, 6.283); ctx.fill();
          }
          prev = q;
        }
        // signal travelling on the ring (accent)
        if (ri === 1) {
          var a2 = t * 0.9;
          var p2 = { x: Math.cos(a2) * R.r, y: 0, z: Math.sin(a2) * R.r };
          var c2 = Math.cos(R.tilt), s2 = Math.sin(R.tilt);
          p2 = { x: p2.x, y: -p2.z * s2, z: p2.z * c2 };
          var q2 = proj(rot(p2, ax, ay));
          var g = ctx.createRadialGradient(q2.x, q2.y, 0, q2.x, q2.y, 16);
          g.addColorStop(0, 'rgba(184,255,57,0.95)'); g.addColorStop(1, 'rgba(184,255,57,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q2.x, q2.y, 16, 0, 6.283); ctx.fill();
        }
      });

      // core
      var breathe = 1 + Math.sin(t * 0.8) * 0.03;
      var P = pts.map(function (p) { return proj(rot({ x: p.x * breathe, y: p.y * breathe, z: p.z * breathe }, ax + t * 0.05, ay * 1.6)); });
      edges.forEach(function (e) {
        var A = P[e[0]], B = P[e[1]];
        var z = (A.z + B.z) / 2;
        ctx.strokeStyle = col(z, z < 0 ? 0.55 : 0.16);
        ctx.lineWidth = z < 0 ? 1.1 : 0.7;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      });
      P.forEach(function (q) { if (q.z < 0) { ctx.fillStyle = 'rgba(255,255,255,' + 0.7 * (q.f - 0.7) + ')'; ctx.fillRect(q.x - 1, q.y - 1, 2, 2); } });

      if (visible && !reduce) requestAnimationFrame(frame);
    }
    frame();
  }
})();

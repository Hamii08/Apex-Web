/* =========================================================
   main.js — no dependencies
   ========================================================= */
(function () {
  'use strict';

  /* ---------- Footer year ---------- */
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Sticky header shade ---------- */
  var header = document.getElementById('siteHeader');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-stuck', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Tabbed sections (services, engagement models) ----------
     Standard ARIA tab pattern: click selects, arrow keys move between
     tabs, Home/End jump to the ends. Only the selected tab is tabbable. */
  // there is more than one tablist on the page (services, engagement models),
  // so each is wired independently rather than assuming a single one
  [].forEach.call(document.querySelectorAll('[role="tablist"]'), function (tablist) {
    var tabs = [].slice.call(tablist.querySelectorAll('[role="tab"]'));

    var selectTab = function (tab, moveFocus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.setAttribute('tabindex', on ? '0' : '-1');

        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (!panel) return;
        panel.hidden = !on;
        panel.classList.toggle('is-active', on);
        if (on) {
          // restart the stagger animation on the panel being shown
          panel.classList.remove('is-switching');
          void panel.offsetWidth;
          panel.classList.add('is-switching');
        }
      });
      if (moveFocus) tab.focus();
    };

    tablist.addEventListener('click', function (e) {
      var tab = e.target.closest('[role="tab"]');
      if (tab) selectTab(tab, false);
    });

    tablist.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var next = null;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      e.preventDefault();
      selectTab(next, true);
    });
  });

  /* ---------- Insight figures ----------
     Fills the percentage bars and counts the numbers up. Runs once per
     figure, triggered by the same observer that handles scroll reveal.  */
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var runDial = function (stat) {
    if (stat.dataset.dialDone) return;
    stat.dataset.dialDone = '1';

    // percentage figures carry a progress bar; counts don't
    var fill = stat.querySelector('.stat__bar span');
    if (fill) {
      var pct = parseFloat(fill.getAttribute('data-pct'));
      if (isNaN(pct)) pct = 0;
      fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
    }

    var num = stat.querySelector('.stat__num');
    if (!num) return;
    var target = parseInt(num.getAttribute('data-count'), 10);
    if (isNaN(target)) return;

    if (reduceMotion) { num.textContent = String(target); return; }

    // The markup ships the real figure, so a visitor without JS (or with a
    // throttled rAF) still sees it. Only zero it once we're actually animating.
    var start = performance.now(), duration = 1400;
    num.textContent = '0';

    var tick = function (now) {
      var p = Math.min((now - start) / duration, 1);
      num.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    // Guarantee the final figure lands even if rAF never finishes the run.
    window.setTimeout(function () {
      if (num.textContent !== String(target)) num.textContent = String(target);
    }, duration + 900);
  };

  /* ---------- Scroll reveal ---------- */
  var revealTargets = document.querySelectorAll(
    '.wcard, .section__head, .cta__form, .stat'
  );

  Array.prototype.forEach.call(revealTargets, function (el) {
    el.classList.add('reveal');
  });

  var showAll = function () {
    Array.prototype.forEach.call(revealTargets, function (el) {
      if (!el.classList.contains('is-visible')) el.classList.add('is-visible');
      if (el.classList.contains('stat')) runDial(el);
    });
  };

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        if (entry.target.classList.contains('stat')) runDial(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

    Array.prototype.forEach.call(revealTargets, function (el) { io.observe(el); });

    // Safety net: .reveal starts at opacity 0 and the dials start empty, so if
    // the observer never fires (throttled tab, odd embedding) the content would
    // stay invisible. Show anything still hidden after a short grace period.
    window.setTimeout(showAll, 2500);
  } else {
    showAll();   // no IntersectionObserver: show everything immediately
  }

  /* ---------- Contact form (Formspree) ----------
     Validates, then posts to Formspree via fetch so the visitor stays on
     the page. Without JS the form still submits natively to the same
     action and Formspree shows its own confirmation page.            */
  var form = document.getElementById('contactForm');
  var note = document.getElementById('formNote');

  if (form && note) {
    var submitBtn = form.querySelector('[type="submit"]');
    var idleLabel = submitBtn ? submitBtn.textContent : '';

    var say = function (kind, msg) {
      note.className = 'form-note ' + kind;
      note.textContent = msg;
    };

    var busy = function (on) {
      if (!submitBtn) return;
      submitBtn.disabled = on;
      submitBtn.textContent = on ? 'Sending…' : idleLabel;
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var name = form.elements.name;
      var email = form.elements.email;
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
      var problem = '';

      [name, email].forEach(function (f) { f.removeAttribute('aria-invalid'); });

      if (!name.value.trim()) {
        problem = 'Please enter your name.';
        name.setAttribute('aria-invalid', 'true');
        name.focus();
      } else if (!emailOk) {
        problem = 'Please enter a valid email address.';
        email.setAttribute('aria-invalid', 'true');
        email.focus();
      }

      if (problem) { say('is-error', problem); return; }

      // Guard against shipping with the placeholder still in place.
      var endpoint = form.getAttribute('action') || '';
      if (endpoint.indexOf('YOUR_FORM_ID') !== -1) {
        say('is-error', 'This form is not connected yet — add your Formspree form ID.');
        return;
      }

      busy(true);
      say('', 'Sending…');

      fetch(endpoint, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (r) {
          if (r.ok) {
            form.reset();
            say('is-ok', 'Thanks — we’ve got your message and will be in touch shortly.');
            return;
          }
          // Formspree returns { errors: [{ message }] } for rejected submissions
          var detail = r.data && r.data.errors && r.data.errors.length
            ? r.data.errors.map(function (x) { return x.message; }).join(' ')
            : 'Something went wrong sending that. Please try again.';
          say('is-error', detail);
        })
        .catch(function () {
          say('is-error', 'Could not reach the server. Check your connection and try again.');
        })
        .then(function () { busy(false); });
    });
  }
})();

/* ---------- Hero network animation ----------
   Supplied snippet, left as authored. Self-guarding via
   data-apx-ready, honours prefers-reduced-motion, and pauses
   when off-screen or the tab is hidden.                      */
(function(){
  var roots = document.querySelectorAll('.apx-net:not([data-apx-ready])');
  roots.forEach(function(root){
    root.setAttribute('data-apx-ready','');
    var HX = 50, HY = 30;
    var nodesEl = root.querySelector('.apx-nodes'), linesEl = root.querySelector('.apx-lines');
    var NS = 'http://www.w3.org/2000/svg';
    var rings = [
      { r: 19, s: 9.6, a: [-14, 28, 68, 112, 152, 194] },
      { r: 31, s: 6.8, a: [-16, 10, 36, 62, 90, 118, 144, 170, 196] },
      { r: 41, s: 4.8, a: [4, 24, 44, 66, 84, 96, 114, 136, 156, 176] }
    ];
    var skins = ['#F1C6A1','#8D5A3B','#E9B48C','#C98E6A','#F3CFAE','#6B4330','#B87B55'];
    var bgs = ['#DDEFEC','#DDE7F6','#FDEBD8','#E9EEF6','#E3F2E6','#F2E9F4','#FFF1CF'];
    var shirts = ['#0E1B33','#4FB5AE','#2A9187','#3B5B8C','#E07A5F','#6C63A8','#1F4E5A','#D9A441'];
    var hairC = ['#2B2320','#4A2E22','#1B1412','#6B3E26','#C9A36A','#1F1A18'];
    var hairs = ['short','long','curly','bun','beard','hijab','short','long','bald','curly'];
    function avatar(i){
      var bg = bgs[i % bgs.length], sk = skins[(i * 3) % skins.length], sh = shirts[(i * 5) % shirts.length];
      var hc = hairC[(i * 2) % hairC.length], h = hairs[i % hairs.length];
      var body = '<path d="M9 66c0-14 10.3-22.5 23-22.5S55 52 55 66z" fill="'+sh+'"/><rect x="28" y="36" width="8" height="9" rx="3" fill="'+sk+'"/>';
      var back = '', front = '', head = '<circle cx="32" cy="28" r="11" fill="'+sk+'"/>';
      if (h === 'short') front = '<path d="M21 27c0-8.5 5-14 11-14s11 5.5 11 14c-2.5-4.5-6.5-6.5-11-6.5S23.5 22.5 21 27z" fill="'+hc+'"/>';
      if (h === 'long') back = '<path d="M19.5 44V28c0-9.5 5.5-15.5 12.5-15.5S44.5 18.5 44.5 28v16c-2.5 1.5-5 1.5-7 0V29c-1.5-3-3.5-4.5-5.5-4.5s-4 1.5-5.5 4.5v15c-2 1.5-4.5 1.5-7 0z" fill="'+hc+'"/>';
      if (h === 'curly') front = '<g fill="'+hc+'"><circle cx="23" cy="22" r="4.5"/><circle cx="28" cy="16.5" r="5"/><circle cx="35" cy="15.5" r="5"/><circle cx="41" cy="20" r="4.5"/><circle cx="43" cy="26" r="3.5"/><circle cx="21" cy="28" r="3.5"/></g>';
      if (h === 'bun') front = '<circle cx="32" cy="12.5" r="5" fill="'+hc+'"/><path d="M21 28c0-9 5-14.5 11-14.5S43 19 43 28c-2-5-6-7.5-11-7.5S23 23 21 28z" fill="'+hc+'"/>';
      if (h === 'beard') front = '<path d="M21 27c0-8.5 5-14 11-14s11 5.5 11 14c-2.5-4.5-6.5-6.5-11-6.5S23.5 22.5 21 27z" fill="'+hc+'"/><path d="M22.5 30c.8 7.5 5 11 9.5 11s8.7-3.5 9.5-11c-3 2.2-6.2 3.2-9.5 3.2s-6.5-1-9.5-3.2z" fill="'+hc+'"/>';
      if (h === 'hijab') { back = '<path d="M18 46V29c0-9.5 6.3-16.5 14-16.5S46 19.5 46 29v17c-4 2.5-9 3.5-14 3.5S22 48.5 18 46z" fill="'+shirts[(i+2)%shirts.length]+'"/>'; head = '<circle cx="32" cy="29" r="9.5" fill="'+sk+'"/>'; }
      return '<svg class="apx-av" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="'+bg+'"/>'+body+back+head+front+'</svg>';
    }
    var badge = '<span class="apx-badge"><svg class="apx-b-dot" viewBox="0 0 24 24"><circle cx="12" cy="9" r="3.4" fill="#fff"/><path d="M5.5 19c.8-3.4 3.4-5.2 6.5-5.2s5.7 1.8 6.5 5.2" fill="#fff"/></svg><svg class="apx-b-ok" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
    var all = [], byRing = [[], [], []], idx = 0;
    rings.forEach(function(ring, ri){
      ring.a.forEach(function(deg){
        var rad = deg * Math.PI / 180, x = HX + ring.r * Math.cos(rad), y = HY + ring.r * Math.sin(rad);
        var el = document.createElement('div');
        el.className = 'apx-node';
        el.style.setProperty('--s', ring.s + 'cqi');
        el.style.setProperty('--tx', (x - HX).toFixed(2) + 'cqi');
        el.style.setProperty('--ty', (y - HY).toFixed(2) + 'cqi');
        el.innerHTML = '<div class="apx-face">' + avatar(idx++) + (ri < 2 ? badge : '') + '</div>';
        nodesEl.appendChild(el);
        var n = { el: el, x: x, y: y, deg: deg, ring: ri, line: null };
        if (ri > 0) {
          var parent = byRing[ri - 1].reduce(function(b, p){ return Math.abs(p.deg - deg) < Math.abs(b.deg - deg) ? p : b; });
          var ln = document.createElementNS(NS, 'line');
          ln.setAttribute('x1', parent.x); ln.setAttribute('y1', parent.y); ln.setAttribute('x2', x); ln.setAttribute('y2', y);
          linesEl.appendChild(ln); n.line = ln;
        }
        byRing[ri].push(n); all.push(n);
      });
    });
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cls = function(c, on){ root.classList.toggle(c, on); };
    var wait = function(ms){ return new Promise(function(r){ setTimeout(r, ms); }); };
    var visible = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function(e){ visible = e[0].isIntersecting; }).observe(root);
    function stagger(list, fn, gap){ list.forEach(function(n, i){ setTimeout(function(){ fn(n); }, i * gap); }); }
    function reset(){
      ['is-pill','is-search','is-scan','is-net','is-eval','is-done'].forEach(function(c){ cls(c, false); });
      all.forEach(function(n){ n.el.className = 'apx-node'; if (n.line) n.line.setAttribute('class', ''); });
    }
    if (reduce) {
      cls('is-pill', true); cls('is-done', true);
      all.forEach(function(n){ n.el.classList.add('out', 'badged'); if (n.ring === 0) n.el.classList.add('checked'); if (n.line) n.line.setAttribute('class', 'on'); });
      return;
    }
    async function loop(){
      while (true) {
        while (!visible || document.hidden) await wait(400);
        reset();
        await wait(700);
        cls('is-pill', true);                           await wait(500);
        cls('is-search', true);                         await wait(1300);
        cls('is-scan', true);                           await wait(900);
        cls('is-net', true);
        stagger(byRing[0], function(n){ n.el.classList.add('out'); }, 110);            await wait(700);
        stagger(byRing[0], function(n){ n.el.classList.add('badged'); }, 70);
        stagger(byRing[1], function(n){ n.el.classList.add('out'); n.line.setAttribute('class','on'); }, 70);   await wait(800);
        stagger(byRing[1], function(n){ n.el.classList.add('badged'); }, 50);
        stagger(byRing[2], function(n){ n.el.classList.add('out'); n.line.setAttribute('class','on'); }, 60);   await wait(1200);
        cls('is-scan', false); cls('is-eval', true);
        stagger(byRing[2].concat(byRing[1]), function(n){ n.el.classList.add('ring'); n.line.setAttribute('class','on ok'); }, 55);  await wait(1400);
        stagger(byRing[0], function(n){ n.el.classList.add('checked', 'ring'); }, 120);   await wait(900);
        cls('is-search', false); cls('is-net', false); cls('is-done', true);             await wait(1000);
        stagger(byRing[2], function(n){ n.el.classList.add('dim'); n.line.setAttribute('class','off'); }, 40);  await wait(500);
        stagger(byRing[1], function(n){ n.el.classList.add('dim'); n.line.setAttribute('class','off'); }, 40);  await wait(1600);
        stagger(byRing[0], function(n){ n.el.classList.add('gone'); }, 90);               await wait(900);
        cls('is-pill', false); cls('is-done', false); cls('is-eval', false);              await wait(900);
      }
    }
    loop();
  });
})();

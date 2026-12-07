// Habillage commun : écran d'ouverture, horloges, mode sombre, étiquette du curseur, galerie tournante, apparitions.
(function () {
  'use strict';
  var d = document, root = d.documentElement, T = (window.I18N && window.I18N.T) || function (t) { return t; };
  var calme = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Écran d'ouverture, une fois par visite ----------
  var loader = d.querySelector('.loader');
  if (loader) {
    var sortir = function () { loader.classList.add('is-out'); try { sessionStorage.setItem('vu', '1'); } catch (e) {} setTimeout(function () { loader.remove(); }, 1000); };
    if (root.classList.contains('no-loader') || calme) loader.remove(); else setTimeout(sortir, 650);
  }

  // ---------- Horloges ----------
  var horloges = d.querySelectorAll('[data-tz]');
  function heure() {
    horloges.forEach(function (e) { try { e.textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: e.getAttribute('data-tz') }); } catch (x) {} });
  }
  if (horloges.length) { heure(); setInterval(heure, 15000); }

  // ---------- Mode sombre ----------
  var sw = d.querySelector('.switch');
  if (sw) {
    var poser = function () { sw.setAttribute('aria-checked', root.classList.contains('is-dark') ? 'true' : 'false'); };
    poser();
    sw.addEventListener('click', function () {
      root.classList.toggle('is-dark'); poser();
      try { localStorage.setItem('theme', root.classList.contains('is-dark') ? 'sombre' : 'clair'); } catch (e) {}
      window.dispatchEvent(new Event('resize'));
    });
  }

  // ---------- Indice de défilement ----------
  var marque = function () { root.classList.toggle('has-scrolled', window.scrollY > 40); };
  marque(); window.addEventListener('scroll', marque, { passive: true });

  // ---------- Étiquette qui suit le curseur ----------
  var tag = d.createElement('div'); tag.className = 'ctag'; tag.setAttribute('aria-hidden', 'true'); d.body.appendChild(tag);
  d.addEventListener('pointermove', function (e) {
    var c = e.target.closest && e.target.closest('[data-tag]');
    if (!c || e.pointerType === 'touch') { tag.classList.remove('is-shown'); return; }
    if (tag._c !== c) {
      tag._c = c; tag.replaceChildren();
      var a = d.createElement('span'), b = d.createElement('b'); b.textContent = c.getAttribute('data-tag'); a.appendChild(b); tag.appendChild(a);
      if (c.getAttribute('data-sub')) { var s = d.createElement('span'); s.textContent = c.getAttribute('data-sub'); tag.appendChild(s); }
    }
    var x = e.clientX + 14, y = e.clientY + 16; if (x + tag.offsetWidth > innerWidth - 8) x = e.clientX - tag.offsetWidth - 14;
    tag.style.transform = 'translate(' + x + 'px,' + y + 'px)'; tag.classList.add('is-shown');
  });
  d.addEventListener('pointerleave', function () { tag.classList.remove('is-shown'); });

  // ---------- Galerie tournante : affiches disposées en anneau, à faire tourner à la souris ou au doigt ----------
  var ring = d.querySelector('.ring'), row = ring && ring.querySelector('.row');
  if (row && row.children.length) (function () {
    var items = [].slice.call(row.children), n = items.length, pas = 360 / n, angle = 0, vit = calme ? 0 : -0.05, R = 0, visible = true;
    var cap = d.querySelector('.ring-cap'), devant = -1, glisse = null, bouge = 0;
    function mesurer() {
      var h = ring.clientHeight * 0.74, w = Math.min(h * 2 / 3, ring.clientWidth * 0.34); h = w * 1.5;
      R = Math.max(w * 1.08 * n / (2 * Math.PI), w * 1.4);
      items.forEach(function (a, i) { a.style.width = w + 'px'; a.style.height = h + 'px'; a.style.left = -w / 2 + 'px'; a.style.top = -h / 2 + 'px'; a.style.transform = 'rotateY(' + i * pas + 'deg) translateZ(' + R + 'px)'; });
      ring.style.perspective = Math.max(900, R * 2.4) + 'px';
    }
    function peindre() {
      row.style.transform = 'translateZ(' + -R + 'px) rotateY(' + angle + 'deg)';
      var i = ((Math.round(-angle / pas) % n) + n) % n;
      if (i !== devant && cap) {
        devant = i; cap.replaceChildren(d.createTextNode(items[i].getAttribute('data-tag') || ''));
        var s = d.createElement('span'); s.textContent = items[i].getAttribute('data-sub') || ''; cap.appendChild(s);
      }
    }
    function tour() {
      if (visible && !glisse) { angle += vit; if (Math.abs(vit) > 0.05) vit *= 0.95; else if (!calme) vit = vit < 0 ? -0.05 : 0.05; peindre(); }
      requestAnimationFrame(tour);
    }
    ring.addEventListener('pointerdown', function (e) { glisse = { x: e.clientX, a: angle, t: e.timeStamp, dx: 0 }; bouge = 0; ring.classList.add('is-grab'); });
    window.addEventListener('pointermove', function (e) {
      if (!glisse) return; var dx = e.clientX - glisse.x; bouge = Math.max(bouge, Math.abs(dx));
      vit = (dx - glisse.dx) * 0.22; glisse.dx = dx; angle = glisse.a + dx * 0.22; peindre();
    });
    window.addEventListener('pointerup', function () { if (!glisse) return; glisse = null; ring.classList.remove('is-grab'); if (calme) vit = 0; });
    ring.addEventListener('click', function (e) { if (bouge > 6) e.preventDefault(); }, true);
    ring.addEventListener('dragstart', function (e) { e.preventDefault(); });
    ring.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { angle += pas; peindre(); } else if (e.key === 'ArrowRight') { angle -= pas; peindre(); } });
    if (window.IntersectionObserver) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(ring);
    window.addEventListener('resize', function () { mesurer(); peindre(); });
    mesurer(); peindre(); requestAnimationFrame(tour);
  })();

  // ---------- Apparition des blocs au défilement ----------
  if (!calme && window.IntersectionObserver) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px' });
    d.querySelectorAll('.sh, .sc > *, .hero .in > *, .stage-grid > *').forEach(function (e, i) {
      if (e.classList.contains('stage-grid')) return;
      e.classList.add('rv'); e.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(e);
    });
  }
})();

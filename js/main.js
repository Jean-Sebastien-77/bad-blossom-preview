/* Bad Blossom Productions. Aucun paquet externe : tout est écrit ici. */
(() => {
  'use strict';

  const d = document;
  const body = d.body;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const map = (v, a, b) => clamp((v - a) / (b - a));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  const mouse = { x: 0.5, y: 0.5, sx: 0.5, sy: 0.5, px: -100, py: -100, cx: -100, cy: -100, seen: false };
  let introStart = 0;

  /* ───────── Ident d'ouverture ───────── */
  function boot() {
    const loader = $('.loader');
    const video = $('.loader__video');
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      body.classList.remove('is-loading');
      body.classList.add('is-ready');
      introStart = performance.now();
      setTimeout(() => body.classList.add('is-done'), 1100);
    };
    let seen = false;
    try { seen = sessionStorage.getItem('bb-ident') === '1'; sessionStorage.setItem('bb-ident', '1'); } catch (e) { /* stockage indisponible */ }

    // Script arrivé tard = connexion lente : on ne fait pas attendre la vidéo en plus
    const late = performance.now() > 2000;
    if (reduce || seen || !video || late) {
      loader.classList.add('is-still');
      setTimeout(finish, seen ? 450 : late ? 600 : 900);
      return;
    }
    const still = () => { loader.classList.remove('is-video'); loader.classList.add('is-still'); setTimeout(finish, 700); };
    let playing = false;
    loader.classList.add('is-video');
    video.src = video.dataset.src;
    const END = 2.9; // le logo est complet à 2,8 s dans le fichier fourni
    video.defaultPlaybackRate = 1.5;
    video.playbackRate = 1.5;
    video.addEventListener('playing', () => { playing = true; });
    video.addEventListener('timeupdate', () => { if (video.currentTime >= END) finish(); });
    video.addEventListener('ended', finish);
    video.addEventListener('error', still);
    const p = video.play();
    if (p && p.catch) p.catch(still);
    // La vidéo ne démarre pas assez vite : logo fixe, puis le site
    setTimeout(() => { if (!playing) still(); }, 1800);
    setTimeout(finish, 4500);
  }

  /* ───────── Rose en WebGL ───────── */
  const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D uTex;
uniform vec2 uScale, uOffset, uCenter, uMouse;
uniform float uImgAspect, uTime, uBurst, uIntro, uHover;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y);
}
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+vec2(11.3,7.1); a*=.5; } return s; }
vec3 tex(vec2 uv){
  vec2 e = smoothstep(vec2(0.), vec2(.02), uv) * smoothstep(vec2(0.), vec2(.02), 1.-uv);
  return texture2D(uTex, clamp(uv, 0., 1.)).rgb * e.x * e.y;
}
void main(){
  vec2 uv = (v - .5) * uScale + uOffset;
  vec2 asp = vec2(uImgAspect, 1.);
  vec2 dv = (uv - uCenter) * asp;
  float n  = fbm(uv * 3.2 + uTime * .025);
  float n2 = fbm(uv * 8.5 - uTime * .018 + 4.);
  float b = uBurst;
  float it = 1. - uIntro;

  // éclatement : chaque zone est poussée vers l'extérieur à sa propre vitesse
  float k = 1. + b * (1.1 + 4.2 * n) + it * (.28 + .5 * n);
  float ang = b * (n - .5) * 1.7 + it * (n2 - .5) * .5;
  mat2 R = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 uv2 = uCenter + (R * dv / k) / asp;

  // respiration lente
  uv2 += (vec2(fbm(uv * 4. + uTime * .07), fbm(uv * 4. - uTime * .06 + 9.)) - .5) * .007;

  // le curseur écarte les pétales
  vec2 m = (uMouse - .5) * uScale + uOffset;
  vec2 dm = (uv - m) * asp;
  uv2 -= dm / asp * .09 * exp(-dot(dm, dm) * 16.) * uHover;

  float ca = .0016 + b * .028 * n2 + it * .012;
  vec2 dir = normalize(dv + 1e-5) / asp;
  vec3 col = vec3(tex(uv2 + dir * ca).r, tex(uv2).g, tex(uv2 - dir * ca).b);

  col *= 1. - smoothstep(.5, .98, b);
  col *= smoothstep(0., .55, uIntro);
  gl_FragColor = vec4(col, 1.);
}`;

  const HERO_IMAGES = {
    landscape: { src: ['assets/img/rose-burst-fuchsia.webp', 'assets/img/rose-burst-fuchsia.jpg'], center: [0.67, 0.47] },
    portrait: { src: ['assets/img/rose-burst-portrait.webp', 'assets/img/rose-burst-portrait.jpg', 'assets/img/rose-burst-fuchsia.jpg'], center: [0.61, 0.705] },
  };

  function initGL() {
    const canvas = $('.hero__gl');
    if (!canvas || reduce) return null;
    // Sans accélération graphique, le navigateur calculerait la rose par logiciel et la page se figerait :
    // dans ce cas le contexte est refusé et l'image fixe reste en place.
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;

    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = {};
    ['uTex', 'uScale', 'uOffset', 'uCenter', 'uMouse', 'uImgAspect', 'uTime', 'uBurst', 'uIntro', 'uHover']
      .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const st = { ready: false, mode: null, iw: 1, ih: 1, center: [0.5, 0.5], scale: [1, 1], offset: [0.5, 0.5], screenCenter: [0.5, 0.5] };

    function fit() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const rs = w / h, ri = st.iw / st.ih;
      const sx = rs > ri ? 1 : rs / ri;
      const sy = rs > ri ? ri / rs : 1;
      // cadrage « cover » qui garde la rose dans le champ
      const focusX = st.mode === 'portrait' ? 0.5 : lerp(0.5, st.center[0], 0.9);
      const ox = clamp(focusX, sx / 2, 1 - sx / 2);
      const oy = clamp(0.5, sy / 2, 1 - sy / 2);
      st.scale = [sx, sy]; st.offset = [ox, oy];
      st.screenCenter = [(st.center[0] - ox) / sx + 0.5, (st.center[1] - oy) / sy + 0.5];
    }

    function load() {
      const mode = window.innerWidth / window.innerHeight < 1 ? 'portrait' : 'landscape';
      if (mode === st.mode) { fit(); return; }
      st.mode = mode;
      const def = HERO_IMAGES[mode];
      const queue = def.src.slice();
      const next = () => {
        const src = queue.shift();
        if (!src) return;
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          if (st.mode !== mode || st.off) return;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
          st.iw = img.naturalWidth; st.ih = img.naturalHeight;
          st.center = src.indexOf('fuchsia') > -1 ? HERO_IMAGES.landscape.center : def.center;
          st.ready = true;
          fit();
          body.classList.add('gl-on');
        };
        img.onerror = next;
        img.src = src;
      };
      next();
    }
    load();
    window.addEventListener('resize', load);

    function render(time, burst, intro, hover) {
      if (!st.ready) return;
      gl.uniform1i(U.uTex, 0);
      gl.uniform2f(U.uScale, st.scale[0], st.scale[1]);
      gl.uniform2f(U.uOffset, st.offset[0], st.offset[1]);
      gl.uniform2f(U.uCenter, st.center[0], st.center[1]);
      gl.uniform2f(U.uMouse, mouse.sx, mouse.sy);
      gl.uniform1f(U.uImgAspect, st.iw / st.ih);
      gl.uniform1f(U.uTime, time);
      gl.uniform1f(U.uBurst, burst);
      gl.uniform1f(U.uIntro, intro);
      gl.uniform1f(U.uHover, hover);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // Rend la main à l'image fixe (appareil trop lent pour tenir l'animation)
    function off() {
      st.ready = false; st.off = true;
      body.classList.remove('gl-on');
      window.removeEventListener('resize', load);
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
    return { render, off, state: st };
  }

  /* ───────── Texte : mots allumés au défilement ───────── */
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.textContent = '';
    return words.map((w, i) => {
      const s = d.createElement('span');
      s.className = 'w' + (/^(bad|better)/i.test(w.replace(/[^a-z]/gi, '')) ? ' is-bad' : '');
      s.setAttribute('aria-hidden', 'true');
      s.textContent = w;
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(d.createTextNode(' '));
      return s;
    });
  }

  /* ───────── Moteur de défilement ───────── */
  function initScroll(gl) {
    const hero = $('.hero');
    const heroTitle = $('.hero__title');
    const heroFoot = $('.hero__foot');
    const heroLines = $$('.hero__title .line');
    const petals = $$('.petal').map((el, i) => ({
      el, i,
      depth: parseFloat(el.dataset.depth || '1'),
      rot: parseFloat(el.dataset.rot || '0'),
      vx: 0, vy: 0,
    }));
    const quote = $('.quote');
    const quoteWords = quote ? splitWords($('[data-scrub]', quote)) : [];
    const punch = $('.punch');
    const punchStage = $('.punch__stage');
    const hline = $('.hline__text');
    const parallax = $$('[data-parallax]');
    const nav = $('[data-nav]');

    const s = { hero: 0, quote: 0, punch: 0, hline: 0 };
    let vw = window.innerWidth, vh = window.innerHeight, lastY = window.scrollY, lit = -1;

    const pinP = (el) => {
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      const t = r.height - vh;
      return t > 0 ? clamp(-r.top / t) : 0;
    };

    function measure() {
      vw = window.innerWidth; vh = window.innerHeight;
      const sc = gl ? gl.state.screenCenter : [0.66, 0.5];
      petals.forEach((p) => {
        p.el.style.transform = 'none';
        const r = p.el.getBoundingClientRect();
        const stage = p.el.parentElement.getBoundingClientRect();
        const cx = (r.left + r.width / 2 - stage.left) / stage.width - sc[0];
        const cy = (r.top + r.height / 2 - stage.top) / stage.height - sc[1];
        const len = Math.hypot(cx, cy) || 1;
        p.vx = cx / len; p.vy = cy / len;
      });
    }
    measure();
    window.addEventListener('resize', measure);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
    window.addEventListener('load', measure);

    const themed = [[$('.team'), 'paper'], [$('.foot'), 'fuchsia']];
    function navState() {
      const y = window.scrollY;
      let on = '';
      themed.forEach(([el, name]) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top < 48 && r.bottom > 48) on = name;
      });
      if (nav.dataset.on !== on) nav.dataset.on = on;
      nav.classList.toggle('is-solid', hero.getBoundingClientRect().bottom < 70);
      if (!body.classList.contains('menu-open')) {
        if (y > lastY + 6 && y > 320) nav.classList.add('is-hidden');
        else if (y < lastY - 6 || y < 320) nav.classList.remove('is-hidden');
      }
      lastY = y;
    }
    window.addEventListener('scroll', navState, { passive: true });
    navState();

    // Garde-fou du fond animé : sur les six premières séries de 30 images, si 20 arrivent
    // à plus de 50 ms d'écart, l'appareil ne suit pas et l'image fixe prend le relais.
    let glPrev = 0, glCount = 0, glSlow = 0, glSeries = 0;

    function frame(now) {
      const t = now / 1000;
      const k = reduce ? 1 : 0.11;
      mouse.sx = lerp(mouse.sx, mouse.x, 0.06);
      mouse.sy = lerp(mouse.sy, mouse.y, 0.06);

      s.hero = lerp(s.hero, pinP(hero), k);
      s.quote = lerp(s.quote, pinP(quote), k);
      s.punch = lerp(s.punch, pinP(punch), k);

      // Hero
      const heroRect = hero.getBoundingClientRect();
      if (heroRect.bottom > -40) {
        const burst = easeInOut(map(s.hero, 0.04, 0.92));
        const intro = introStart ? easeOut(map((now - introStart) / 2600, 0, 1)) : 0;
        if (gl && gl.state.ready) {
          gl.render(t, burst, intro, mouse.seen ? 1 - burst : 0);
          if (glSeries < 6 && body.classList.contains('is-done')) {
            if (glPrev && now - glPrev > 50) glSlow++;
            glPrev = now;
            if (++glCount === 30) {
              if (glSlow >= 20) gl.off();
              glCount = 0; glSlow = 0; glSeries++;
            }
          }
        }
        if (!reduce) {
          const out = map(s.hero, 0.08, 0.6);
          heroLines.forEach((l, i) => {
            l.style.transform = `translate3d(${(i - 1) * out * 9}vw,${-out * (30 - i * 11)}vh,0)`;
          });
          heroTitle.style.opacity = String(1 - map(s.hero, 0.3, 0.68));
          heroFoot.style.opacity = body.classList.contains('is-ready') ? String(1 - map(s.hero, 0.02, 0.2)) : '';
          const mx = mouse.sx - 0.5, my = mouse.sy - 0.5;
          petals.forEach((p) => {
            const fly = burst * p.depth;
            const x = p.vx * fly * 70 - mx * 5 * p.depth;
            const y = p.vy * fly * 70 - my * 5 * p.depth + Math.sin(t * 0.5 + p.i * 1.7) * 0.6 * p.depth;
            const r = p.rot + fly * 160 * (p.i % 2 ? 1 : -1) + Math.sin(t * 0.35 + p.i) * 5;
            p.el.style.transform = `translate3d(${x}vmax,${y}vmax,0) rotate(${r}deg) scale(${1 + fly * 1.4})`;
          });
        }
      }

      // Citation
      if (quoteWords.length) {
        const n = Math.round(map(s.quote, 0.06, 0.8) * quoteWords.length);
        const count = reduce ? quoteWords.length : n;
        if (count !== lit) {
          lit = count;
          quoteWords.forEach((w, i) => w.classList.toggle('is-lit', i < count));
        }
      }

      // Coup de poing
      if (punchStage) {
        const p = reduce ? 1 : s.punch;
        punchStage.style.setProperty('--a', easeOut(map(p, 0.03, 0.2)).toFixed(4));
        punchStage.style.setProperty('--b', easeOut(map(p, 0.12, 0.3)).toFixed(4));
        punchStage.style.setProperty('--c', easeExpo(map(p, 0.32, 0.46)).toFixed(4));
        punchStage.style.setProperty('--d', easeOut(map(p, 0.42, 0.86)).toFixed(4));
      }

      // Grande phrase : les lignes glissent en sens opposés pendant la traversée de l'écran
      if (hline && !reduce) {
        const r = hline.getBoundingClientRect();
        if (r.bottom > -vh && r.top < vh * 2) {
          s.hline = lerp(s.hline, clamp((vh - r.top) / (vh + r.height)) * 2 - 1, k);
          hline.style.setProperty('--hx', s.hline.toFixed(4));
        }
      }

      // Parallaxe des visuels
      if (!reduce) {
        parallax.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -100 || r.top > vh + 100) return;
          const p = (vh - r.top) / (vh + r.height);
          el.style.setProperty('--py', ((p - 0.5) * 2).toFixed(4));
        });
      }

      // Curseur
      if (fine) {
        mouse.cx = lerp(mouse.cx, mouse.px, 0.22);
        mouse.cy = lerp(mouse.cy, mouse.py, 0.22);
        cursor.style.transform = `translate3d(${mouse.cx}px,${mouse.cy}px,0)`;
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ───────── Apparitions ───────── */
  function initReveal() {
    const items = $$('[data-reveal], .hline__text, .team__name, .prod__title, .dev__title, .contact__title');
    if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
    items.forEach((el) => io.observe(el));

    // lien actif dans la navigation
    const links = $$('.nav__links a');
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('[data-section]').forEach((sec) => spy.observe(sec));
  }

  /* ───────── Curseur ───────── */
  let cursor = null;
  function initCursor() {
    cursor = $('.cursor');
    const label = $('.cursor__label');
    window.addEventListener('pointermove', (e) => {
      mouse.x = e.clientX / window.innerWidth;
      mouse.y = e.clientY / window.innerHeight;
      mouse.px = e.clientX; mouse.py = e.clientY;
      if (!mouse.seen) { mouse.seen = true; mouse.cx = e.clientX; mouse.cy = e.clientY; cursor.classList.add('is-on'); }
    }, { passive: true });
    if (!fine) return;
    body.classList.add('has-cursor');
    d.addEventListener('mouseleave', () => cursor.classList.remove('is-on'));
    d.addEventListener('mouseenter', () => cursor.classList.add('is-on'));
    d.addEventListener('mouseover', (e) => {
      const text = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button');
      cursor.classList.toggle('is-text', !!text);
      cursor.classList.toggle('is-link', !text && !!link);
      if (text) label.textContent = text.dataset.cursor;
    });
  }

  /* ───────── Menu mobile ───────── */
  function initMenu() {
    const toggle = $('.nav__toggle');
    const menu = $('#menu');
    const set = (open) => {
      body.classList.toggle('menu-open', open);
      body.classList.toggle('is-locked', open);
      toggle.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-hidden', String(!open));
    };
    toggle.addEventListener('click', () => set(!body.classList.contains('menu-open')));
    $$('a', menu).forEach((a) => a.addEventListener('click', () => set(false)));
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('menu-open')) set(false); });
    window.addEventListener('resize', () => { if (window.innerWidth > 1000 && body.classList.contains('menu-open')) set(false); });
  }

  /* ───────── Crédits ───────── */
  function initCredits() {
    const dlg = $('#credits');
    if (!dlg || !dlg.showModal) return;
    const open = () => {
      dlg.showModal();
      body.classList.add('is-locked');
      $('.credits__scroll', dlg).scrollTop = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => dlg.classList.add('is-open')));
    };
    const close = () => {
      dlg.classList.remove('is-open');
      body.classList.remove('is-locked');
      setTimeout(() => { if (dlg.open) dlg.close(); }, reduce ? 0 : 900);
    };
    $$('[data-open-credits]').forEach((b) => b.addEventListener('click', open));
    $$('[data-close-credits]').forEach((b) => b.addEventListener('click', close));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  }

  /* ───────── Heures locales des quatre villes ───────── */
  function initClocks() {
    const items = $$('.cities li[data-tz]');
    const tick = () => {
      const now = new Date();
      items.forEach((li) => {
        try {
          $('time', li).textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: li.dataset.tz }).format(now);
        } catch (e) { /* fuseau non reconnu : on n'affiche rien */ }
      });
    };
    tick();
    setInterval(tick, 20000);
    const y = $('[data-year]');
    if (y) y.textContent = String(new Date().getFullYear());
  }

  initCursor();
  const gl = initGL();
  initScroll(gl);
  initReveal();
  initMenu();
  initCredits();
  initClocks();
  boot();
})();

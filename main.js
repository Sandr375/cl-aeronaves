import { initWorld } from './world.js';

const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
gsap.registerPlugin(ScrollTrigger);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* =====================================================================
   AERONAVES (dados das publicações do @cl_aeronaves)
   ===================================================================== */
const WA = '5514981630003';
const PLANES = [
  {
    id: 'cj1_2002', name: 'Citation CJ1', maker: 'Cessna', year: 2002, kind: 'Jato executivo', photos: 7, turn: [3, 2, 1],
    tag: 'Tamarack Active Winglets',
    specs: [['Ano', '2002'], ['Modelo', 'CJ1'], ['Horas totais', '2.060 h'], ['Horas disponíveis dos motores', '1.440 h'], ['Motores', 'Originais de fábrica'], ['Capacidade', '1 piloto + 7 passageiros'], ['Banheiro', 'Homologado para passageiro']],
    equip: ['Collins Pro Line 21', 'Universal FMS UNS-1K', 'Dual Transponders ADS-B', 'Tamarack Active Winglets'],
  },
  {
    id: 'cj1_1999', name: 'Citation CJ1', maker: 'Cessna', year: 1999, kind: 'Jato executivo', photos: 9, turn: [1, 3, 4],
    tag: 'Programa de motor TAP Blue',
    specs: [['Ano', '1999'], ['Modelo', '525'], ['Horas totais', '5.351,1 h'], ['Pousos totais', '4.573'], ['Motores', 'Williams International FJ44-1A'], ['Tempo desde revisão geral (TSO)', '1.822,4 h'], ['Programa de manutenção de motor', 'TAP Blue']],
    equip: ['Motores FJ44-1A', 'TAP Blue'],
  },
  {
    id: 'c90', name: 'King Air C90B', maker: 'Beechcraft', year: 1998, kind: 'Turbo-hélice', photos: 4, turn: [1, 2],
    tag: 'Garmin G500',
    specs: [['Ano', '1998'], ['Horas totais célula', '4.915,7 h'], ['Horas totais motores e hélices', '4.915,7 h'], ['Horas disponíveis dos motores', '2.186,1 h'], ['Horas disponíveis para HSI', '386,1 h'], ['Próxima revisão do trem de pouso', '24/05/2029']],
    equip: ['Garmin G500', 'Garmin GNS 400', 'EX500'],
  },
  {
    id: 'seneca', name: 'Seneca III', maker: 'Embraer', year: 1983, kind: 'Bimotor a pistão', photos: 4, turn: [1, 2, 3],
    tag: 'Pintura e interior novos',
    specs: [['Ano', '1983'], ['Modelo', 'EMB-810D'], ['Horas totais de célula', '3.300 h'], ['Horas disponíveis dos motores', '1.650 h'], ['Horas disponíveis das hélices', '1.800 h'], ['Pintura', 'Nova'], ['Interior', 'Novo']],
    equip: ['Dual Garmin G5', 'Garmin GNS 530W', 'Garmin GMA 340'],
  },
  {
    id: 'a36', name: 'Bonanza A36', maker: 'Beechcraft', year: 1971, kind: 'Monomotor a pistão', photos: 9, turn: [1, 2, 3],
    tag: 'Ar-condicionado',
    specs: [['Ano', '1971'], ['Horas totais', '8.300 h'], ['Horas disponíveis de motor', '900 h'], ['Horas disponíveis de hélice', '1.400 h'], ['Magnetos', 'Inspeção de 500 h com 230 h disponíveis'], ['Vencimento do CVA', '07/2027']],
    equip: ['Ar-condicionado', 'Parafusos de asa substituídos (2033)', 'Porcas de asa substituídas (2028)'],
  },
  {
    id: 'c210', name: 'Cessna 210M', maker: 'Cessna', year: 1978, kind: 'Monomotor a pistão', photos: 8, turn: [1, 2, 3],
    tag: 'Painel full IFR',
    specs: [['Ano', '1978'], ['Horas totais de célula', '5.200 h'], ['Horas disponíveis', '1.850 h'], ['Horas disponíveis de hélice', '1.600 h McCauley'], ['Motor', 'Continental IO-550-L · 300 hp']],
    equip: ['STC Smooth Ride', 'Tip tanque (+1 h de autonomia)', 'Speed Brakes', 'Painel full IFR', 'Dual Garmin G5'],
  },
  {
    id: 'u206', name: 'Cessna U206G Stationair', maker: 'Cessna', year: 1984, kind: 'Monomotor utilitário', photos: 9, turn: [1, 2, 6],
    tag: 'Motor rebuilt de fábrica',
    specs: [['Ano', '1984'], ['Horas totais célula', '5.100 h'], ['Motor', 'Continental IO-520-F17B'], ['Horas do motor', '500 h rebuilt de fábrica'], ['Horas disponíveis do motor', '1.200 h'], ['Hélice McCauley', '200 h após revisão geral'], ['Horas disponíveis da hélice', '1.800 h']],
    equip: ['Garmin GNS 530', 'King KX165 NAV/COMM'],
  },
  {
    id: 'c182', name: 'Cessna 182R', maker: 'Cessna', year: 1985, kind: 'Monomotor a pistão', photos: 9, turn: [1, 2, 3],
    tag: 'Sem histórico de acidentes',
    specs: [['Ano', '1985'], ['Modelo', 'C182R'], ['Horas totais', '3.505 h'], ['Horas disponíveis', '630 h'], ['Configuração', '1 + 3'], ['Interior e pintura', 'Nota 10'], ['Manutenção', 'Em dia']],
    equip: ['Painel original', 'Disponível no Brasil'],
  },
];
const src = (p, n) => `${p.id}-${String(n).padStart(2, '0')}.jpg`;
const fullName = p => `${p.name} ${p.year}`;

function renderFleet() {
  const index = $('.fleet__index');
  const list = $('.fleet__list');
  const total = String(PLANES.length).padStart(2, '0');
  PLANES.forEach((p, i) => {
    const n = String(i + 1).padStart(2, '0');
    index.insertAdjacentHTML('beforeend',
      `<li><a href="#p-${p.id}" data-img="${src(p, p.turn[0])}"><span class="n">${n}</span><span class="t">${p.name}</span><span class="y">${p.year}</span></a></li>`);
    const msg = encodeURIComponent(`Olá! Tenho interesse na aeronave ${fullName(p)} que vi no site da C&L Aeronaves.`);
    const all = Array.from({ length: p.photos }, (_, k) => k + 1);
    list.insertAdjacentHTML('beforeend', `
      <article class="plane" id="p-${p.id}">
        <div class="plane__head">
          <p class="plane__count">${n} / ${total}</p>
          <h3 class="plane__name split">${p.name}</h3>
          <p class="plane__meta reveal">${p.maker} · ${p.year} · ${p.kind}</p>
        </div>
        <div class="plane__stage">
          <div class="plane__sticky">
            <div class="plane__ambient" style="background-image:url('${src(p, p.turn[0])}')"></div>
            <div class="plane__frame">
              ${p.turn.map((k, j) => `<img src="${src(p, k)}" alt="${fullName(p)} — foto ${j + 1}" ${j ? 'loading="lazy"' : ''}>`).join('')}
            </div>
            <p class="plane__tag">${p.tag}</p>
          </div>
        </div>
        <div class="plane__body">
          <p class="plane__subtitle reveal">Especificações</p>
          <ul class="specs">${p.specs.map(([a, b]) => `<li class="reveal"><span>${a}</span><span>${b}</span></li>`).join('')}</ul>
          <p class="plane__subtitle reveal">Destaques</p>
          <div class="chips reveal">${p.equip.map(e => `<span>${e}</span>`).join('')}</div>
          <p class="plane__subtitle reveal">Galeria · ${p.photos} fotos</p>
          <div class="gallery">${all.map(k => `<button type="button" data-plane="${p.id}" data-i="${k - 1}" aria-label="Ampliar foto ${k}"><img src="${src(p, k)}" alt="${fullName(p)} — galeria ${k}" loading="lazy"></button>`).join('')}</div>
          <div class="plane__cta reveal">
            <a class="btn btn--dark" href="https://wa.me/${WA}?text=${msg}" target="_blank" rel="noopener">Tenho interesse no ${p.name}</a>
            <small>Valor sob consulta</small>
          </div>
        </div>
      </article>`);
  });
}

/* =====================================================================
   TEXTO: divisão em palavras
   ===================================================================== */
function splitWords(el, cls = 'w') {
  const walk = node => {
    [...node.childNodes].forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          const o = document.createElement('span');
          o.className = cls;
          if (cls === 'w') { const i = document.createElement('span'); i.textContent = part; o.appendChild(i); }
          else o.textContent = part;
          frag.appendChild(o);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== 'BR') walk(ch);
    });
  };
  walk(el);
}

/* =====================================================================
   ROLAGEM SUAVE
   ===================================================================== */
let lenis = null;
function setupScroll() {
  if (window.Lenis && !reduced) {
    lenis = new window.Lenis({ lerp: 0.085, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
    window.lenis = lenis;
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    document.body.classList.remove('menu-open');
    if (lenis) lenis.scrollTo(target, { duration: 1.8 });
    else target.scrollIntoView({ behavior: 'smooth' });
  });
}

function heroIn() {
  gsap.from('.hero .split .w > span', { yPercent: 110, duration: 1.4, ease: 'power4.out', stagger: 0.06 });
  gsap.from('.hero .eyebrow, .hero .reveal', { y: 30, opacity: 0, duration: 1.4, ease: 'power3.out', stagger: 0.12, delay: 0.35 });
  gsap.from('.header', { yPercent: -100, opacity: 0, duration: 1.2, ease: 'power3.out', delay: 0.5 });
  gsap.from('.hero__scroll', { opacity: 0, duration: 1, delay: 1.2 });
  // céu desliza ao rolar (parallax)
  gsap.to('.hero__content', { yPercent: -40, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 20%', scrub: true } });
}

/* =====================================================================
   ANIMAÇÕES DE REVELAÇÃO (estilo relojoaria)
   ===================================================================== */
function reveals() {
  $$('.split').forEach(el => { if (!el.closest('.hero')) {
    gsap.from($$('.w > span', el), {
      yPercent: 110, duration: 1.3, ease: 'power4.out', stagger: 0.05,
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  } });
  $$('.reveal').forEach(el => { if (!el.closest('.hero')) {
    gsap.from(el, { y: 36, opacity: 0, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
  } });
  // manifesto: palavras acendem conforme a rolagem
  const words = $$('.statement__text .word');
  gsap.to(words, {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.statement__text', start: 'top 80%', end: 'bottom 45%', scrub: true },
  });
  // imagem que se abre
  $$('.clip-reveal').forEach(fig => {
    gsap.fromTo(fig, { clipPath: 'inset(14% 14% 14% 14% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 4px)', ease: 'none', scrollTrigger: { trigger: fig, start: 'top 90%', end: 'center 55%', scrub: true } });
    gsap.fromTo($('img', fig), { scale: 1.3 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
}

function planeScenes() {
  $$('.plane').forEach(pl => {
    const stage = $('.plane__stage', pl);
    const frame = $('.plane__frame', pl);
    const imgs = $$('img', frame);
    const tl = gsap.timeline({ scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom bottom', scrub: 0.6 } });
    tl.fromTo(frame, { clipPath: 'inset(18% 22% 18% 22% round 18px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 1, ease: 'power2.inOut' }, 0)
      .fromTo(imgs[0], { scale: 1.18 }, { scale: 1, duration: 1.2, ease: 'power2.out' }, 0)
      .to($('.plane__ambient', pl), { opacity: 1, duration: 0.8 }, 0.25)
      .to($('.plane__tag', pl), { opacity: 1, duration: 0.3 }, 0.8);
    imgs.slice(1).forEach((img, k) => {
      const at = 1.1 + k * 0.95;
      tl.fromTo(img, { opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'power2.out' }, at);
      tl.to($('.plane__ambient', pl), { backgroundImage: `url('${img.getAttribute('src')}')`, duration: 0.01 }, at + 0.3);
    });
    tl.to({}, { duration: 0.4 });
  });

  // pré-visualização ao passar o mouse na lista
  if (matchMedia('(hover: hover)').matches) {
    const prev = document.createElement('div');
    prev.className = 'fleet__preview';
    prev.innerHTML = '<img alt="">';
    document.body.appendChild(prev);
    const pimg = $('img', prev);
    const qx = gsap.quickTo(prev, 'x', { duration: 0.6, ease: 'power3' });
    const qy = gsap.quickTo(prev, 'y', { duration: 0.6, ease: 'power3' });
    $$('.fleet__index a').forEach(a => {
      a.addEventListener('mouseenter', () => { pimg.src = a.dataset.img; gsap.to(prev, { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' }); });
      a.addEventListener('mouseleave', () => gsap.to(prev, { opacity: 0, scale: 0.8, duration: 0.4 }));
      a.addEventListener('mousemove', e => { qx(e.clientX + 30); qy(e.clientY - 140); });
    });
  }
}

/* =====================================================================
   INTERFACE
   ===================================================================== */
function ui() {
  const header = $('.header');
  const wa = $('.wa-float');
  let lastY = 0;
  const onScroll = () => {
    const y = scrollY;
    header.classList.toggle('is-solid', y > innerHeight * 0.8);
    header.classList.toggle('is-hidden', y > lastY && y > innerHeight && !document.body.classList.contains('menu-open'));
    wa.classList.toggle('is-on', y > innerHeight * 0.6);
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });

  const btn = $('.header__menu');
  btn.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    btn.setAttribute('aria-expanded', open);
    $('#menu').setAttribute('aria-hidden', !open);
    if (lenis) open ? lenis.stop() : lenis.start();
  });

  // galeria em tela cheia
  const lb = $('.lightbox');
  const lbImg = $('img', lb);
  const lbCount = $('.lightbox__count', lb);
  let cur = null, idx = 0;
  const show = () => {
    lbImg.src = src(cur, idx + 1);
    lbImg.alt = `${fullName(cur)} — foto ${idx + 1}`;
    lbCount.textContent = `${idx + 1} / ${cur.photos}`;
    gsap.fromTo(lbImg, { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out' });
  };
  const close = () => { lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true'); if (lenis) lenis.start(); };
  document.addEventListener('click', e => {
    const b = e.target.closest('.gallery button');
    if (!b) return;
    cur = PLANES.find(p => p.id === b.dataset.plane);
    idx = +b.dataset.i;
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    if (lenis) lenis.stop();
    show();
  });
  const step = d => { idx = (idx + d + cur.photos) % cur.photos; show(); };
  $('.lightbox__prev').addEventListener('click', () => step(-1));
  $('.lightbox__next').addEventListener('click', () => step(1));
  $('.lightbox__close').addEventListener('click', close);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  let tx = 0;
  lb.addEventListener('touchstart', e => (tx = e.touches[0].clientX), { passive: true });
  lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); });
}

/* =====================================================================
   INÍCIO
   ===================================================================== */
renderFleet();
$$('.split').forEach(el => splitWords(el, 'w'));
splitWords($('.statement__text'), 'word');
setupScroll();
ui();
reveals();
planeScenes();
flightTexts();
document.fonts?.ready.then(() => ScrollTrigger.refresh());

function start() {
  document.body.classList.remove('is-loading');
  if (lenis) lenis.start();
  ScrollTrigger.refresh();
  heroIn();
}
initWorld({ onIntroDone: start })
  .then(w => w.playIntro())
  .catch(e => { console.error(e); document.querySelector('#intro')?.remove(); start(); });

/* Frases da seção de voo (o jato 3D voa por trás) */
function flightTexts() {
  const lines = $$('.flight__line');
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.flight', start: 'top top', end: 'bottom bottom', scrub: 0.8 } });
  lines.forEach((l, i) => {
    const at = 0.3 + i * 0.9;
    tl.fromTo(l, { opacity: 0, y: 40, filter: 'blur(8px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.35, ease: 'power2.out' }, at);
    if (i < lines.length - 1) tl.to(l, { opacity: 0, y: -40, filter: 'blur(8px)', duration: 0.3, ease: 'power2.in' }, at + 0.6);
  });
  tl.to({}, { duration: 0.4 });
}

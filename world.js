// Cena 3D contínua: cabine com janela -> céu -> jato realista coreografado pela rolagem.
// O céu é uma foto em alta resolução FIXA atrás do canvas: a câmera atravessa a janela
// sem ampliar imagem nenhuma, então nada perde qualidade.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const gsap = window.gsap;
const ScrollTrigger = window.ScrollTrigger;
const MODEL_URL = 'jet.glb';
const JET_LENGTH = 13;            // comprimento normalizado (unidades da cena)
const MODEL_FIX = { yaw: 0, hide: [] }; // ajuste de orientação do arquivo / nós escondidos

const lerp = THREE.MathUtils.lerp;
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = t => t * t * (3 - 2 * t);
const lerpAngle = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };

/* ------------------------------------------------------------------ */
/* Cabine                                                              */
/* ------------------------------------------------------------------ */
function roundedRectPath(path, w, h, r) {
  const x = -w / 2, y = -h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
  return path;
}

function panelTexture(seed = 1) {
  // plástico de cabine: leve granulado + sombra (oclusão) perto da janela
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#efe9e0';
  g.fillRect(0, 0, S, S);
  const img = g.getImageData(0, 0, S, S);
  let s = seed * 9301;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const n = ((s / 2147483647) - 0.5) * 7;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function aoTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, S, S);
  const grd = g.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.5);
  grd.addColorStop(0, 'rgba(0,0,0,0.0)');
  grd.addColorStop(0.35, 'rgba(0,0,0,0.0)');
  grd.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

function buildCabin() {
  const cabin = new THREE.Group();
  const W = 16, H = 12;             // parede
  const ww = 1.0, wh = 1.42, wr = 0.44; // janela

  // parede com furo da janela (espessura forma o "túnel" da janela)
  const wallShape = roundedRectPath(new THREE.Shape(), W, H, 0.01);
  wallShape.holes.push(roundedRectPath(new THREE.Path(), ww + 0.34, wh + 0.34, wr + 0.17));
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.06, bevelEnabled: false, curveSegments: 48 });
  wallGeo.translate(0, 0, -0.06);
  const panel = panelTexture();
  panel.repeat.set(1 / 4, 1 / 4);
  const ao = aoTexture();
  // uv das faces = coordenadas da forma; mapeia AO na parede inteira
  ao.repeat.set(1 / W, 1 / H);
  ao.offset.set(0.5, 0.5);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4e9db, map: panel, roughness: 0.6, metalness: 0 });
  wallMat.onBeforeCompile = sh => {
    sh.uniforms.aoTex = { value: ao };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D aoTex;\nvarying vec2 vWallUv;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= texture2D(aoTex, vWallUv * vec2(1.0/16.0, 1.0/12.0) + 0.5).r * 0.6 + 0.4 + 0.0;');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWallUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vWallUv = position.xy;');
  };
  // AO sem shader custom em navegadores antigos: ainda fica ok
  const wall = new THREE.Mesh(wallGeo, wallMat);
  cabin.add(wall);

  // moldura (bezel) saliente
  const outer = roundedRectPath(new THREE.Shape(), ww + 0.38, wh + 0.38, wr + 0.19);
  outer.holes.push(roundedRectPath(new THREE.Path(), ww, wh, wr));
  const bezelGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 8, curveSegments: 64 });
  const bezelMat = new THREE.MeshPhysicalMaterial({ color: 0xf6f1ea, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const bezel = new THREE.Mesh(bezelGeo, bezelMat);
  bezel.position.z = -0.02;
  cabin.add(bezel);

  // túnel interno da janela (profundidade)
  const tunnelShape = roundedRectPath(new THREE.Shape(), ww + 0.02, wh + 0.02, wr + 0.01);
  tunnelShape.holes.push(roundedRectPath(new THREE.Path(), ww - 0.04, wh - 0.04, wr - 0.02));
  const tunnelGeo = new THREE.ExtrudeGeometry(tunnelShape, { depth: 0.32, bevelEnabled: false, curveSegments: 64 });
  tunnelGeo.translate(0, 0, -0.32);
  const tunnel = new THREE.Mesh(tunnelGeo, new THREE.MeshStandardMaterial({ color: 0xd9d0c4, roughness: 0.7 }));
  cabin.add(tunnel);

  // cortina (persiana) que sobe
  const shadeGroup = new THREE.Group();
  const shadeGeo = new THREE.ShapeGeometry(roundedRectPath(new THREE.Shape(), ww + 0.03, wh + 0.03, wr), 64);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0xe9dccb, roughness: 0.55 });
  const shade = new THREE.Mesh(shadeGeo, shadeMat);
  shadeGroup.add(shade);
  const handle = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.26, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0xbfae98, roughness: 0.4 })
  );
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0, -wh / 2 + 0.11, 0.025);
  shadeGroup.add(handle);
  shadeGroup.position.z = -0.12;
  cabin.add(shadeGroup);

  // vidro (reflexo sutil)
  const glass = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRectPath(new THREE.Shape(), ww, wh, wr), 64),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, envMapIntensity: 1.2, depthWrite: false })
  );
  glass.position.z = -0.28;
  cabin.add(glass);

  // luz do sol entrando pela janela
  RectAreaLightUniformsLib.init();
  const sunIn = new THREE.RectAreaLight(0xffc98c, 14, ww, wh);
  sunIn.position.set(0, 0, -0.3);
  sunIn.lookAt(0, 0, 5);
  cabin.add(sunIn);
  const fill = new THREE.PointLight(0xffdcb4, 16, 14, 1.4);
  fill.position.set(-1.5, 2.2, 3.5);
  cabin.add(fill);

  cabin.userData = { shade: shadeGroup, wall, bezel, tunnel, glass, wh };
  return cabin;
}

/* ------------------------------------------------------------------ */
/* Jato                                                                */
/* ------------------------------------------------------------------ */
async function loadJet(renderer) {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/');
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(MODEL_URL);
  const model = gltf.scene;
  MODEL_FIX.hide.forEach(n => { const o = model.getObjectByName(n); if (o) o.visible = false; });
  model.traverse(o => {
    if (o.isMesh) {
      o.frustumCulled = false;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      ms.forEach(m => { if (m.map) m.map.anisotropy = renderer.capabilities.getMaxAnisotropy(); m.envMapIntensity = 1.15; });
    }
  });
  // normaliza: comprimento ao longo de X, nariz para +X, centralizado
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const holder = new THREE.Group();
  holder.add(model);
  if (size.z > size.x) model.rotation.y = Math.PI / 2;
  model.rotation.y += MODEL_FIX.yaw;
  model.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(model);
  const s2 = b2.getSize(new THREE.Vector3());
  const scale = JET_LENGTH / s2.x;
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  const b3 = new THREE.Box3().setFromObject(model);
  const c3 = b3.getCenter(new THREE.Vector3());
  model.position.sub(c3);
  model.updateMatrixWorld(true);
  const b4 = new THREE.Box3().setFromObject(model);
  holder.userData.floorY = b4.min.y;
  const jet = new THREE.Group();
  jet.rotation.order = 'YZX';
  jet.add(holder);
  jet.userData.model = model;
  return jet;
}

function softShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(0,0,0,.7)');
  grd.addColorStop(.5, 'rgba(0,0,0,.28)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(18, 13), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ------------------------------------------------------------------ */
/* Mundo                                                               */
/* ------------------------------------------------------------------ */
export async function initWorld({ onIntroDone, onProgress }) {
  const canvas = document.querySelector('.world__canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 2000);

  // iluminação: HDRI de céu (reflexos reais) + sol de fim de tarde
  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = await new RGBELoader().loadAsync('ceu.hdr');
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  const sun = new THREE.DirectionalLight(0xffd2a0, 2.6);
  sun.position.set(-30, 12, -60);
  scene.add(sun);
  const sky = new THREE.HemisphereLight(0xcfe3ff, 0x6b5a4a, 0.5);
  scene.add(sky);

  const cabin = buildCabin();
  scene.add(cabin);

  let jet = null;
  try {
    jet = await loadJet(renderer);
    scene.add(jet);
  } catch (e) {
    console.warn('Modelo 3D não encontrado:', e);
  }
  const shadow = softShadow();
  shadow.visible = false;
  scene.add(shadow);
  onProgress?.(1);

  const resize = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);
  const portrait = () => camera.aspect < 0.9;

  /* ---------------- estados ---------------- */
  const state = {
    intro: 0,     // 0..1 (câmera atravessando a janela)
    shade: 0,     // 0..1 (cortina subindo)
    flyby: 0,     // 0..1 (jato passando lá fora durante a entrada)
    drag: 0, vel: 0,
  };
  const studio = document.querySelector('.world__studio');
  const sec = s => document.querySelector(s);
  const progressOf = (el, startAtTop = true) => {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const total = startAtTop ? r.height - innerHeight : r.height + innerHeight;
    const done = startAtTop ? -r.top : innerHeight - r.top;
    return clamp01(done / Math.max(1, total));
  };

  // poses do jato: posição, yaw (direção do nariz), pitch, roll
  const P = (x, y, z, yaw, pitch = 0, roll = 0) => ({ p: new THREE.Vector3(x, y, z), yaw, pitch, roll });
  const heroPose = () => portrait() ? P(0.6, -3.0, -30, Math.PI + 0.55, 0.02, 0.1) : P(3.4, -1.4, -24, Math.PI + 0.45, 0.02, 0.1);
  const flightKeys = () => [
    { t: 0.0, jet: heroPose(), cam: [0, 0, -2], look: [0, 0, -30] },
    { t: 0.38, jet: P(-0.6, -0.5, -13, Math.PI + 1.15, 0.03, -0.5), cam: [0, 0, -2], look: [-0.4, -0.3, -14] },
    { t: 0.7, jet: P(-1.5, 0.4, -20, Math.PI / 2 + 0.35, 0.06, -0.25), cam: [2.5, 1.2, -6], look: [-1.5, 0.2, -20] },
    { t: 1.0, jet: P(0.5, 0.8, -34, Math.PI / 2, 0.08, 0.0), cam: [3.2, 2.2, -14], look: [0.3, 0.4, -32] },
  ];
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function samplePath(keys, t) {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1];
    const k = smooth(clamp01((t - a.t) / (b.t - a.t)));
    return {
      jet: {
        p: tmpA.copy(a.jet.p).lerp(b.jet.p, k).clone(),
        yaw: lerpAngle(a.jet.yaw, b.jet.yaw, k),
        pitch: lerp(a.jet.pitch, b.jet.pitch, k),
        roll: lerp(a.jet.roll, b.jet.roll, k),
      },
      cam: tmpB.set(...a.cam).lerp(new THREE.Vector3(...b.cam), k).clone(),
      look: new THREE.Vector3(...a.look).lerp(new THREE.Vector3(...b.look), k),
    };
  }

  // alvo atual (suavizado a cada quadro para um movimento "amanteigado")
  const cur = { cam: new THREE.Vector3(0, 0, 4.2), look: new THREE.Vector3(0, 0, -10), jetP: new THREE.Vector3(30, 2, -70), yaw: Math.PI + 0.45, pitch: 0, roll: 0, studio: 0 };
  let firstFrame = true;

  // arrastar para girar na seção 360
  const spinEl = sec('.spin');
  let down = false, lastX = 0;
  const spinHit = sec('.spin__sticky');
  spinHit?.addEventListener('pointerdown', e => { down = true; lastX = e.clientX; state.vel = 0; spinHit.setPointerCapture(e.pointerId); });
  spinHit?.addEventListener('pointermove', e => { if (!down) return; const d = (e.clientX - lastX) / innerWidth * Math.PI * 2; lastX = e.clientX; state.drag += d; state.vel = d; });
  const up = () => (down = false);
  spinHit?.addEventListener('pointerup', up);
  spinHit?.addEventListener('pointercancel', up);
  const notes = [...document.querySelectorAll('.spin__notes p')];
  const degEl = sec('.spin__deg');
  const dial = sec('.spin__dial-progress');

  const covered = () => {
    // pula o render quando uma seção sólida cobre a tela inteira
    for (const el of document.querySelectorAll('.solid')) {
      const r = el.getBoundingClientRect();
      if (r.top <= 0 && r.bottom >= innerHeight) return true;
    }
    return false;
  };

  const clock = new THREE.Clock();
  function frame() {
    const t = clock.getElapsedTime();
    if (covered() && state.intro >= 1) return;

    // ---- cabine (entrada) ----
    const sh = cabin.userData.shade;
    sh.position.y = smooth(state.shade) * (cabin.userData.wh + 0.25);
    cabin.visible = state.intro < 0.999;

    // ---- alvo de câmera/jato conforme a rolagem ----
    let target;
    const flightP = progressOf(sec('.flight'));
    const spinR = spinEl?.getBoundingClientRect();
    const inSpin = spinR && spinR.top < innerHeight * 0.5 && spinR.bottom > innerHeight * 0.5;
    let studioTarget = 0;
    let gear = false;

    if (state.intro < 1) {
      // entrada: câmera atravessa a janela; jato passa lá fora
      const k = smooth(state.intro);
      const camZ = lerp(4.2, -2, k);
      const hp = heroPose();
      const f = smooth(state.flyby);
      const jp = new THREE.Vector3(lerp(34, hp.p.x, f), lerp(3, hp.p.y, f), lerp(-80, hp.p.z, f));
      target = { jet: { p: jp, yaw: hp.yaw - (1 - f) * 0.25, pitch: hp.pitch, roll: hp.roll + (1 - f) * 0.35 }, cam: new THREE.Vector3(0, 0, camZ), look: new THREE.Vector3(0, 0, camZ - 20) };
    } else if (inSpin) {
      const sp = progressOf(spinEl);
      if (!down) { state.drag += state.vel; state.vel *= 0.94; }
      const yaw = -0.7 + sp * Math.PI * 2 + state.drag;
      const dist = portrait() ? 34 : 24;
      target = { jet: { p: new THREE.Vector3(0, 0, -30), yaw, pitch: 0, roll: 0 }, cam: new THREE.Vector3(0, dist * 0.22, -30 + dist), look: new THREE.Vector3(0, -0.8, -30) };
      studioTarget = 1;
      gear = true;
      const a = (((sp * 360) % 360) + 360) % 360;
      degEl && (degEl.textContent = `${Math.round(a)}°`);
      dial && (dial.style.strokeDashoffset = 339.3 * (1 - sp));
      notes.forEach(n => {
        const d = Math.abs(sp - parseFloat(n.dataset.at));
        const o = Math.max(0, 1 - d / 0.1);
        n.style.opacity = o;
        n.style.transform = `translate(-50%, ${(1 - o) * 20}px)`;
      });
    } else {
      target = samplePath(flightKeys(), flightP);
    }

    // movimento contínuo de voo (respiração do avião)
    const floatY = gear ? 0 : Math.sin(t * 0.9) * 0.18;
    const floatRoll = gear ? 0 : Math.sin(t * 0.6) * 0.035;

    const snap = firstFrame;
    const damp = snap ? 1 : (state.intro < 1 ? 0.25 : 0.075);
    cur.cam.lerp(target.cam, damp);
    cur.look.lerp(target.look, damp);
    cur.jetP.lerp(target.jet.p, damp);
    cur.yaw = lerpAngle(cur.yaw, target.jet.yaw, inSpin ? 0.2 : damp);
    cur.pitch = lerp(cur.pitch, target.jet.pitch, damp);
    cur.roll = lerp(cur.roll, target.jet.roll, damp);
    cur.studio = lerp(cur.studio, studioTarget, 0.08);
    firstFrame = false;

    camera.position.copy(cur.cam);
    camera.lookAt(cur.look);
    if (jet) {
      jet.position.set(cur.jetP.x, cur.jetP.y + floatY, cur.jetP.z);
      jet.rotation.set(cur.roll + floatRoll, cur.yaw, cur.pitch);
      shadow.visible = cur.studio > 0.05;
      shadow.position.set(cur.jetP.x, cur.jetP.y + jet.children[0].userData.floorY - 0.02, cur.jetP.z);
      shadow.material.opacity = cur.studio;
    }
    if (studio) studio.style.opacity = cur.studio.toFixed(3);
    renderer.render(scene, camera);
  }
  gsap.ticker.add(frame);

  /* ---------------- entrada ---------------- */
  function playIntro() {
    const logo = document.querySelector('.intro__logo');
    const tl = gsap.timeline({ onComplete: finish });
    tl.to('#intro', { backgroundColor: 'rgba(231,214,194,0)', duration: 1.4, ease: 'power2.out' })
      .to(state, { shade: 1, duration: 2.0, ease: 'power2.inOut' }, 0.8)
      .to(state, { flyby: 1, duration: 4.6, ease: 'power1.inOut' }, 1.6)
      .fromTo(logo, { opacity: 0, scale: 0.9, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.2, ease: 'power3.out' }, 2.3)
      .to(logo, { opacity: 0, scale: 1.15, duration: 0.7, ease: 'power2.in' }, 4.2)
      .to(state, { intro: 1, duration: 2.4, ease: 'power2.inOut' }, 4.3);
    let done = false;
    function finish() {
      if (done) return;
      done = true;
      state.intro = 1; state.shade = 1; state.flyby = 1;
      document.querySelector('#intro')?.remove();
      onIntroDone?.();
    }
    document.querySelector('.intro__skip')?.addEventListener('click', () => tl.progress(1));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) tl.progress(1);
  }

  return { playIntro, hasJet: !!jet };
}

import * as THREE from 'three';

(() => {
  'use strict';

  // ==================== CONFIG ====================
  const CONFIG = {
    FIXED_DT: 1 / 120,
    MAX_FRAME_DT: 0.05,
    GRAVITY: 22.5,
    CAP_RADIUS: 0.46,
    CAP_HEIGHT: 1.35,
    CAP_CROUCH: 0.92,
    COYOTE_TIME: 0.12,
    JUMP_BUFFER: 0.15,
    RACE_LENGTH: 1020,
    SECTOR_LEN: 170,
    WALL_SLAM_SPEED: 6.2,
    WALL_RESTITUTION: 0.42,
    SECTORS: [
      'Sunset Boulevard Launch',
      'Curbside Plaza Drop',
      'Construction Chicane',
      'Rail Alley Overpass',
      'Mega Quarter Canyon',
      'Pier Finish Stretch'
    ],
    REALISM_NAMES: [
      'L0 · Clay', 'L1 · PBR Tex', 'L2 · Sunset Sky',
      'L3 · Fluffy Fur', 'L4 · Wet Puddles', 'L5 · Full FX', 'L6 · Max Cinema'
    ],
    COATS: [
      { id: 'tabby',   name: 'Tabby',   base: '#d97706', mark: '#7c2d12', belly: '#fef3c7', eye: '#fbbf24', swatch: 'linear-gradient(135deg,#f59e0b,#9a3412)' },
      { id: 'tuxedo',  name: 'Tuxedo',  base: '#18181b', mark: '#09090b', belly: '#f5f5f4', eye: '#10b981', swatch: 'linear-gradient(135deg,#18181b 55%,#f5f5f4 55%)' },
      { id: 'calico',  name: 'Calico',  base: '#fff7ed', mark: '#ea580c', patch: '#292524', belly: '#fff7ed', eye: '#f59e0b', swatch: 'linear-gradient(135deg,#fff7ed,#ea580c,#292524)' },
      { id: 'void',    name: 'Void',    base: '#0f101a', mark: '#06070c', belly: '#181826', eye: '#34d399', swatch: 'linear-gradient(135deg,#0f101a,#312e81)' },
      { id: 'ginger',  name: 'Ginger',  base: '#ea580c', mark: '#9a3412', belly: '#ffedd5', eye: '#facc15', swatch: 'linear-gradient(135deg,#fb923c,#c2410c)' },
      { id: 'siamese', name: 'Siamese', base: '#f5e6d3', mark: '#442b1c', belly: '#faf3e8', eye: '#60a5fa', swatch: 'linear-gradient(135deg,#f5e6d3 60%,#442b1c)' }
    ]
  };

  // ==================== AUDIO ENGINE (Web Audio Synth) ====================
  const AudioEngine = (() => {
    let ctx = null, master = null, enabled = true;
    let rollGain = null, rollFilt = null, grindGain = null, grindOsc = null, windGain = null, slideGain = null;

    function unlock() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = enabled ? 0.75 : 0; master.connect(ctx.destination);

      const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

      const rSrc = ctx.createBufferSource(); rSrc.buffer = nb; rSrc.loop = true;
      rollFilt = ctx.createBiquadFilter(); rollFilt.type = 'bandpass'; rollFilt.frequency.value = 280; rollFilt.Q.value = 1.1;
      rollGain = ctx.createGain(); rollGain.gain.value = 0;
      rSrc.connect(rollFilt); rollFilt.connect(rollGain); rollGain.connect(master); rSrc.start();

      const wSrc = ctx.createBufferSource(); wSrc.buffer = nb; wSrc.loop = true;
      const wFilt = ctx.createBiquadFilter(); wFilt.type = 'lowpass'; wFilt.frequency.value = 500;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      wSrc.connect(wFilt); wFilt.connect(windGain); windGain.connect(master); wSrc.start();

      const sSrc = ctx.createBufferSource(); sSrc.buffer = nb; sSrc.loop = true;
      const sFilt = ctx.createBiquadFilter(); sFilt.type = 'bandpass'; sFilt.frequency.value = 1550; sFilt.Q.value = 1.6;
      slideGain = ctx.createGain(); slideGain.gain.value = 0;
      sSrc.connect(sFilt); sFilt.connect(slideGain); slideGain.connect(master); sSrc.start();

      grindOsc = ctx.createOscillator(); grindOsc.type = 'sawtooth'; grindOsc.frequency.value = 320;
      const gFilt = ctx.createBiquadFilter(); gFilt.type = 'bandpass'; gFilt.frequency.value = 1750; gFilt.Q.value = 3.2;
      grindGain = ctx.createGain(); grindGain.gain.value = 0;
      grindOsc.connect(gFilt); gFilt.connect(grindGain); grindGain.connect(master); grindOsc.start();
    }

    function tone(f0, f1, dur, type = 'triangle', vol = 0.09) {
      if (!enabled) return; unlock(); if (!ctx) return;
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
    }

    function burst(dur, freq = 1000, vol = 0.08) {
      if (!enabled) return; unlock(); if (!ctx) return;
      const t = ctx.currentTime, b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(); s.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(master); s.start(t);
    }

    return {
      unlock,
      setEnabled(v) { enabled = v; if (master && ctx) master.gain.setTargetAtTime(v ? 0.75 : 0, ctx.currentTime, 0.05); },
      updateLoops(spdNorm, grounded, grinding, sliding, balance) {
        if (!ctx || !rollGain) return;
        rollGain.gain.setTargetAtTime(grounded && !grinding ? Math.min(0.09, spdNorm * 0.06) : 0, ctx.currentTime, 0.06);
        rollFilt.frequency.setTargetAtTime(240 + spdNorm * 420, ctx.currentTime, 0.06);
        windGain.gain.setTargetAtTime(Math.min(0.06, spdNorm * spdNorm * 0.055), ctx.currentTime, 0.1);
        slideGain.gain.setTargetAtTime(sliding && grounded ? Math.min(0.09, spdNorm * 0.08) : 0, ctx.currentTime, 0.05);
        grindGain.gain.setTargetAtTime(grinding ? 0.05 : 0, ctx.currentTime, 0.04);
        grindOsc.frequency.setTargetAtTime(300 + Math.abs(balance) * 240, ctx.currentTime, 0.04);
      },
      pop(charge = 0.5) { tone(240 + charge * 90, 75, 0.09, 'triangle', 0.14); burst(0.05, 1600, 0.08); },
      land(heavy = 0) { tone(130 - heavy * 25, 38, 0.14, 'sine', 0.12 + heavy * 0.06); burst(0.07, 550, 0.07); },
      flip() { burst(0.09, 2100, 0.05); tone(460, 700, 0.09, 'sine', 0.045); },
      scrape() { burst(0.08, 1200, 0.06); },
      slam() { burst(0.24, 520, 0.15); tone(160, 42, 0.28, 'sawtooth', 0.11); },
      clatter() { tone(380, 140, 0.06, 'triangle', 0.06); },
      combo() { tone(523, 659, 0.12, 'triangle', 0.08); setTimeout(() => tone(659, 1046, 0.2, 'triangle', 0.07), 85); },
      fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, f * 1.02, 0.24, 'triangle', 0.08), i * 110)); }
    };
  })();

  // ==================== PROCEDURAL PBR TEXTURE FACTORY ====================
  const TextureFactory = (() => {
    function makeTex(w, h, draw, repeat = true) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
      return t;
    }

    const concrete = makeTex(512, 512, (g, w, h) => {
      g.fillStyle = '#625852'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8500; i++) {
        const v = 82 + Math.floor(Math.random() * 38);
        g.fillStyle = `rgb(${v + 6},${v},${v - 6})`;
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      g.strokeStyle = 'rgba(28,22,20,0.58)'; g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    });

    const asphalt = makeTex(512, 512, (g, w, h) => {
      g.fillStyle = '#2e2d33'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9500; i++) {
        const v = 36 + Math.floor(Math.random() * 34);
        g.fillStyle = `rgb(${v},${v},${v + 3})`;
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    });

    const wood = makeTex(512, 512, (g, w, h) => {
      for (let y = 0; y < h; y += 64) {
        g.fillStyle = `rgb(${128 + Math.random() * 24},${78 + Math.random() * 16},${46 + Math.random() * 12})`;
        g.fillRect(0, y, w, 62);
        g.fillStyle = 'rgba(28,14,8,0.55)'; g.fillRect(0, y + 62, w, 2);
        for (let i = 0; i < 20; i++) {
          g.fillStyle = 'rgba(54,28,14,0.18)'; g.fillRect(0, y + Math.random() * 60, w, 1.5);
        }
      }
    });

    const brick = makeTex(256, 256, (g, w, h) => {
      g.fillStyle = '#7c2d12'; g.fillRect(0, 0, w, h);
      for (let row = 0; row < 8; row++) {
        const off = (row % 2) * 32;
        for (let col = -1; col < 5; col++) {
          g.fillStyle = `rgb(${145 + Math.random() * 35},${68 + Math.random() * 20},${42 + Math.random() * 15})`;
          g.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
        }
      }
    });

    const checker = makeTex(256, 256, (g, w, h) => {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? '#fef3c7' : '#18181b';
        g.fillRect(x * 32, y * 32, 32, 32);
      }
    });

    function coat(id) {
      const cfg = CONFIG.COATS.find(c => c.id === id) || CONFIG.COATS[0];
      return makeTex(256, 256, (g, w, h) => {
        g.fillStyle = cfg.base; g.fillRect(0, 0, w, h);
        if (id === 'tabby' || id === 'ginger') {
          g.fillStyle = cfg.mark;
          for (let y = 14; y < h - 10; y += 28) { g.beginPath(); g.ellipse(w / 2, y, 120, 8, Math.sin(y) * 0.08, 0, Math.PI * 2); g.fill(); }
        } else if (id === 'tuxedo') {
          g.fillStyle = cfg.belly; g.fillRect(72, 118, 112, 138);
        } else if (id === 'calico') {
          g.fillStyle = cfg.mark; g.beginPath(); g.arc(70, 74, 54, 0, Math.PI * 2); g.fill();
          g.fillStyle = cfg.patch; g.beginPath(); g.arc(192, 186, 52, 0, Math.PI * 2); g.fill();
        } else if (id === 'siamese') {
          const gr = g.createRadialGradient(128, 128, 40, 128, 128, 150);
          gr.addColorStop(0, cfg.base); gr.addColorStop(1, cfg.mark); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        }
      }, false);
    }

    function deckCanvas(style) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 512;
      const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 512);
      if (style === 'koi') { gr.addColorStop(0, '#0f172a'); gr.addColorStop(0.5, '#0284c7'); gr.addColorStop(1, '#f97316'); }
      else if (style === 'void') { gr.addColorStop(0, '#09090b'); gr.addColorStop(0.5, '#312e81'); gr.addColorStop(1, '#10b981'); }
      else { gr.addColorStop(0, '#f59e0b'); gr.addColorStop(0.5, '#f43f5e'); gr.addColorStop(1, '#4c1d95'); }
      g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
      g.strokeStyle = 'rgba(254,243,199,0.28)'; g.lineWidth = 6; g.strokeRect(14, 14, 228, 484);
      g.fillStyle = '#160c0e'; g.font = 'bold 42px Fredoka, sans-serif'; g.textAlign = 'center';
      g.save(); g.translate(128, 256); g.rotate(-Math.PI / 2); g.fillText('SKATE CATS', 0, 14); g.restore();
      return c;
    }

    return { concrete, asphalt, wood, brick, checker, coat, deckCanvas };
  })();

  // ==================== THREE.JS SCENE & SKY ====================
  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Adaptive rendering: protect frame pacing on laptops and integrated GPUs.
  const APEX_PERF = (() => {
    const maxDpr = Math.min(window.devicePixelRatio || 1, 1.75);
    let scale = maxDpr >= 1.5 ? 1 : 0.88;
    let sampleTime = 0, sampleFrames = 0, cooldown = 0;
    let fps = 60;
    function apply() {
      const dpr = Math.max(0.65, Math.min(maxDpr, maxDpr * scale));
      renderer.setPixelRatio(dpr);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
    function update(dt) {
      sampleTime += dt; sampleFrames++; cooldown = Math.max(0, cooldown - dt);
      if (sampleTime < 2) return;
      fps = sampleFrames / sampleTime;
      if (cooldown === 0) {
        let next = scale;
        if (fps < 43 && scale > 0.68) next = Math.max(0.68, scale - 0.08);
        else if (fps > 57 && scale < 1) next = Math.min(1, scale + 0.04);
        if (next !== scale) { scale = next; apply(); cooldown = 5; }
      }
      sampleTime = 0; sampleFrames = 0;
    }
    apply();
    return { update, get fps() { return fps; }, get scale() { return scale; } };
  })();

  // Recover gracefully from browser/GPU context loss instead of leaving a frozen canvas.
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    if (appMode === 'playing') togglePause();
    showPop('GRAPHICS PAUSED · RESTORE THE TAB', '#fbbf24');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    showPop('GRAPHICS RESTORED', '#86efac');
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x8c402e, 0.0045);

  const sunDir = new THREE.Vector3(0.45, 0.16, -0.88).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSunDir: { value: sunDir } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize((modelMatrix*vec4(position,1.0)).xyz); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uSunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = clamp(d.y,0.0,1.0);
        vec3 col = mix(vec3(1.0,0.62,0.26), vec3(0.72,0.26,0.22), pow(h,0.45));
        col = mix(col, vec3(0.10,0.11,0.30), pow(h,0.88));
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0,0.60,0.22)*pow(s,10.0)*0.65;
        col += vec3(1.0,0.94,0.78)*smoothstep(0.996,0.999,s)*2.2;
        gl_FragColor = vec4(col,1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), skyMat);
  scene.add(skyDome);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(40, 12, 10), skyMat));
    scene.environment = pmrem.fromScene(es).texture; pmrem.dispose();
  } catch (e) {}

  const hemiLight = new THREE.HemisphereLight(0xffedd5, 0x312e81, 0.95); scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffb56b, 1.9);
  sunLight.position.set(36, 42, -38); sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 160;
  sunLight.shadow.camera.left = -42; sunLight.shadow.camera.right = 42;
  sunLight.shadow.camera.top = 42; sunLight.shadow.camera.bottom = -42;
  scene.add(sunLight); scene.add(sunLight.target);
  const rimLight = new THREE.DirectionalLight(0xfb7185, 0.85); rimLight.position.set(-28, 14, 28); scene.add(rimLight);

  const camP1 = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 460);
  const camP2 = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 460);

  // ==================== SINGLE-SOURCE-OF-TRUTH WORLD COLLIDER REGISTRY ====================
  const worldGroup = new THREE.Group();
  const debugGroup = new THREE.Group();
  debugGroup.visible = false;
  scene.add(worldGroup);
  scene.add(debugGroup);

  const Registry = {
    boxes: [], ramps: [], qps: [], cyls: [], rails: [],
    clear() {
      this.boxes.length = 0; this.ramps.length = 0; this.qps.length = 0; this.cyls.length = 0; this.rails.length = 0;
      while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);
      while (debugGroup.children.length) debugGroup.remove(debugGroup.children[0]);
    },
    count() { return this.boxes.length + this.ramps.length + this.qps.length + this.cyls.length + this.rails.length; }
  };

  function addDebugWire(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })
    );
    wire.position.set(x, y, z); wire.rotation.set(rx, ry, rz);
    debugGroup.add(wire);
  }

  function addSolidBox(opts) {
    const { x, y = 0, z, w, h, d, mat, materialName = 'Concrete', grindableTop = false } = opts;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h * 0.5, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    worldGroup.add(mesh);

    Registry.boxes.push({
      type: 'box', minX: x - w * 0.5, maxX: x + w * 0.5,
      minY: y, maxY: y + h, minZ: z - d * 0.5, maxZ: z + d * 0.5,
      material: materialName, grindableTop
    });
    addDebugWire(geo, 0x22d3ee, x, y + h * 0.5, z);
    return mesh;
  }

  function addRampWedge(opts) {
    const { x, yBase = 0, z, w, d, yTop, dir = '-z', mat } = opts;
    const hw = w * 0.5, hd = d * 0.5, h = yTop - yBase;
    // Build exact wedge vertices in local space centered at (x, yBase, z)
    const p = [];
    const tri = (a, b, c) => p.push(...a, ...b, ...c);
    // Low/high corners depending on dir (dir = direction going UP the ramp)
    let fl, fr, bl, br, tl, tr;
    if (dir === '-z') { // low at +z, high at -z
      fl = [-hw, 0, hd]; fr = [hw, 0, hd]; bl = [-hw, 0, -hd]; br = [hw, 0, -hd]; tl = [-hw, h, -hd]; tr = [hw, h, -hd];
      tri(fl, fr, tr); tri(fl, tr, tl); // slope
      tri(bl, br, tr); tri(bl, tr, tl); // back wall
      tri(fl, tl, bl); tri(fr, br, tr); // side walls
    } else if (dir === '+z') {
      fl = [-hw, 0, -hd]; fr = [hw, 0, -hd]; bl = [-hw, 0, hd]; br = [hw, 0, hd]; tl = [-hw, h, hd]; tr = [hw, h, hd];
      tri(fl, tl, tr); tri(fl, tr, fr);
      tri(bl, tl, tr); tri(bl, tr, br);
      tri(fl, bl, tl); tri(fr, tr, br);
    } else if (dir === '-x') {
      fl = [hw, 0, -hd]; fr = [hw, 0, hd]; bl = [-hw, 0, -hd]; br = [-hw, 0, hd]; tl = [-hw, h, -hd]; tr = [-hw, h, hd];
      tri(fl, tl, tr); tri(fl, tr, fr);
      tri(bl, tr, tl); tri(bl, br, tr);
      tri(fl, bl, tl); tri(fr, tr, br);
    } else { // '+x'
      fl = [-hw, 0, -hd]; fr = [-hw, 0, hd]; bl = [hw, 0, -hd]; br = [hw, 0, hd]; tl = [hw, h, -hd]; tr = [hw, h, hd];
      tri(fl, fr, tr); tri(fl, tr, tl);
      tri(bl, tl, tr); tri(bl, tr, br);
      tri(fl, tl, bl); tri(fr, br, tr);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.material = mat.clone(); mesh.material.side = THREE.DoubleSide;
    mesh.position.set(x, yBase, z); mesh.castShadow = true; mesh.receiveShadow = true;
    worldGroup.add(mesh);

    Registry.ramps.push({
      type: 'ramp', minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd,
      yBase, yTop, dir, material: 'Ramp'
    });
    addDebugWire(geo, 0xfb923c, x, yBase, z);
    return mesh;
  }

  function addQuarterPipe(opts) {
    const { x, yBase = 0, z, w, height, radius, dir = '-z', mat } = opts;
    const segs = 12;
    const hw = w * 0.5;
    const verts = [];
    const pushQuad = (a, b, c, d) => verts.push(...a, ...b, ...c, ...a, ...c, ...d);
    const pt = (u, s) => {
      const ang = (s / segs) * (Math.PI * 0.5);
      const y = yBase + height * (1 - Math.cos(ang));
      const off = radius * Math.sin(ang);
      if (dir === '-z') return [u, y, z + radius - off]; // curving up toward -z
      return [u, y, z - radius + off];                   // curving up toward +z
    };
    for (let s = 0; s < segs; s++) {
      const p0 = pt(-hw, s), p1 = pt(hw, s), p2 = pt(hw, s + 1), p3 = pt(-hw, s + 1);
      pushQuad(p0, p1, p2, p3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    const m = mat.clone(); m.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, m); mesh.position.x = x; mesh.castShadow = true; mesh.receiveShadow = true;
    worldGroup.add(mesh);

    // Solid coping cylinder + enclosed back wall AABB
    const backZ = dir === '-z' ? z - 0.6 : z + 0.6;
    addSolidBox({ x, y: yBase, z: backZ, w, h: height, d: 1.2, mat: new THREE.MeshStandardMaterial({ map: TextureFactory.concrete, roughness: 0.85 }), materialName: 'QP Back' });
    const copeZ = dir === '-z' ? z : z;
    addRail({ ax: x - hw, ay: yBase + height, az: copeZ, bx: x + hw, by: yBase + height, bz: copeZ, radius: 0.08, noPosts: true });

    const minZ = dir === '-z' ? z - 0.1 : z - radius;
    const maxZ = dir === '-z' ? z + radius : z + 0.1;
    Registry.qps.push({
      type: 'quarterpipe', minX: x - hw, maxX: x + hw, minZ, maxZ, yBase, height, radius, dir, material: 'QuarterPipe'
    });
    addDebugWire(geo, 0xf97316, x, 0, 0);
  }

  function addStairSet(opts) {
    const { x, yBase = 0, z, w, d, steps = 6, yTop, dir = '-z', mat } = opts;
    const stepH = (yTop - yBase) / steps;
    const stepD = d / steps;
    for (let i = 0; i < steps; i++) {
      const sh = stepH * (i + 1);
      const sz = dir === '-z' ? (z + d * 0.5 - stepD * (i + 0.5)) : (z - d * 0.5 + stepD * (i + 0.5));
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, sh, stepD), mat);
      m.position.set(x, yBase + sh * 0.5, sz); m.castShadow = true; m.receiveShadow = true;
      worldGroup.add(m);
    }
    // Smooth slope collider over the stairs so rolling never snags
    Registry.ramps.push({
      type: 'ramp', minX: x - w * 0.5, maxX: x + w * 0.5, minZ: z - d * 0.5, maxZ: z + d * 0.5,
      yBase, yTop, dir, material: 'Stairs'
    });
    addDebugWire(new THREE.BoxGeometry(w, yTop - yBase, d), 0xfbbf24, x, yBase + (yTop - yBase) * 0.5, z);
  }

  function addCylinderProp(opts) {
    const { x, y = 0, z, radius, height, mat, materialName = 'Pole' } = opts;
    const geo = new THREE.CylinderGeometry(radius, radius, height, 12);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + height * 0.5, z); mesh.castShadow = true; mesh.receiveShadow = true;
    worldGroup.add(mesh);

    Registry.cyls.push({ type: 'cyl', x, z, radius, minY: y, maxY: y + height, material: materialName });
    addDebugWire(geo, 0xe879f9, x, y + height * 0.5, z);
    return mesh;
  }

  function addRail(opts) {
    const { ax, ay, az, bx, by, bz, radius = 0.075, color = 0xfbbf24, noPosts = false } = opts;
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const dir = b.clone().sub(a); const len = dir.length();
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.18, emissive: color, emissiveIntensity: 0.15 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), mat);
    bar.position.copy(mid);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    bar.castShadow = true; worldGroup.add(bar);

    if (!noPosts) {
      const postMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.8, roughness: 0.35 });
      addCylinderProp({ x: ax, y: 0, z: az, radius: 0.07, height: ay, mat: postMat, materialName: 'Rail Post' });
      addCylinderProp({ x: bx, y: 0, z: bz, radius: 0.07, height: by, mat: postMat, materialName: 'Rail Post' });
    }
    Registry.rails.push({ type: 'rail', ax, ay, az, bx, by, bz, radius, material: 'Metal Rail' });
    addDebugWire(new THREE.CylinderGeometry(radius + 0.05, radius + 0.05, len, 8), 0xfde047, mid.x, mid.y, mid.z);
  }

  // ==================== WORLD BUILDER ====================
  const concMat = new THREE.MeshStandardMaterial({ map: TextureFactory.concrete, roughness: 0.8 });
  const asphMat = new THREE.MeshStandardMaterial({ map: TextureFactory.asphalt, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ map: TextureFactory.wood, roughness: 0.7 });
  const brickMat = new THREE.MeshStandardMaterial({ map: TextureFactory.brick, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.85, roughness: 0.25 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b3b1e, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 });
  // Preserve fine surface detail at oblique camera angles without forcing full-resolution rendering.
  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
  [concMat, asphMat, woodMat, brickMat].forEach(m => { if (m.map) { m.map.anisotropy = Math.min(8, maxAnisotropy); m.map.generateMipmaps = true; m.map.minFilter = THREE.LinearMipmapLinearFilter; m.needsUpdate = true; } });

  function addPalmTree(x, z) {
    addCylinderProp({ x, y: 0, z, radius: 0.34, height: 8.0, mat: trunkMat, materialName: 'Palm Trunk' });
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.6, 4), frondMat);
      f.position.set(x, 8.0, z); f.rotation.z = Math.PI * 0.4; f.rotation.y = (i / 6) * Math.PI * 2;
      worldGroup.add(f);
    }
  }

  function addPuddle(x, z, r = 3.2) {
    const p = new THREE.Mesh(
      new THREE.CircleGeometry(r, 20),
      new THREE.MeshStandardMaterial({ color: 0xd6b89c, metalness: 0.92, roughness: 0.06, transparent: true, opacity: 0.42 })
    );
    p.rotation.x = -Math.PI / 2; p.position.set(x, 0.02, z);
    p.userData.isPuddle = true; p.visible = realismLevel >= 4;
    worldGroup.add(p);
  }

  function buildWorld(mode) {
    Registry.clear();
    if (mode === 'plaza') {
      // Sunset Plaza (84m x 84m enclosed by solid retaining walls)
      const S = 42;
      TextureFactory.concrete.repeat.set(14, 14);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), concMat);
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; worldGroup.add(ground);

      // Enclosed Perimeter Walls (strictly impossible to leave)
      addSolidBox({ x: 0, z: -S, w: S * 2 + 2, h: 2.2, d: 1.8, mat: concMat, materialName: 'Wall' });
      addSolidBox({ x: 0, z: S, w: S * 2 + 2, h: 2.2, d: 1.8, mat: concMat, materialName: 'Wall' });
      addSolidBox({ x: -S, z: 0, w: 1.8, h: 2.2, d: S * 2 + 2, mat: concMat, materialName: 'Wall' });
      addSolidBox({ x: S, z: 0, w: 1.8, h: 2.2, d: S * 2 + 2, mat: concMat, materialName: 'Wall' });

      // Central Pyramid Funbox (flat top + 4 sloped wedges + top ledge)
      addSolidBox({ x: 0, y: 0, z: -16, w: 6, h: 1.15, d: 6, mat: concMat, materialName: 'Funbox', grindableTop: true });
      addRampWedge({ x: 0, z: -10.5, w: 6, d: 5, yTop: 1.15, dir: '-z', mat: woodMat });
      addRampWedge({ x: 0, z: -21.5, w: 6, d: 5, yTop: 1.15, dir: '+z', mat: woodMat });
      addRampWedge({ x: -5.5, z: -16, w: 5, d: 6, yTop: 1.15, dir: '+x', mat: woodMat });
      addRampWedge({ x: 5.5, z: -16, w: 5, d: 6, yTop: 1.15, dir: '-x', mat: woodMat });

      // Quarter-Pipes at North & South ends (with solid enclosed backs)
      addQuarterPipe({ x: 0, z: -36, w: 22, height: 3.4, radius: 3.8, dir: '-z', mat: woodMat });
      addQuarterPipe({ x: 0, z: 34, w: 18, height: 2.8, radius: 3.2, dir: '+z', mat: woodMat });

      // Wooden Stair Set + Twin Handrails
      addStairSet({ x: -16, z: -14, w: 6, d: 7.5, steps: 6, yTop: 1.5, dir: '-z', mat: woodMat });
      addRail({ ax: -18.8, ay: 0.9, az: -10.2, bx: -18.8, by: 2.35, bz: -17.6 });
      addRail({ ax: -13.2, ay: 0.9, az: -10.2, bx: -13.2, by: 2.35, bz: -17.6 });

      // Multi-tier Ledges, Planters & Flatbars
      addSolidBox({ x: 14, z: -10, w: 2.2, h: 0.72, d: 10, mat: brickMat, materialName: 'Hubba', grindableTop: true });
      addSolidBox({ x: 17.5, z: -10, w: 2.2, h: 1.25, d: 10, mat: brickMat, materialName: 'Planter', grindableTop: true });
      addRail({ ax: -9.5, ay: 0.92, az: 6, bx: -9.5, by: 0.92, bz: -8 });
      addRail({ ax: 9.5, ay: 0.92, az: 6, bx: 9.5, by: 0.92, bz: -8, color: 0xf43f5e });

      // Solid Palm Trunks, Lamps & Bollards
      addPalmTree(-26, -24); addPalmTree(26, -24); addPalmTree(-26, 18); addPalmTree(26, 18);
      addCylinderProp({ x: -18, z: 12, radius: 0.2, height: 5.5, mat: steelMat, materialName: 'Lamp Post' });
      addCylinderProp({ x: 18, z: 12, radius: 0.2, height: 5.5, mat: steelMat, materialName: 'Lamp Post' });
      addCylinderProp({ x: -6, z: 14, radius: 0.35, height: 0.95, mat: concMat, materialName: 'Bollard' });
      addCylinderProp({ x: 6, z: 14, radius: 0.35, height: 0.95, mat: concMat, materialName: 'Bollard' });

      // Wet Puddles
      addPuddle(-10, -2, 3.2); addPuddle(11, -22, 3.5); addPuddle(0, 6, 2.8);
    } else if (mode === 'bowl') {
      // Apex Bowl Park: enclosed multi-line concrete park for free skating.
      const S = 38;
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(S * 2, S * 2), concMat);
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; worldGroup.add(ground);
      addSolidBox({ x: 0, z: -S, w: S * 2, h: 2.4, d: 1.8, mat: concMat, materialName: 'Bowl Boundary' });
      addSolidBox({ x: 0, z: S, w: S * 2, h: 2.4, d: 1.8, mat: concMat, materialName: 'Bowl Boundary' });
      addSolidBox({ x: -S, z: 0, w: 1.8, h: 2.4, d: S * 2, mat: concMat, materialName: 'Bowl Boundary' });
      addSolidBox({ x: S, z: 0, w: 1.8, h: 2.4, d: S * 2, mat: concMat, materialName: 'Bowl Boundary' });
      // Deep central bowl and opposing transition walls.
      addQuarterPipe({ x: 0, z: -25, w: 25, height: 4.8, radius: 8.5, dir: '-z', mat: woodMat });
      addQuarterPipe({ x: 0, z: 25, w: 25, height: 4.8, radius: 8.5, dir: '+z', mat: woodMat });
      addQuarterPipe({ x: -25, z: 0, w: 25, height: 4.2, radius: 8, dir: '-z', mat: woodMat });
      addQuarterPipe({ x: 25, z: 0, w: 25, height: 4.2, radius: 8, dir: '+z', mat: woodMat });
      // Street section: hubbas, stair set, rails, banks and a raised manual pad.
      addSolidBox({ x: -17, z: 12, w: 3, h: 0.8, d: 12, mat: brickMat, materialName: 'Bowl Hubba', grindableTop: true });
      addSolidBox({ x: 17, z: 12, w: 3, h: 1.35, d: 12, mat: brickMat, materialName: 'High Hubba', grindableTop: true });
      addStairSet({ x: 0, z: 14, w: 7, d: 8, steps: 7, yTop: 1.8, dir: '-z', mat: concMat });
      addRail({ ax: -4.2, ay: 1.0, az: 18, bx: -4.2, by: 1.0, bz: 8, color: 0xfbbf24 });
      addRail({ ax: 4.2, ay: 1.0, az: 18, bx: 4.2, by: 1.0, bz: 8, color: 0xfb7185 });
      addRampWedge({ x: -22, z: -7, w: 8, d: 12, yTop: 2.2, dir: '-z', mat: woodMat });
      addRampWedge({ x: 22, z: -7, w: 8, d: 12, yTop: 2.2, dir: '-z', mat: woodMat });
      addSolidBox({ x: 0, z: -5, w: 7, h: 0.65, d: 9, mat: concMat, materialName: 'Manual Pad', grindableTop: true });
      addPalmTree(-31, -30); addPalmTree(31, -30); addPalmTree(-31, 30); addPalmTree(31, 30);
      addPuddle(-12, -2, 2.8); addPuddle(13, 24, 3.0);
    } else if (mode === 'rooftop') {
      // Neon Rooftop: linked elevated decks, transfer ramps, street obstacles and rails.
      const neonA = new THREE.MeshStandardMaterial({ color: 0x312e81, metalness: 0.28, roughness: 0.55, emissive: 0x312e81, emissiveIntensity: 0.18 });
      const neonB = new THREE.MeshStandardMaterial({ color: 0x0f766e, metalness: 0.22, roughness: 0.52, emissive: 0x0f766e, emissiveIntensity: 0.16 });
      addSolidBox({ x: 0, y: -1.2, z: 0, w: 76, h: 1.2, d: 76, mat: concMat, materialName: 'Rooftop Base' });
      addSolidBox({ x: -18, y: 0.8, z: -12, w: 24, h: 1.2, d: 24, mat: neonA, materialName: 'West Rooftop', grindableTop: true });
      addSolidBox({ x: 17, y: 2.0, z: -16, w: 26, h: 1.2, d: 22, mat: neonB, materialName: 'East Rooftop', grindableTop: true });
      addSolidBox({ x: 0, y: 1.1, z: 17, w: 30, h: 1.0, d: 20, mat: brickMat, materialName: 'South Deck', grindableTop: true });
      addRampWedge({ x: -4, z: -10, w: 10, d: 16, yTop: 2.0, dir: '-z', mat: woodMat });
      addRampWedge({ x: 5, z: -16, w: 10, d: 14, yBase: 1.0, yTop: 3.2, dir: '-z', mat: woodMat });
      addRampWedge({ x: 0, z: 13, w: 12, d: 12, yTop: 1.8, dir: '+z', mat: woodMat });
      addRail({ ax: -27, ay: 2.1, az: -8, bx: -10, by: 2.1, bz: -8, color: 0x22d3ee });
      addRail({ ax: 8, ay: 3.3, az: -24, bx: 26, by: 3.3, bz: -24, color: 0xf472b6 });
      addRail({ ax: -11, ay: 2.1, az: 22, bx: 12, by: 2.1, bz: 22, color: 0xa78bfa });
      addStairSet({ x: 0, z: -1, w: 7, d: 10, steps: 6, yTop: 1.2, dir: '-z', mat: concMat });
      addSolidBox({ x: 25, y: 0.8, z: 10, w: 5, h: 0.9, d: 12, mat: neonA, materialName: 'Neon Manual Pad', grindableTop: true });
      addCylinderProp({ x: -31, z: -30, radius: 0.5, height: 5, mat: steelMat, materialName: 'Rooftop Vent' });
      addCylinderProp({ x: 31, z: 27, radius: 0.5, height: 5, mat: steelMat, materialName: 'Rooftop Vent' });
      addPuddle(-23, 12, 2.4); addPuddle(22, -3, 2.6);
    } else {
      // 1,020m 6-Sector Bot Race Corridor
      const len = CONFIG.RACE_LENGTH + 80;
      TextureFactory.asphalt.repeat.set(4, 90);
      const track = new THREE.Mesh(new THREE.PlaneGeometry(26, len), asphMat);
      track.rotation.x = -Math.PI / 2; track.position.set(0, 0, -CONFIG.RACE_LENGTH * 0.5 - 20);
      track.receiveShadow = true; worldGroup.add(track);

      // Continuous solid left & right concrete retaining walls
      addSolidBox({ x: -13.6, z: -CONFIG.RACE_LENGTH * 0.5 - 20, w: 1.6, h: 2.0, d: len, mat: concMat, materialName: 'Side Wall' });
      addSolidBox({ x: 13.6, z: -CONFIG.RACE_LENGTH * 0.5 - 20, w: 1.6, h: 2.0, d: len, mat: concMat, materialName: 'Side Wall' });
      addSolidBox({ x: 0, z: 18, w: 28, h: 2.2, d: 1.6, mat: concMat, materialName: 'Start Wall' });
      addSolidBox({ x: 0, z: -CONFIG.RACE_LENGTH - 55, w: 28, h: 2.5, d: 2, mat: concMat, materialName: 'End Wall' });

      // Sector Gates + Solid Obstacles per Sector
      for (let i = 0; i < 6; i++) {
        const gz = -(i + 1) * CONFIG.SECTOR_LEN;
        const gc = i === 5 ? 0x10b981 : (i % 2 === 0 ? 0xfbbf24 : 0xf43f5e);
        const gm = new THREE.MeshStandardMaterial({ color: gc, emissive: gc, emissiveIntensity: 0.45 });
        addSolidBox({ x: -11.5, z: gz, w: 1.2, h: 7.5, d: 1.2, mat: gm, materialName: 'Gate Pillar' });
        addSolidBox({ x: 11.5, z: gz, w: 1.2, h: 7.5, d: 1.2, mat: gm, materialName: 'Gate Pillar' });
        const top = new THREE.Mesh(new THREE.BoxGeometry(24, 1.1, 1.1), gm);
        top.position.set(0, 7.5, gz); worldGroup.add(top);
        if (i === 5) {
          const fl = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), new THREE.MeshStandardMaterial({ map: TextureFactory.checker }));
          fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.03, gz); worldGroup.add(fl);
        }
      }

      // Obstacles, Jersey Barriers, Ramps & Rails down the 1,020m course
      for (let z = -36; z > -CONFIG.RACE_LENGTH + 20; z -= 48) {
        const side = Math.sin(z * 0.07) > 0 ? 4.5 : -4.5;
        addRail({ ax: side, ay: 0.95, az: z, bx: side, by: 0.95, bz: z - 16 });
        addRampWedge({ x: -side, z: z - 8, w: 4.4, d: 6.5, yTop: 1.25, dir: '-z', mat: woodMat });
        if (z < -320 && z > -520) {
          // Construction chicane solid jersey barriers
          addSolidBox({ x: (z % 96 === 0 ? -3.2 : 3.2), z: z - 24, w: 5.5, h: 1.1, d: 1.4, mat: brickMat, materialName: 'Barrier' });
        }
        addPalmTree(-16.5, z); addPalmTree(16.5, z - 20);
        addPuddle(-side * 0.4, z - 22, 2.8);
      }
    }
    document.getElementById('dbg-cols').textContent = Registry.count();
  }

  // ==================== 8-SHELL GLSL FUR CAT RIG ====================
  function createCatRig(coatId) {
    const root = new THREE.Group();
    const deckGroup = new THREE.Group();
    root.add(deckGroup);

    let deckCanvas = TextureFactory.deckCanvas(selectedDeck);
    let deckCtx = deckCanvas.getContext('2d');
    const deckTex = new THREE.CanvasTexture(deckCanvas); deckTex.colorSpace = THREE.SRGBColorSpace;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.085, 2.2),
      [
        woodMat, woodMat,
        new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.96 }),
        new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.42 }),
        woodMat, woodMat
      ]
    );
    deck.position.y = 0.25; deck.castShadow = true; deckGroup.add(deck);

    const wMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });
    const wGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.09, 12);
    const wheels = [];
    for (const [wx, wz] of [[-0.31, -0.7],[0.31, -0.7],[-0.31, 0.7],[0.31, 0.7]]) {
      const w = new THREE.Mesh(wGeo, wMat); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.105, wz);
      deckGroup.add(w); wheels.push(w);
    }

    const body = new THREE.Group(); body.position.y = 0.32; root.add(body);
    const cTex = TextureFactory.coat(coatId);
    const bMat = new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.8 });
    const torsoGeo = new THREE.CapsuleGeometry(0.3, 0.52, 8, 14);
    const torso = new THREE.Mesh(torsoGeo, bMat); torso.position.y = 0.8; torso.castShadow = true; body.add(torso);

    // Efficient 8-shell velocity-sway GLSL fur
    const shells = [];
    for (let i = 1; i <= 8; i++) {
      const fm = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uMap: { value: cTex }, uLayer: { value: i / 8 }, uWind: { value: new THREE.Vector3(0, -0.015, 0.02) } },
        vertexShader: `uniform float uLayer; uniform vec3 uWind; varying vec2 vUv; void main(){ vUv=uv; vec3 p=position+normal*(uLayer*0.068)+uWind*(uLayer*uLayer); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
        fragmentShader: `uniform sampler2D uMap; uniform float uLayer; varying vec2 vUv; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} void main(){ if(h(floor(vUv*96.0))<uLayer*0.9) discard; vec3 c=texture2D(uMap,vUv).rgb*mix(0.55,1.08,uLayer); gl_FragColor=vec4(c,1.0); }`
      });
      const sm = new THREE.Mesh(torsoGeo, fm); sm.position.y = 0.8; sm.visible = realismLevel >= 3;
      body.add(sm); shells.push(sm);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 16, 12), bMat); head.position.set(0, 1.4, -0.05); head.castShadow = true; body.add(head);
    const earGeo = new THREE.ConeGeometry(0.1, 0.22, 4);
    const eL = new THREE.Mesh(earGeo, bMat); eL.position.set(-0.17, 1.66, -0.03); eL.rotation.z = 0.24; body.add(eL);
    const eR = new THREE.Mesh(earGeo, bMat); eR.position.set(0.17, 1.66, -0.03); eR.rotation.z = -0.24; body.add(eR);
    const eyeMat = new THREE.MeshBasicMaterial({ color: (CONFIG.COATS.find(c => c.id === coatId) || CONFIG.COATS[0]).eye });
    const eyL = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), eyeMat); eyL.position.set(-0.1, 1.42, -0.3); body.add(eyL);
    const eyR = eyL.clone(); eyR.position.x = 0.1; body.add(eyR);

    const legGeo = new THREE.CapsuleGeometry(0.085, 0.34, 6, 8);
    const lL = new THREE.Mesh(legGeo, bMat); lL.position.set(-0.16, 0.24, -0.16); body.add(lL);
    const lR = new THREE.Mesh(legGeo, bMat); lR.position.set(0.16, 0.24, 0.2); body.add(lR);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.82, 8), bMat);
    tail.position.set(0, 0.72, 0.4); tail.rotation.x = 0.9; body.add(tail);

    function setCoat(id) {
      const nt = TextureFactory.coat(id);
      bMat.map = nt; bMat.needsUpdate = true;
      eyeMat.color.set((CONFIG.COATS.find(c => c.id === id) || CONFIG.COATS[0]).eye);
      shells.forEach(s => { s.material.uniforms.uMap.value = nt; });
    }
    function setDeck(style) {
      deckCanvas = TextureFactory.deckCanvas(style); deckCtx = deckCanvas.getContext('2d');
      deckTex.image = deckCanvas; deckTex.needsUpdate = true;
    }
    function scuff() {
      if (realismLevel < 5) return;
      deckCtx.strokeStyle = 'rgba(245,222,179,0.72)'; deckCtx.lineWidth = 3 + Math.random() * 4;
      const x = 32 + Math.random() * 192, y = 48 + Math.random() * 416;
      deckCtx.beginPath(); deckCtx.moveTo(x - 14, y - 28); deckCtx.lineTo(x + 14, y + 28); deckCtx.stroke();
      deckTex.needsUpdate = true;
    }

    return { root, deckGroup, body, wheels, tail, shells, setCoat, setDeck, scuff };
  }

  // ==================== PARTICLE SYSTEM (Sparks, Dust, Skid Marks) ====================
  const particles = [];
  const skids = [];
  const skidGeo = new THREE.PlaneGeometry(0.32, 0.85);
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.48, depthWrite: false });

  function spawnParticle(pos, vel, color = 0xfde047, size = 0.09, life = 0.35) {
    if (realismLevel < 5 || particles.length > 90) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial({ color }));
    m.position.copy(pos); scene.add(m);
    particles.push({ m, v: vel.clone(), life });
  }
  function stampSkid(x, y, z, yaw) {
    if (realismLevel < 5) return;
    const s = new THREE.Mesh(skidGeo, skidMat);
    s.rotation.x = -Math.PI / 2; s.rotation.z = yaw; s.position.set(x, y + 0.03, z);
    scene.add(s); skids.push(s);
    if (skids.length > 70) { scene.remove(skids.shift()); }
  }

  // ==================== 120HZ SOLID PHYSICS ENGINE ====================
  function makeRider(x = 0, z = 0) {
    return {
      x, y: 0, z,
      vx: 0, vy: 0, vz: 0,
      yaw: 0,
      onGround: true, surfaceName: 'Concrete', slopeAngle: 0,
      groundNx: 0, groundNy: 1, groundNz: 0,
      coyote: 0, jumpBuffer: 0,
      charging: false, charge: 0,
      grinding: false, rail: null, railT: 0, balance: 0, grindName: '50-50 GRIND',
      manual: 0, sliding: false, landCompression: 0,
      flipX: 0, shuvY: 0, backflip: 0,
      bailTimer: 0,
      // Detached rigid-body board on bail
      boardDetached: false, bx: 0, by: 0, bz: 0, bvx: 0, bvy: 0, bvz: 0, brx: 0, brz: 0,
      combo: 0, mult: 1, tricks: [], score: 0, bestCombo: 0
    };
  }

  function evalSupport(x, z, y) {
    let bestY = 0, surf = 'Concrete', nx = 0, ny = 1, nz = 0;

    // Box tops
    for (const b of Registry.boxes) {
      if (x >= b.minX - 0.12 && x <= b.maxX + 0.12 && z >= b.minZ - 0.12 && z <= b.maxZ + 0.12) {
        if (b.maxY <= y + 0.36 && b.maxY > bestY) { bestY = b.maxY; surf = b.material; nx = 0; ny = 1; nz = 0; }
      }
    }
    // Ramp wedges & stair slopes
    for (const r of Registry.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        let t = 0;
        if (r.dir === '-z') t = (r.maxZ - z) / (r.maxZ - r.minZ);
        else if (r.dir === '+z') t = (z - r.minZ) / (r.maxZ - r.minZ);
        else if (r.dir === '-x') t = (r.maxX - x) / (r.maxX - r.minX);
        else t = (x - r.minX) / (r.maxX - r.minX);
        t = Math.max(0, Math.min(1, t));
        const ry = r.yBase + (r.yTop - r.yBase) * t;
        if (ry <= y + 0.45 && ry >= bestY) {
          bestY = ry; surf = r.material;
          const run = (r.dir === '-z' || r.dir === '+z') ? (r.maxZ - r.minZ) : (r.maxX - r.minX);
          const slope = (r.yTop - r.yBase) / run;
          if (r.dir === '-z') { nx = 0; ny = 1; nz = slope; }
          else if (r.dir === '+z') { nx = 0; ny = 1; nz = -slope; }
          else if (r.dir === '-x') { nx = slope; ny = 1; nz = 0; }
          else { nx = -slope; ny = 1; nz = 0; }
          const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        }
      }
    }
    // Quarter-pipes (analytic circular arc)
    for (const q of Registry.qps) {
      if (x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ) {
        const dist = q.dir === '-z' ? (q.maxZ - z) : (z - q.minZ);
        const u = Math.max(0, Math.min(1, dist / q.radius));
        const qy = q.yBase + q.height * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
        // Give a grounded rider enough capture margin to climb the curve
        // continuously instead of losing support between physics substeps.
        if (qy <= y + 1.85 && qy >= bestY) {
          bestY = qy; surf = 'QuarterPipe';
          // Surface normal from the actual circular-arc derivative.
          const slope = (q.height / q.radius) * u / Math.max(0.12, Math.sqrt(Math.max(0.01, 1 - u * u)));
          nx = 0; ny = 1; nz = q.dir === '-z' ? slope : -slope;
          const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
        }
      }
    }
    return { y: bestY, surf, nx, ny, nz };
  }

  function resolveSolidCollisions(r, rig) {
    const rad = CONFIG.CAP_RADIUS;
    const hitNormal = new THREE.Vector2(0, 0);
    let maxVn = 0;

    // Boxes (walls, ledges, planters, barriers, qp backs)
    for (const b of Registry.boxes) {
      // The quarter-pipe's rear support wall must not behave like a solid
      // vertical obstacle from the riding side. The curved mesh is the
      // collision surface there; keep the wall active behind the transition.
      if (b.material === 'QP Back') {
        const ridingFace = Registry.qps.some(q =>
          r.x >= q.minX - rad && r.x <= q.maxX + rad &&
          (q.dir === '-z'
            ? r.z >= q.maxZ - q.radius - rad && r.z <= q.maxZ + rad
            : r.z >= q.minZ - rad && r.z <= q.minZ + q.radius + rad) &&
          r.y < q.yBase + q.height + CONFIG.CAP_HEIGHT
        );
        if (ridingFace) continue;
      }
      if (r.y >= b.maxY - 0.14 || r.y + CONFIG.CAP_HEIGHT <= b.minY) continue;
      const cx = Math.max(b.minX, Math.min(r.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(r.z, b.maxZ));
      const dx = r.x - cx, dz = r.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < rad * rad) {
        let nx = 0, nz = 0, pen = 0;
        if (d2 > 0.00001) {
          const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = rad - d;
        } else {
          // Center inside AABB fallback: push to nearest face
          const pxL = Math.abs(r.x - b.minX), pxR = Math.abs(b.maxX - r.x);
          const pzN = Math.abs(r.z - b.minZ), pzF = Math.abs(b.maxZ - r.z);
          const m = Math.min(pxL, pxR, pzN, pzF);
          if (m === pxL) { nx = -1; pen = pxL + rad; }
          else if (m === pxR) { nx = 1; pen = pxR + rad; }
          else if (m === pzN) { nz = -1; pen = pzN + rad; }
          else { nz = 1; pen = pzF + rad; }
        }
        r.x += nx * pen; r.z += nz * pen;
        const vn = r.vx * nx + r.vz * nz;
        if (vn < 0) {
          if (-vn > maxVn) { maxVn = -vn; hitNormal.set(nx, nz); }
          r.vx -= nx * vn * (1 + CONFIG.WALL_RESTITUTION);
          r.vz -= nz * vn * (1 + CONFIG.WALL_RESTITUTION);
          r.vx *= 0.92; r.vz *= 0.92;
        }
      }
    }

    // Cylinders (poles, palms, bollards, rail posts)
    for (const c of Registry.cyls) {
      if (r.y >= c.maxY - 0.1 || r.y + CONFIG.CAP_HEIGHT <= c.minY) continue;
      const dx = r.x - c.x, dz = r.z - c.z;
      const minD = rad + c.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 0.00001) {
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, pen = minD - d;
        r.x += nx * pen; r.z += nz * pen;
        const vn = r.vx * nx + r.vz * nz;
        if (vn < 0) {
          if (-vn > maxVn) { maxVn = -vn; hitNormal.set(nx, nz); }
          r.vx -= nx * vn * (1 + CONFIG.WALL_RESTITUTION); r.vz -= nz * vn * (1 + CONFIG.WALL_RESTITUTION);
        }
      }
    }

    // Impact feedback: Glancing Scrape vs Hard Wall Slam Bail
    if (maxVn >= CONFIG.WALL_SLAM_SPEED && r.bailTimer <= 0) {
      triggerBail(r, rig, hitNormal.x, hitNormal.y);
    } else if (maxVn > 1.8) {
      AudioEngine.scrape();
      spawnParticle(new THREE.Vector3(r.x, r.y + 0.6, r.z), new THREE.Vector3(hitNormal.x * 3, 2.2, hitNormal.y * 3), 0xfde047, 0.08, 0.2);
    }
  }

  function triggerBail(r, rig, nx = 0, nz = 1) {
    r.bailTimer = 1.3;
    r.grinding = false;
    r.combo = 0; r.mult = 1; r.tricks.length = 0;
    r.vx = nx * 5.2; r.vz = nz * 5.2; r.vy = 3.2;
    r.boardDetached = true;
    r.bx = r.x; r.by = r.y + 0.3; r.bz = r.z;
    r.bvx = nx * 7 + (Math.random() - 0.5) * 4; r.bvy = 5.5; r.bvz = nz * 7 + (Math.random() - 0.5) * 4;
    AudioEngine.slam();
    document.getElementById('hit-flash').style.opacity = '1';
    setTimeout(() => document.getElementById('hit-flash').style.opacity = '0', 90);
    document.getElementById('bail-banner').classList.remove('hidden');
    for (let i = 0; i < 10; i++) {
      spawnParticle(new THREE.Vector3(r.x, r.y + 0.4, r.z), new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6), 0xd6d3d1, 0.12, 0.45);
    }
  }

  function stepRider(r, rig, inp, dt) {
    if (r.bailTimer > 0) {
      r.bailTimer -= dt;
      // Detached rigid-body skateboard bounce
      if (r.boardDetached) {
        r.bvy -= CONFIG.GRAVITY * dt;
        r.bx += r.bvx * dt; r.by += r.bvy * dt; r.bz += r.bvz * dt;
        r.brx += 9 * dt; r.brz += 7 * dt;
        if (r.by < 0.15) {
          r.by = 0.15;
          if (Math.abs(r.bvy) > 1.2) { r.bvy = -r.bvy * 0.45; AudioEngine.clatter(); } else r.bvy = 0;
          r.bvx *= 0.92; r.bvz *= 0.92;
        }
        rig.deckGroup.position.set(r.bx - r.x, r.by - r.y, r.bz - r.z);
        rig.deckGroup.rotation.set(r.brx, 0, r.brz);
      }
      r.vy -= CONFIG.GRAVITY * dt; r.y = Math.max(0, r.y + r.vy * dt);
      r.x += r.vx * dt; r.z += r.vz * dt; r.vx *= 0.94; r.vz *= 0.94;
      resolveSolidCollisions(r, rig);
      if (r.bailTimer <= 0) {
        r.boardDetached = false; rig.deckGroup.position.set(0, 0, 0); rig.deckGroup.rotation.set(0, 0, 0);
        document.getElementById('bail-banner').classList.add('hidden');
      }
      return;
    }

    r.landCompression = Math.max(0, r.landCompression - dt * 3.5);
    const fwdX = -Math.sin(r.yaw), fwdZ = -Math.cos(r.yaw);
    const speed = Math.hypot(r.vx, r.vz);
    const steer = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);

    if (r.grinding) {
      const rl = r.rail;
      const ax = rl.ax, ay = rl.ay, az = rl.az, bx = rl.bx, by = rl.by, bz = rl.bz;
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const len = Math.hypot(dx, dy, dz) || 1;
      const dirSign = (r.vx * dx + r.vy * dy + r.vz * dz) >= 0 ? 1 : -1;
      const railSpeed = Math.hypot(r.vx, r.vy, r.vz);
      const gSpd = Math.max(4.5, railSpeed + (-(dy / len) * CONFIG.GRAVITY * dirSign) * dt);
      r.railT += (gSpd / len) * dirSign * dt;
      r.x = ax + dx * r.railT; r.y = ay + dy * r.railT; r.z = az + dz * r.railT;
      r.vx = (dx / len) * gSpd * dirSign; r.vy = (dy / len) * gSpd * dirSign; r.vz = (dz / len) * gSpd * dirSign;
      r.balance += (-steer * 2.2 + Math.sin(performance.now() * 0.01) * 0.65) * dt;
      r.combo += Math.round(160 * dt);
      if (Math.random() < 0.18) spawnParticle(new THREE.Vector3(r.x, r.y + 0.05, r.z), new THREE.Vector3((Math.random() - 0.5) * 4, 2.5, (Math.random() - 0.5) * 4), 0xfde047, 0.07, 0.2);
      if (Math.random() < 0.08) rig.scuff();
      if (Math.abs(r.balance) >= 1.0) { triggerBail(r, rig, 1, 0); return; }
      if (r.railT <= 0 || r.railT >= 1) { r.grinding = false; r.onGround = false; r.vy += 1.8; }
      if (inp.jumpPress) { r.grinding = false; r.onGround = false; r.vy += 8.0; r.jumpBuffer = 0; AudioEngine.pop(0.7); }
      return;
    }

    // Turning
    if (r.onGround) r.yaw += steer * (1.8 + Math.min(1.4, speed * 0.05)) * dt;
    else r.yaw += steer * 2.4 * dt;

    // Push & Powerslide
    r.sliding = inp.back && r.onGround && speed > 3;
    if (r.onGround) {
      if (inp.fwd) {
        const accel = inp.tuck ? 24 : 18.5;
        r.vx += fwdX * accel * dt; r.vz += fwdZ * accel * dt;
      }
      if (r.sliding) {
        r.vx *= Math.pow(0.22, dt); r.vz *= Math.pow(0.22, dt);
        if (Math.random() < 0.35) stampSkid(r.x, r.y, r.z, r.yaw);
      } else {
        // Align ground velocity smoothly toward facing direction (carving grip)
        const sp = Math.hypot(r.vx, r.vz);
        if (sp > 0.01) {
          const sign = (r.vx * fwdX + r.vz * fwdZ) >= -0.2 ? 1 : -1;
          r.vx += (fwdX * sp * sign - r.vx) * Math.min(1, dt * 8);
          r.vz += (fwdZ * sp * sign - r.vz) * Math.min(1, dt * 8);
        }
        const grip = r.surfaceName === 'Wood' || r.surfaceName === 'Ramp' ? 0.80 : (r.surfaceName === 'QuarterPipe' ? 0.86 : 0.72);
        r.vx *= Math.pow(grip, dt); r.vz *= Math.pow(grip, dt);
      }
      const maxSpd = inp.tuck ? 32 : 25;
      const curSp = Math.hypot(r.vx, r.vz);
      if (curSp > maxSpd) { r.vx = (r.vx / curSp) * maxSpd; r.vz = (r.vz / curSp) * maxSpd; }
    } else {
      // Mid-air steering is responsive but weaker than ground carving.
      const lateralX = Math.cos(r.yaw), lateralZ = -Math.sin(r.yaw);
      r.vx += lateralX * steer * 5.2 * dt;
      r.vz += lateralZ * steer * 5.2 * dt;
      r.vx *= Math.pow(0.985, dt); r.vz *= Math.pow(0.985, dt);
    }

    // Ollie Charge + Coyote Time + Jump Buffer
    if (r.onGround) r.coyote = CONFIG.COYOTE_TIME; else r.coyote = Math.max(0, r.coyote - dt);
    if (r.jumpBuffer > 0) r.jumpBuffer = Math.max(0, r.jumpBuffer - dt);
    if (r.onGround && inp.ollieHold) { r.charging = true; r.charge = Math.min(1, r.charge + dt * 1.6); }

    if (r.jumpBuffer > 0 && r.coyote > 0) {
      const popCharge = r.charge;
      const rampPop = r.slopeAngle > 8 ? 2.8 : 0;
      r.vx += r.groundNx * rampPop;
      r.vy = 7.2 + popCharge * 5.8 + r.groundNy * rampPop * 0.35;
      r.vz += r.groundNz * rampPop;
      r.onGround = false; r.coyote = 0; r.jumpBuffer = 0; r.charging = false; r.charge = 0;
      AudioEngine.pop(popCharge);
    }

    // Gravity & Move. Keep the previous height for robust swept landing checks.
    const previousY = r.y;
    r.vy -= CONFIG.GRAVITY * dt;
    r.x += r.vx * dt; r.z += r.vz * dt; r.y += r.vy * dt;

    // 1) Solid Horizontal Collision Resolution (MTV — zero pass-through)
    resolveSolidCollisions(r, rig);

    // 2) Rail Grind Lock
    if (!r.onGround && r.vy <= 3.5) {
      for (const rl of Registry.rails) {
        const abx = rl.bx - rl.ax, aby = rl.by - rl.ay, abz = rl.bz - rl.az;
        const len2 = abx * abx + aby * aby + abz * abz;
        const t = Math.max(0, Math.min(1, ((r.x - rl.ax) * abx + (r.y - rl.ay) * aby + (r.z - rl.az) * abz) / len2));
        const px = rl.ax + abx * t, py = rl.ay + aby * t, pz = rl.az + abz * t;
        if (Math.hypot(r.x - px, r.y - py, r.z - pz) <= 0.72) {
          r.grinding = true; r.rail = rl; r.railT = t; r.balance = 0;
          r.grindName = ['50-50 GRIND', '5-0 GRIND', 'NOSEGRIND', 'BOARDSLIDE'][Math.floor(Math.random() * 4)];
          r.mult += 0.5; r.tricks.push(r.grindName);
          showPop(r.grindName, '#fde047'); AudioEngine.pop(0.5);
          break;
        }
      }
    }

    // 3) Ground / Ramp / Quarter-Pipe / Box Top Support
    if (!r.grinding) {
      const sup = evalSupport(r.x, r.z, r.y);
      r.slopeAngle = Math.acos(Math.max(-1, Math.min(1, sup.ny))) * (180 / Math.PI);
      // Follow the curved quarter-pipe while grounded. Previously the rider
      // stayed at floor height as the ramp rose, hitting the transition/lip.
      const surfaceRise = sup.y - r.y;
      const ridingCurvedSurface = r.onGround && sup.surf === 'QuarterPipe' &&
        surfaceRise >= -0.45 && surfaceRise <= 1.85;
      if (ridingCurvedSurface) {
        // The rider's vertical speed is constrained by the analytic curve.
        // dy/dz = -normal.z / normal.y, so the board follows the ramp without
        // inventing or deleting momentum when the curve becomes steep.
        r.y = sup.y;
        r.vy = -r.vz * sup.nz / Math.max(0.12, sup.ny);
      }
      const quarterPipeRide = ridingCurvedSurface && sup.surf === 'QuarterPipe';
      const sweptLanding = !r.onGround && previousY >= sup.y - 0.08 && r.y <= sup.y + 0.32 && r.vy <= 0;
      if ((r.y <= sup.y + 0.32 && r.vy <= 1.8) || quarterPipeRide || sweptLanding) {
        if (!r.onGround) {
          const landingSpeed = Math.abs(r.vy);
          r.landCompression = Math.min(1, landingSpeed / 14);
          const landingAbsorb = Math.min(0.16, landingSpeed * 0.008);
          r.vx *= 1 - landingAbsorb; r.vz *= 1 - landingAbsorb;
          AudioEngine.land(Math.min(1, landingSpeed / 14));
          if (r.flipX > 0.65 || r.backflip > 0.65) { triggerBail(r, rig, 0, 1); return; }
          if (r.combo > 0) {
            r.bestCombo = Math.max(r.bestCombo, r.combo * r.mult);
            const pts = Math.round(r.combo * r.mult); r.score += pts;
            if (r.mult >= 2) AudioEngine.combo();
            showPop(`+${pts.toLocaleString()}`, '#6ee7b7');
            r.combo = 0; r.mult = 1; r.tricks.length = 0;
          }
          r.flipX = r.shuvY = r.backflip = 0;
        }
        r.y = sup.y;
        // Keep the vertical component of ramp-tangent velocity while attached.
        // Zeroing it here erased the launch velocity every grounded substep.
        if (!(sup.surf === 'QuarterPipe' && ridingCurvedSurface)) r.vy = 0;
        r.onGround = true; r.surfaceName = sup.surf;
        r.groundNx = sup.nx; r.groundNy = sup.ny; r.groundNz = sup.nz;
        // Project gravity onto the contact plane for ramps in either axis.
        if (sup.ny < 0.999) {
          r.vx += sup.nx * sup.ny * CONFIG.GRAVITY * 0.45 * dt;
          r.vz += sup.nz * sup.ny * CONFIG.GRAVITY * 0.45 * dt;
        }
        // Pump through transitions: crouch adds a modest speed impulse while on a curve.
        if (inp.tuck && sup.surf === 'QuarterPipe') {
          const planarSpeed = Math.hypot(r.vx, r.vz);
          if (planarSpeed > 0.5) {
            const pump = 3.2 * dt;
            r.vx += (r.vx / planarSpeed) * pump;
            r.vz += (r.vz / planarSpeed) * pump;
          }
        }
      } else {
        r.onGround = false; r.surfaceName = 'Air';
      }
    }

    // Manuals
    r.manual = (r.onGround && !r.grinding) ? (inp.man ? 1 : inp.nose ? -1 : 0) : 0;
    if (r.manual !== 0) r.combo += Math.round(95 * dt);

    // Trick spin decay
    if (r.flipX > 0) r.flipX = Math.max(0, r.flipX - dt * 11);
    if (r.shuvY > 0) r.shuvY = Math.max(0, r.shuvY - dt * 11);
    if (r.backflip > 0) r.backflip = Math.max(0, r.backflip - dt * 9);
  }

  function syncRig(r, rig, inp, dt) {
    rig.root.position.set(r.x, r.y, r.z);
    const fwdX = -Math.sin(r.yaw), fwdZ = -Math.cos(r.yaw);
    const boardPitch = r.onGround ? Math.atan2(-(r.groundNx * fwdX + r.groundNz * fwdZ), Math.max(0.15, r.groundNy)) : 0;
    rig.root.rotation.set(r.manual * 0.22 + boardPitch, r.yaw, 0);
    if (!r.boardDetached) {
      rig.deckGroup.rotation.set(0, r.shuvY + (r.sliding ? 0.55 : 0), r.flipX);
    }
    rig.body.position.y = (r.charging ? 0.32 - r.charge * 0.2 : (inp.tuck ? 0.2 : 0.32)) - r.landCompression * 0.12;
    rig.body.rotation.x = r.backflip + (inp.tuck ? -0.32 : 0);
    rig.tail.rotation.z = Math.sin(performance.now() * 0.006) * 0.35;
    const sp = Math.hypot(r.vx, r.vz);
    rig.wheels.forEach(w => { w.rotation.x -= sp * dt * 2.2; });
  }

  // ==================== PLAYERS, BOTS & INPUT ====================
  // Declare state before creating rigs so createCatRig() can read selectedDeck and realismLevel
  let appMode = 'start'; // start | playing | paused | finish | photo
  let selectedMode = 'race';
  const SAVE_KEY = 'skate-cats-apex-profile-v2';
  const savedProfile = (() => {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; }
    catch (_) { return {}; }
  })();
  const validChoice = (value, choices, fallback) => choices.includes(value) ? value : fallback;
  let selectedCoat = validChoice(savedProfile.coat, CONFIG.COATS.map(c => c.id), 'tabby');
  let selectedDeck = validChoice(savedProfile.deck, ['claw', 'koi', 'void'], 'claw');
  let aiDiff = validChoice(savedProfile.difficulty, ['chill', 'pro', 'apex'], 'pro');
  let realismLevel = Number.isInteger(savedProfile.realism) ? Math.max(0, Math.min(6, savedProfile.realism)) : 5;
  let camPreset = validChoice(savedProfile.camera, ['chase', 'low', 'vx1000', 'wide'], 'chase');
  let debugOn = false;
  let audioOn = savedProfile.audio !== false;
  let bestRaceTime = Number.isFinite(savedProfile.bestRaceTime) && savedProfile.bestRaceTime > 0 ? savedProfile.bestRaceTime : null;
  const career = {
    races: Number.isFinite(savedProfile.career?.races) ? Math.max(0, savedProfile.career.races) : 0,
    distance: Number.isFinite(savedProfile.career?.distance) ? Math.max(0, savedProfile.career.distance) : 0,
    score: Number.isFinite(savedProfile.career?.score) ? Math.max(0, savedProfile.career.score) : 0,
    bestCombo: Number.isFinite(savedProfile.career?.bestCombo) ? Math.max(0, savedProfile.career.bestCombo) : 0,
    xp: Number.isFinite(savedProfile.career?.xp) ? Math.max(0, savedProfile.career.xp) : 0,
    missions: Array.isArray(savedProfile.career?.missions) ? savedProfile.career.missions.filter(x => typeof x === 'string') : []
  };
  const CAREER_MISSIONS = [
    { id: 'race_podium', mode: 'race', title: 'Podium Finish', detail: 'Finish a bot race in the top 2.', type: 'place', goal: 2, reward: 500 },
    { id: 'race_champion', mode: 'race', title: 'Apex Champion', detail: 'Win a bot race.', type: 'place', goal: 1, reward: 900 },
    { id: 'plaza_score', mode: 'plaza', title: 'Sunset Session', detail: 'Bank 3,500 points in Sunset Plaza.', type: 'score', goal: 3500, reward: 400 },
    { id: 'plaza_combo', mode: 'plaza', title: 'Clean Flow', detail: 'Land a 1,500-point best combo in Sunset Plaza.', type: 'combo', goal: 1500, reward: 650 },
    { id: 'bowl_score', mode: 'bowl', title: 'Bowl Lines', detail: 'Bank 5,000 points in Apex Bowl Park.', type: 'score', goal: 5000, reward: 550 },
    { id: 'bowl_combo', mode: 'bowl', title: 'Deep End Master', detail: 'Land a 2,000-point best combo in Apex Bowl Park.', type: 'combo', goal: 2000, reward: 800 },
    { id: 'roof_score', mode: 'rooftop', title: 'Above the City', detail: 'Bank 4,000 points on Neon Rooftop.', type: 'score', goal: 4000, reward: 700 },
    { id: 'roof_combo', mode: 'rooftop', title: 'Rooftop Flow', detail: 'Land a 1,800-point best combo on Neon Rooftop.', type: 'combo', goal: 1800, reward: 850 }
  ];
  let activeMission = null, missionCompleteThisRun = false;
  let sessionDistance = 0, sessionRecorded = false;
  function getMissionForMode(mode) {
    return CAREER_MISSIONS.find(m => m.mode === mode && !career.missions.includes(m.id)) || null;
  }
  function updateCareerBoard() {
    const next = CAREER_MISSIONS.find(m => !career.missions.includes(m.id));
    const el = document.getElementById('career-next');
    if (el) el.textContent = next ? `NEXT: ${next.title} · ${next.detail}` : 'ALL CAREER MISSIONS COMPLETE · APEX LEGEND';
    const stats = document.getElementById('career-stats');
    if (stats) stats.textContent = `${career.xp.toLocaleString()} XP · ${career.missions.length}/${CAREER_MISSIONS.length} MISSIONS`;
  }
  function completeMission() {
    if (!activeMission || missionCompleteThisRun || career.missions.includes(activeMission.id)) return;
    missionCompleteThisRun = true;
    career.missions.push(activeMission.id); career.xp += activeMission.reward;
    saveProfile(); updateCareerBoard();
    showPop(`MISSION COMPLETE · +${activeMission.reward} XP`, '#86efac');
    const status = document.getElementById('hud-mission-status');
    if (status) status.textContent = `COMPLETE · +${activeMission.reward} XP`;
  }
  function updateMissionProgress() {
    if (!activeMission || missionCompleteThisRun || activeMission.type === 'place') return;
    const value = activeMission.type === 'score' ? p1.score : p1.bestCombo;
    const status = document.getElementById('hud-mission-status');
    if (status) status.textContent = `${Math.min(value, activeMission.goal).toLocaleString()} / ${activeMission.goal.toLocaleString()}`;
    if (value >= activeMission.goal) completeMission();
  }
  function saveProfile() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        coat: selectedCoat, deck: selectedDeck, difficulty: aiDiff,
        realism: realismLevel, camera: camPreset, audio: audioOn, bestRaceTime, career
      }));
    } catch (_) { /* Storage may be disabled or full; gameplay must continue. */ }
  }
  let raceTime = 0, physAcc = 0, lastSubsteps = 0;
  let photoYaw = 0.6, photoPitch = 0.25, photoDist = 6.2, dragging = false, lastMX = 0, lastMY = 0;

  const heroP1 = createCatRig(selectedCoat); scene.add(heroP1.root);
  const heroP2 = createCatRig('tuxedo'); heroP2.root.visible = false; scene.add(heroP2.root);
  let p1 = makeRider(0, 0), p2 = makeRider(2.5, 0);
  const bots = [];

  function spawnBots() {
    bots.forEach(b => scene.remove(b.rig.root)); bots.length = 0;
    const names = ['Mochi', 'Vesper', 'Rocco'];
    const coats = ['siamese', 'void', 'ginger'];
    for (let i = 0; i < 3; i++) {
      const rig = createCatRig(coats[i]); scene.add(rig.root);
      bots.push({ rig, name: names[i], x: -5 + i * 5, z: -2, speed: 18 + i * 1.4, vx: 0, vz: -18 });
    }
  }

  const keys = {}; const touch = { l: false, r: false };
  function showPop(txt, color = '#fde68a') {
    const el = document.createElement('div');
    el.className = 'trick-pop font-display text-xl sm:text-2xl font-bold';
    el.style.color = color; el.textContent = txt;
    document.getElementById('popup-layer').appendChild(el);
    setTimeout(() => el.remove(), 1050);
  }
  function doTrick(r, k) {
    if (r.onGround || r.bailTimer > 0) return;
    if (k === 'q' && r.flipX <= 0.1) { r.flipX = Math.PI * 2; r.combo += 280; r.mult += 0.5; r.tricks.push('Kickflip'); showPop('KICKFLIP!', '#fbbf24'); AudioEngine.flip(); }
    if (k === 'e' && r.shuvY <= 0.1) { r.shuvY = Math.PI * 2; r.combo += 420; r.mult += 0.75; r.tricks.push('360 Shuvit'); showPop('360 SHUVIT!', '#fb923c'); AudioEngine.flip(); }
    if (k === 'f' && r.backflip <= 0.1) { r.backflip = Math.PI * 2; r.combo += 750; r.mult += 1.0; r.tricks.push('Backflip Grab'); showPop('BACKFLIP GRAB!', '#fb7185'); AudioEngine.combo(); }
    if (k === 'g' && r.flipX <= 0.1 && r.shuvY <= 0.1) {
      r.flipX = Math.PI * 2; r.shuvY = Math.PI * 2;
      r.combo += 620; r.mult += 0.85; r.tricks.push('Hardflip');
      showPop('HARDFLIP!', '#a78bfa'); AudioEngine.combo();
    }
  }

  window.addEventListener('keydown', e => {
    if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    AudioEngine.unlock();
    if (keys[e.code]) return; keys[e.code] = true;
    if (appMode === 'playing') {
      if (e.code === 'Space') p1.jumpBuffer = CONFIG.JUMP_BUFFER;
      if (e.code === 'KeyQ') doTrick(p1, 'q');
      if (e.code === 'KeyE') doTrick(p1, 'e');
      if (e.code === 'KeyF') doTrick(p1, 'f');
      if (e.code === 'KeyG') doTrick(p1, 'g');
      if (selectedMode === 'split') {
        if (e.code === 'Enter' || e.code === 'Numpad0') p2.jumpBuffer = CONFIG.JUMP_BUFFER;
        if (e.code === 'KeyJ') doTrick(p2, 'q');
        if (e.code === 'KeyK') doTrick(p2, 'e');
        if (e.code === 'KeyL') doTrick(p2, 'f');
        if (e.code === 'KeyU') doTrick(p2, 'g');
      }
      if (e.code === 'KeyC') cycleCam();
      if (e.code === 'KeyP') togglePhoto();
      if (e.code === 'KeyH') toggleDebug();
      if (e.code === 'KeyR') resetRiders();
      if (e.code === 'Escape') togglePause();
    } else if (e.code === 'KeyH') { toggleDebug(); }
    else if (appMode === 'photo' && (e.code === 'KeyP' || e.code === 'Escape')) { togglePhoto(); }
    else if (appMode === 'paused' && e.code === 'Escape') { togglePause(); }
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
    if (appMode === 'playing') {
      if (e.code === 'Space' && p1.charging) { p1.jumpBuffer = CONFIG.JUMP_BUFFER; }
      if (selectedMode === 'split' && (e.code === 'Enter' || e.code === 'Numpad0') && p2.charging) { p2.jumpBuffer = CONFIG.JUMP_BUFFER; }
    }
  });

  // Photo orbit mouse drag
  window.addEventListener('mousedown', e => { if (appMode === 'photo') { dragging = true; lastMX = e.clientX; lastMY = e.clientY; } });
  window.addEventListener('mouseup', () => dragging = false);
  window.addEventListener('mousemove', e => {
    if (!dragging || appMode !== 'photo') return;
    photoYaw -= (e.clientX - lastMX) * 0.008;
    photoPitch = Math.max(0.05, Math.min(1.2, photoPitch + (e.clientY - lastMY) * 0.006));
    lastMX = e.clientX; lastMY = e.clientY;
  });
  window.addEventListener('wheel', e => { if (appMode === 'photo') photoDist = Math.max(2.5, Math.min(16, photoDist + e.deltaY * 0.008)); });

  // ==================== UI & REALISM ====================
  function setRealism(lvl) {
    realismLevel = Math.max(0, Math.min(6, Number(lvl) || 0));
    saveProfile();
    document.getElementById('realism-label').textContent = CONFIG.REALISM_NAMES[lvl];
    renderer.shadowMap.enabled = lvl >= 1; sunLight.castShadow = lvl >= 1;
    skyDome.visible = lvl >= 2; scene.fog.density = lvl >= 2 ? 0.0045 : 0;
    [heroP1, heroP2, ...bots.map(b => b.rig)].forEach(rg => rg.shells.forEach(s => { s.visible = lvl >= 3; }));
    worldGroup.traverse(o => { if (o.userData && o.userData.isPuddle) o.visible = lvl >= 4; });
    document.getElementById('cinema-overlay').classList.toggle('active', lvl >= 6);
  }
  function toggleDebug() {
    debugOn = !debugOn;
    debugGroup.visible = debugOn;
    document.getElementById('debug-telemetry').classList.toggle('hidden', !debugOn);
    document.getElementById('debug-btn-txt').textContent = `Hitbox Debug (H): ${debugOn ? 'ON' : 'OFF'}`;
  }
  function cycleCam() {
    const o = ['chase', 'low', 'vx1000', 'wide'];
    camPreset = o[(o.indexOf(camPreset) + 1) % o.length];
    document.querySelectorAll('.cam-btn').forEach(b => b.classList.toggle('active', b.dataset.cam === camPreset));
    document.getElementById('hud-cam-name').textContent = camPreset.toUpperCase();
    document.getElementById('vx-overlay').classList.toggle('active', camPreset === 'vx1000' && appMode === 'playing');
    saveProfile();
  }
  function togglePhoto() {
    if (appMode === 'playing') {
      appMode = 'photo';
      document.getElementById('photo-bar').classList.remove('hidden');
      document.getElementById('hud-overlay').classList.add('hidden');
    } else if (appMode === 'photo') {
      appMode = 'playing';
      document.getElementById('photo-bar').classList.add('hidden');
      document.getElementById('hud-overlay').classList.remove('hidden');
    }
  }
  function resetRiders() {
    p1 = makeRider(selectedMode === 'split' ? -2.2 : 0, 0);
    p2 = makeRider(2.2, 0);
    document.getElementById('bail-banner').classList.add('hidden');
  }
  function startGame() {
    AudioEngine.unlock();
    appMode = 'playing'; raceTime = 0; sessionDistance = 0; sessionRecorded = false;
    activeMission = getMissionForMode(selectedMode); missionCompleteThisRun = false;
    buildWorld(selectedMode); resetRiders();
    const missionPanel = document.getElementById('hud-mission');
    missionPanel.classList.toggle('hidden', !activeMission);
    if (activeMission) {
      document.getElementById('hud-mission-title').textContent = activeMission.title;
      document.getElementById('hud-mission-detail').textContent = activeMission.detail;
      document.getElementById('hud-mission-status').textContent = activeMission.type === 'place' ? 'TOP 2 REQUIRED' : `0 / ${activeMission.goal.toLocaleString()}`;
    }
    heroP2.root.visible = selectedMode === 'split';
    document.getElementById('split-divider').style.display = selectedMode === 'split' ? 'block' : 'none';
    document.getElementById('hud-race-bar').classList.toggle('hidden', selectedMode !== 'race');
    document.getElementById('hud-p2-card').classList.toggle('hidden', selectedMode !== 'split');
    document.getElementById('hud-p1-tag').classList.toggle('hidden', selectedMode !== 'split');
    document.getElementById('touch-pad').classList.remove('hidden'); document.getElementById('touch-pad').classList.add('flex');
    if (selectedMode === 'race') spawnBots(); else { bots.forEach(b => scene.remove(b.rig.root)); bots.length = 0; }
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('cust-drawer').classList.add('hidden');
    document.getElementById('hud-overlay').classList.remove('hidden');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-overlay').classList.remove('flex');
    document.getElementById('vx-overlay').classList.toggle('active', camPreset === 'vx1000');
  }
  function togglePause() {
    if (appMode === 'playing') {
      appMode = 'paused';
      document.getElementById('modal-kicker').textContent = 'PAUSED';
      document.getElementById('modal-title').textContent = 'SUNSET BREAK';
      document.getElementById('modal-standings').classList.add('hidden');
      document.getElementById('btn-modal-primary').textContent = 'RESUME';
      document.getElementById('modal-overlay').classList.remove('hidden');
      document.getElementById('modal-overlay').classList.add('flex');
    } else if (appMode === 'paused') {
      appMode = 'playing';
      document.getElementById('modal-overlay').classList.add('hidden');
      document.getElementById('modal-overlay').classList.remove('flex');
    }
  }
  function returnMenu() {
    if (!sessionRecorded && selectedMode !== 'race') {
      career.score += p1.score; career.distance += sessionDistance;
      career.bestCombo = Math.max(career.bestCombo, p1.bestCombo);
      sessionRecorded = true; saveProfile(); updateCareerBoard();
    }
    appMode = 'start'; buildWorld('plaza'); resetRiders(); heroP2.root.visible = false;
    bots.forEach(b => scene.remove(b.rig.root)); bots.length = 0;
    document.getElementById('split-divider').style.display = 'none';
    document.getElementById('hud-overlay').classList.add('hidden');
    document.getElementById('photo-bar').classList.add('hidden');
    document.getElementById('vx-overlay').classList.remove('active');
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-overlay').classList.remove('flex');
    document.getElementById('touch-pad').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
  }
  function showFinish() {
    appMode = 'finish'; AudioEngine.fanfare();
    career.races += 1; career.distance += sessionDistance; career.score += p1.score; career.bestCombo = Math.max(career.bestCombo, p1.bestCombo); sessionRecorded = true; saveProfile(); updateCareerBoard();
    if (raceTime > 0 && (!bestRaceTime || raceTime < bestRaceTime)) { bestRaceTime = raceTime; saveProfile(); }
    const list = [{ name: 'YOU', dist: -p1.z, me: true }, ...bots.map(b => ({ name: b.name, dist: -b.z, me: false }))].sort((a, b) => b.dist - a.dist);
    const playerPlace = list.findIndex(r => r.me) + 1;
    if (activeMission?.type === 'place' && playerPlace <= activeMission.goal) completeMission();
    const st = document.getElementById('modal-standings');
    st.innerHTML = list.map((r, i) => `<div class="flex justify-between px-3 py-2 rounded-lg text-xs font-bold ${r.me ? 'bg-amber-400/25 border border-amber-400' : 'bg-white/5'}"><span>#${i + 1} · ${r.name}</span><span>${Math.min(CONFIG.RACE_LENGTH, Math.round(r.dist))}m</span></div>`).join('');
    st.classList.remove('hidden');
    const recordLabel = bestRaceTime ? ` · PERSONAL BEST ${bestRaceTime.toFixed(1)}s` : '';
    document.getElementById('modal-kicker').textContent = `RACE COMPLETE · ${raceTime.toFixed(1)}s${recordLabel} · CAREER ${career.races} RACES / ${career.score.toLocaleString()} PTS`;
    document.getElementById('modal-title').textContent = list[0].me ? '1ST PLACE!' : 'FINISH!';
    document.getElementById('btn-modal-primary').textContent = 'REMATCH';
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.getElementById('modal-overlay').classList.add('flex');
  }

  // Bind UI
  updateCareerBoard();
  const cg = document.getElementById('coat-grid');
  CONFIG.COATS.forEach(c => {
    const b = document.createElement('button');
    b.className = `pill rounded-lg px-2 py-1.5 text-[11px] font-bold flex items-center gap-2 ${c.id === selectedCoat ? 'active' : ''}`;
    b.innerHTML = `<span class="w-3 h-3 rounded-full shrink-0" style="background:${c.swatch}"></span>${c.name}`;
    b.addEventListener('click', () => {
      selectedCoat = c.id; heroP1.setCoat(c.id); saveProfile();
      cg.querySelectorAll('button').forEach(x => x.classList.remove('active')); b.classList.add('active');
    });
    cg.appendChild(b);
  });
  document.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => {
    selectedMode = b.dataset.mode;
    document.querySelectorAll('.mode-btn').forEach(x => x.classList.toggle('active', x === b));
    document.getElementById('p2-note').classList.toggle('hidden', selectedMode !== 'split');
  }));
  document.querySelectorAll('.deck-btn').forEach(b => b.addEventListener('click', () => {
    selectedDeck = b.dataset.deck; heroP1.setDeck(selectedDeck); saveProfile();
    document.querySelectorAll('.deck-btn').forEach(x => x.classList.toggle('active', x === b));
  }));
  document.getElementById('btn-fresh-deck').addEventListener('click', () => { heroP1.setDeck(selectedDeck); showPop('FRESH DECK!', '#fde68a'); });
  document.querySelectorAll('.diff-btn').forEach(b => b.addEventListener('click', () => {
    aiDiff = b.dataset.diff; saveProfile(); document.querySelectorAll('.diff-btn').forEach(x => x.classList.toggle('active', x === b));
  }));
  document.querySelectorAll('.cam-btn').forEach(b => b.addEventListener('click', () => {
    camPreset = b.dataset.cam;
    document.querySelectorAll('.cam-btn').forEach(x => x.classList.toggle('active', x === b));
    document.getElementById('hud-cam-name').textContent = camPreset.toUpperCase();
    document.getElementById('vx-overlay').classList.toggle('active', camPreset === 'vx1000' && appMode === 'playing');
    saveProfile();
  }));
  document.getElementById('realism-slider').addEventListener('input', e => setRealism(parseInt(e.target.value, 10)));
  document.getElementById('btn-cust-open').addEventListener('click', () => document.getElementById('cust-drawer').classList.toggle('hidden'));
  document.getElementById('btn-cust-close').addEventListener('click', () => document.getElementById('cust-drawer').classList.add('hidden'));
  document.getElementById('btn-debug-toggle').addEventListener('click', toggleDebug);
  document.getElementById('btn-audio-toggle').addEventListener('click', () => {
    audioOn = !audioOn; AudioEngine.setEnabled(audioOn); saveProfile();
    document.getElementById('audio-ico').textContent = audioOn ? '🔊' : '🔇';
    document.getElementById('audio-txt').textContent = `Audio SFX: ${audioOn ? 'ON' : 'OFF'}`;
  });
  document.getElementById('btn-play').addEventListener('click', startGame);
  document.getElementById('btn-hud-cam').addEventListener('click', cycleCam);
  document.getElementById('btn-hud-photo').addEventListener('click', togglePhoto);
  document.getElementById('btn-hud-reset').addEventListener('click', resetRiders);
  document.getElementById('btn-hud-pause').addEventListener('click', togglePause);
  document.getElementById('btn-photo-exit').addEventListener('click', togglePhoto);
  document.getElementById('btn-shot-dl').addEventListener('click', () => {
    const a = document.createElement('a'); a.download = 'skate-cats-apex.png'; a.href = renderer.domElement.toDataURL('image/png'); a.click();
  });
  document.getElementById('btn-modal-primary').addEventListener('click', () => appMode === 'finish' ? startGame() : togglePause());
  document.getElementById('btn-modal-menu').addEventListener('click', returnMenu);

  const hold = (id, fn) => { const el = document.getElementById(id); if (!el) return; el.addEventListener('touchstart', e => { e.preventDefault(); fn(true); }, { passive: false }); const release = e => { e.preventDefault(); fn(false); }; el.addEventListener('touchend', release, { passive: false }); el.addEventListener('touchcancel', release, { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault()); };
  hold('tc-l', v => touch.l = v); hold('tc-r', v => touch.r = v);
  hold('tc-q', v => { if (v) doTrick(p1, 'q'); }); hold('tc-e', v => { if (v) doTrick(p1, 'e'); });
  hold('tc-ollie', v => { if (v) p1.jumpBuffer = CONFIG.JUMP_BUFFER; });

  // Restore the selected settings in the controls on every visit.
  cg.querySelectorAll('button').forEach((b, i) => b.classList.toggle('active', CONFIG.COATS[i].id === selectedCoat));
  document.querySelectorAll('.deck-btn').forEach(b => b.classList.toggle('active', b.dataset.deck === selectedDeck));
  document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b.dataset.diff === aiDiff));
  document.querySelectorAll('.cam-btn').forEach(b => b.classList.toggle('active', b.dataset.cam === camPreset));
  document.getElementById('hud-cam-name').textContent = camPreset.toUpperCase();
  document.getElementById('realism-slider').value = String(realismLevel);
  document.getElementById('audio-ico').textContent = audioOn ? '🔊' : '🔇';
  document.getElementById('audio-txt').textContent = `Audio SFX: ${audioOn ? 'ON' : 'OFF'}`;
  AudioEngine.setEnabled(audioOn);

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    const aspect = window.innerWidth / window.innerHeight;
    camP1.aspect = aspect; camP1.updateProjectionMatrix();
    camP2.aspect = aspect; camP2.updateProjectionMatrix();
  });

  // Clear held controls when focus is lost; pause if the tab is backgrounded.
  const clearHeldInputs = () => {
    Object.keys(keys).forEach(code => { keys[code] = false; });
    touch.l = false; touch.r = false;
  };
  window.addEventListener('blur', clearHeldInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearHeldInputs();
      if (appMode === 'playing') togglePause();
    }
  });

  // ==================== CAMERA COLLISION SWEEP ====================
  const cameraTarget = new THREE.Vector3();
  const cameraLookTarget = new THREE.Vector3();
  function positionCam(cam, r, aspect, dt = 1 / 60) {
    cam.aspect = aspect;
    const fx = -Math.sin(r.yaw), fz = -Math.cos(r.yaw);
    const sp = Math.hypot(r.vx, r.vz);
    if (camPreset === 'vx1000') {
      cam.fov = 94; cameraTarget.set(r.x - fx * 3.8, r.y + 1.15, r.z - fz * 3.8);
    } else if (camPreset === 'low') {
      cam.fov = 72; cameraTarget.set(r.x - fx * 3.9 + fz * 1.1, r.y + 0.72, r.z - fz * 3.9 - fx * 1.1);
    } else if (camPreset === 'wide') {
      cam.fov = 58; cameraTarget.set(r.x - fx * 12, r.y + 6.5, r.z - fz * 12);
    } else {
      cam.fov = 62 + Math.min(12, sp * 0.36);
      cameraTarget.set(r.x - fx * 6.8, r.y + 2.95, r.z - fz * 6.8);
    }
    // Keep camera strictly inside perimeter & out of solid boxes
    for (const b of Registry.boxes) {
      if (cam.position.x > b.minX - 0.3 && cam.position.x < b.maxX + 0.3 &&
          cam.position.y > b.minY && cam.position.y < b.maxY + 0.3 &&
          cam.position.z > b.minZ - 0.3 && cam.position.z < b.maxZ + 0.3) {
        cameraTarget.lerp(new THREE.Vector3(r.x, r.y + 2.2, r.z), 0.55);
      }
    }
    const damping = 1 - Math.exp(-Math.max(0, dt) * 9.5);
    cam.position.lerp(cameraTarget, damping);
    cameraLookTarget.set(r.x + fx * 4.5, r.y + 1.05, r.z + fz * 4.5);
    cam.lookAt(cameraLookTarget);
    cam.updateProjectionMatrix();
  }

  // ==================== MAIN LOOP ====================
  buildWorld('plaza');
  setRealism(realismLevel);
  let last = performance.now();
  let perfUiTimer = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const frameDt = Math.min(CONFIG.MAX_FRAME_DT, (now - last) / 1000);
    last = now;
    APEX_PERF.update(frameDt);
    perfUiTimer += frameDt;
    if (perfUiTimer >= 0.5) { document.getElementById('apex-performance').textContent = `APEX · ${Math.round(APEX_PERF.fps)} FPS · ${Math.round(APEX_PERF.scale * 100)}% RES`; perfUiTimer = 0; }
    const t = now * 0.001;

    if (appMode === 'start') {
      heroP1.root.position.set(2.0, Math.sin(t * 2) * 0.025, 0);
      heroP1.root.rotation.y += frameDt * 0.45;
      heroP1.tail.rotation.z = Math.sin(t * 3.8) * 0.35;
      camP1.fov = 52; camP1.position.set(0.4, 2.0, 6.8); camP1.lookAt(0.5, 1.05, 0); camP1.updateProjectionMatrix();
      renderer.setScissorTest(false); renderer.setViewport(0, 0, window.innerWidth, window.innerHeight); renderer.render(scene, camP1);
      return;
    }

    if (appMode === 'photo') {
      const tx = p1.x + Math.sin(photoYaw) * Math.cos(photoPitch) * photoDist;
      const ty = p1.y + 1.1 + Math.sin(photoPitch) * photoDist;
      const tz = p1.z + Math.cos(photoYaw) * Math.cos(photoPitch) * photoDist;
      camP1.fov = 50; camP1.position.set(tx, ty, tz); camP1.lookAt(p1.x, p1.y + 1.0, p1.z); camP1.updateProjectionMatrix();
      renderer.render(scene, camP1);
      return;
    }

    if (appMode === 'playing') {
      const p1In = {
        fwd: keys['KeyW'] || (selectedMode !== 'split' && keys['ArrowUp']),
        back: keys['KeyS'] || (selectedMode !== 'split' && keys['ArrowDown']),
        left: keys['KeyA'] || (selectedMode !== 'split' && keys['ArrowLeft']) || touch.l,
        right: keys['KeyD'] || (selectedMode !== 'split' && keys['ArrowRight']) || touch.r,
        ollieHold: keys['Space'], tuck: keys['ShiftLeft'] || keys['ShiftRight'],
        man: keys['KeyZ'], nose: keys['KeyX']
      };
      const p2In = {
        fwd: keys['ArrowUp'], back: keys['ArrowDown'], left: keys['ArrowLeft'], right: keys['ArrowRight'],
        ollieHold: keys['Enter'] || keys['Numpad0'], tuck: keys['ShiftRight'], man: false, nose: false
      };

      // Fixed 120Hz Sub-Stepped Physics
      // Bound catch-up work after a stalled frame. Never carry an unbounded backlog
      // into later frames, which can make controls feel delayed after tab switches.
      physAcc = Math.min(physAcc + frameDt, CONFIG.FIXED_DT * 8);
      lastSubsteps = 0;
      while (physAcc >= CONFIG.FIXED_DT && lastSubsteps < 8) {
        stepRider(p1, heroP1, p1In, CONFIG.FIXED_DT);
        if (selectedMode === 'split') {
          stepRider(p2, heroP2, p2In, CONFIG.FIXED_DT);
          // Solid P1 vs P2 elastic cat bump
          const dx = p2.x - p1.x, dz = p2.z - p1.z, d = Math.hypot(dx, dz), minD = CONFIG.CAP_RADIUS * 2.1;
          if (d < minD && d > 0.001) {
            const nx = dx / d, nz = dz / d, push = (minD - d) * 0.5;
            p1.x -= nx * push; p1.z -= nz * push; p2.x += nx * push; p2.z += nz * push;
          }
        }
        physAcc -= CONFIG.FIXED_DT; lastSubsteps++;
      }

      syncRig(p1, heroP1, p1In, frameDt);
      if (selectedMode === 'split') syncRig(p2, heroP2, p2In, frameDt);

      // Update sun shadow target to follow P1
      sunLight.position.set(p1.x + 36, 42, p1.z - 38);
      sunLight.target.position.set(p1.x, 0, p1.z);

      const sp1 = Math.hypot(p1.vx, p1.vz);
      sessionDistance += sp1 * frameDt;
      AudioEngine.updateLoops(sp1 / 28, p1.onGround, p1.grinding, p1.sliding, p1.balance);
      document.getElementById('speed-lines').style.opacity = sp1 > 22 ? String(Math.min(0.75, (sp1 - 22) / 10)) : '0';

      // Bots & Solid Player-to-Bot Bumping
      if (selectedMode === 'race') {
        raceTime += frameDt;
        const dm = aiDiff === 'chill' ? 0.78 : aiDiff === 'apex' ? 1.14 : 0.96;
        bots.forEach(b => {
          // Lane-aware bot steering: opponents weave toward open space and avoid the walls.
          const desiredLane = Math.sin(t * (0.72 + b.speed * 0.008) + b.x * 0.31) * 7.2;
          const laneError = desiredLane - b.x;
          b.vx = THREE.MathUtils.damp(b.vx || 0, laneError * 1.35, 2.4, frameDt);
          b.x = THREE.MathUtils.clamp(b.x + b.vx * frameDt, -10.4, 10.4);
          const pace = b.speed * dm * (1 + Math.min(0.08, Math.abs(laneError) * 0.004));
          b.z -= pace * frameDt;
          b.rig.root.position.set(b.x, 0, b.z);
          b.rig.root.rotation.y = Math.atan2(-b.vx, -pace) * 0.22;
          b.rig.tail.rotation.z = Math.sin(t * 7 + b.x) * 0.35;
          const dx = p1.x - b.x, dz = p1.z - b.z, d = Math.hypot(dx, dz), minD = CONFIG.CAP_RADIUS * 2.1;
          if (d < minD && d > 0.001 && p1.y < 1.3) {
            const nx = dx / d, nz = dz / d, push = minD - d;
            p1.x += nx * push; p1.z += nz * push; p1.vx += nx * 3.5; p1.vz += nz * 3.5; AudioEngine.scrape();
          }
        });
        const dist = Math.max(0, Math.min(CONFIG.RACE_LENGTH, -p1.z));
        const sec = Math.min(5, Math.floor(dist / CONFIG.SECTOR_LEN));
        const place = 1 + bots.filter(b => -b.z > dist).length;
        document.getElementById('hud-place').textContent = `${['1ST','2ND','3RD','4TH'][place - 1]} / 4`;
        document.getElementById('hud-timer').textContent = `${Math.floor(raceTime / 60).toString().padStart(2,'0')}:${(raceTime % 60).toFixed(1).padStart(4,'0')}`;
        document.getElementById('hud-race-fill').style.width = `${(dist / CONFIG.RACE_LENGTH) * 100}%`;
        document.getElementById('hud-sector').textContent = `S${sec + 1} · ${Math.round(dist)}m / 1020m · ${CONFIG.SECTORS[sec]}`;
        if (dist >= CONFIG.RACE_LENGTH) showFinish();
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i]; pt.life -= frameDt; pt.v.y -= 14 * frameDt;
        pt.m.position.addScaledVector(pt.v, frameDt);
        if (pt.life <= 0) { scene.remove(pt.m); particles.splice(i, 1); }
      }

      // HUD
      document.getElementById('hud-score').textContent = p1.score.toLocaleString();
      updateMissionProgress();
      document.getElementById('hud-speed').textContent = Math.round(sp1 * 1.65);
      document.getElementById('hud-chain').textContent = p1.combo > 0 ? `${p1.tricks.slice(-3).join(' → ')}  x${p1.mult.toFixed(1)}` : '';
      if (selectedMode === 'split') document.getElementById('hud-p2-score').textContent = p2.score.toLocaleString();
      document.getElementById('charge-hud').classList.toggle('hidden', !p1.charging);
      document.getElementById('charge-fill').style.width = `${p1.charge * 100}%`;
      const showBal = p1.grinding || p1.manual !== 0;
      document.getElementById('balance-hud').classList.toggle('hidden', !showBal);
      if (showBal) {
        document.getElementById('balance-lbl').textContent = p1.grinding ? p1.grindName : (p1.manual > 0 ? 'MANUAL' : 'NOSE MANUAL');
        document.getElementById('balance-needle').style.left = `${50 + Math.max(-46, Math.min(46, p1.balance * 45))}%`;
      }
      if (debugOn) {
        document.getElementById('dbg-state').textContent = p1.bailTimer > 0 ? 'BAIL' : p1.grinding ? 'GRIND' : p1.manual !== 0 ? 'MANUAL' : p1.onGround ? 'GROUND' : 'AIR';
        document.getElementById('dbg-surf').textContent = p1.surfaceName;
        document.getElementById('dbg-pos').textContent = `${p1.x.toFixed(1)}, ${p1.y.toFixed(1)}, ${p1.z.toFixed(1)}`;
        document.getElementById('dbg-slope').textContent = `${p1.slopeAngle.toFixed(1)}°`;
        document.getElementById('dbg-vy').textContent = p1.vy.toFixed(1);
        document.getElementById('dbg-subs').textContent = lastSubsteps;
      }
    }

    // Render Single or Dual-Viewport Split-Screen
    if (selectedMode === 'split' && appMode === 'playing') {
      const w = window.innerWidth, h = window.innerHeight, hw = Math.floor(w / 2);
      renderer.setScissorTest(true);
      positionCam(camP1, p1, hw / h, frameDt); renderer.setViewport(0, 0, hw, h); renderer.setScissor(0, 0, hw, h); renderer.render(scene, camP1);
      positionCam(camP2, p2, hw / h, frameDt); renderer.setViewport(hw, 0, w - hw, h); renderer.setScissor(hw, 0, w - hw, h); renderer.render(scene, camP2);
      renderer.setScissorTest(false);
    } else {
      renderer.setScissorTest(false);
      positionCam(camP1, p1, window.innerWidth / window.innerHeight, frameDt);
      renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      renderer.render(scene, camP1);
    }
  }

  window.onload = () => requestAnimationFrame(loop);
})();

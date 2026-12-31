/* =====================================================================
   Саша & Соня — Interactive 3D Short Film
   Pure cinema mode · Song: Flëur — «Пожалуйста, будь моим смыслом»
   Articulated 2-bone Arm & Leg IK, realistic tucked-in bed physics,
   heart-eyes reaction, 2-stroke foot-drawn snow heart + snow puffs,
   live 3D dream-cloud bench hug, and colorful window fireworks finale!
   ===================================================================== */

(() => {
  'use strict';

  // ---------------- DOM References ----------------
  const canvas = document.getElementById('scene-canvas');
  const cameraFlashEl = document.getElementById('camera-flash');
  const introOverlay = document.getElementById('intro-overlay');
  const startBtn = document.getElementById('start-btn');
  const subtitleText = document.getElementById('subtitle-text');
  const comicBubble = document.getElementById('comic-bubble');
  const bubbleContent = document.getElementById('bubble-content');
  const finaleCard = document.getElementById('finale-card');
  const replayBtn = document.getElementById('replay-btn');
  const bgMusic = document.getElementById('bg-music');

  // ---------------- 6-Scene Film Timeline ----------------
  const SCENES = [
    { id: 'bedroom',     duration: 16.8 },
    { id: 'coding',      duration: 15.0 },
    { id: 'snow',        duration: 18.8 },
    { id: 'gifts',       duration: 13.0 },
    { id: 'sleep_dream', duration: 15.0 },
    { id: 'fireworks',   duration: 16.5 }
  ];
  const TOTAL_DURATION = SCENES.reduce((acc, s) => acc + s.duration, 0);

  // ---------------- Playback State ----------------
  let isStarted = false;
  let isPlaying = true;
  let elapsedTotal = 0;
  let currentSceneIdx = -1;
  let lastBeatKey = '';
  let lastTime = performance.now();

  // Smooth cinematic camera state (with organic spring damping + gentle breathing)
  const camPosCurr = new THREE.Vector3(1.5, 2.5, 1.0);
  const camLookCurr = new THREE.Vector3(1.6, 2.5, -2.3);
  const camPosGoal = new THREE.Vector3(1.5, 2.5, 1.0);
  const camLookGoal = new THREE.Vector3(1.6, 2.5, -2.3);
  let camSnapNext = true;

  // ---------------- Background Song («Будь моим смыслом») ----------------
  const Music = (() => {
    let targetVol = 0.78;
    let fadeVal = 0;

    if (bgMusic) {
      bgMusic.volume = 0;
    }

    function start() {
      if (!bgMusic) return;
      fadeVal = 0;
      bgMusic.currentTime = 0;
      bgMusic.volume = 0;
      bgMusic.play().catch(() => {});
    }

    function update(dt) {
      if (!bgMusic || !isStarted) return;
      if (isPlaying && fadeVal < targetVol) {
        fadeVal = Math.min(targetVol, fadeVal + dt * 0.65);
        bgMusic.volume = fadeVal;
      }
    }

    function togglePause(playing) {
      if (!bgMusic) return;
      if (playing) bgMusic.play().catch(() => {});
      else bgMusic.pause();
    }

    function stopImmediately() {
      if (!bgMusic) return;
      bgMusic.pause();
      fadeVal = 0;
    }

    // Stop music immediately when user leaves, switches tabs, locks phone, or closes the page
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopImmediately();
      } else if (isStarted && isPlaying) {
        bgMusic.play().catch(() => {});
      }
    });
    window.addEventListener('pagehide', stopImmediately);
    window.addEventListener('beforeunload', stopImmediately);
    window.addEventListener('freeze', stopImmediately);
    window.addEventListener('blur', stopImmediately);
    window.addEventListener('focus', () => {
      if (isStarted && isPlaying && !document.hidden) {
        bgMusic.play().catch(() => {});
      }
    });
    window.addEventListener('pageshow', (e) => {
      if (!e.persisted && isStarted && isPlaying && !document.hidden) {
        bgMusic.play().catch(() => {});
      }
    });

    return { start, update, togglePause, stopImmediately };
  })();

  function triggerCameraFlash() {
    cameraFlashEl.classList.add('flash-on');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        cameraFlashEl.classList.remove('flash-on');
      });
    });
  }

  // ---------------- Three.js Renderer & Scene ----------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#11182c');
  scene.fog = new THREE.FogExp2('#11182c', 0.022);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 120);
  camera.position.copy(camPosCurr);

  // Responsive FOV so portrait mobile phones keep the FULL scene comfortably in frame!
  function updateViewportSize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);
    camera.aspect = aspect;
    if (aspect < 1) {
      // Smoothly widen vertical FOV on narrow portrait phones (prevents side cropping!)
      const portraitFov = Math.min(72, Math.max(46, 42 / Math.pow(aspect, 0.68)));
      camera.fov = portraitFov;
    } else {
      camera.fov = 42;
    }
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  updateViewportSize();

  window.addEventListener('resize', updateViewportSize);
  window.addEventListener('orientationchange', () => setTimeout(updateViewportSize, 120));

  // ---------------- Procedural Textures ----------------
  function makeWoodTexture(base = '#9a6532', dark = '#6b411c', lines = 6) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    const step = 256 / lines;
    for (let i = 0; i < lines; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255,220,170,0.07)' : 'rgba(40,20,5,0.07)';
      g.fillRect(0, i * step, 256, step);
      g.fillStyle = dark;
      g.fillRect(0, i * step, 256, 3);
      for (let j = 0; j < 22; j++) {
        g.fillStyle = `rgba(60,30,10,${0.05 + Math.random() * 0.09})`;
        g.fillRect(Math.random() * 256, i * step + Math.random() * step, 30 + Math.random() * 70, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeFabricTexture(base = '#3567a8', weave = '#2a558c') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = weave;
    g.lineWidth = 2;
    for (let i = 0; i < 256; i += 16) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 256; i += 32) {
      g.fillRect(i, 0, 12, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeWallTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#c89b6e';
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 64) {
      g.fillStyle = x % 128 === 0 ? 'rgba(255,240,210,0.07)' : 'rgba(90,55,25,0.06)';
      g.fillRect(x, 0, 64, 256);
      g.fillStyle = '#a07246';
      g.fillRect(x, 0, 3, 256);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeNightBokehTexture(withRain = false) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 384;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#09112b');
    grad.addColorStop(0.65, '#15295a');
    grad.addColorStop(1, '#1d3670');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 384);

    for (let i = 0; i < 48; i++) {
      g.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.6})`;
      const s = 1 + Math.random() * 2;
      g.fillRect(Math.random() * 512, Math.random() * 200, s, s);
    }
    g.fillStyle = '#0c1530';
    for (let x = 0; x < 512; x += 38) {
      const h = 45 + ((x * 73) % 90);
      g.fillRect(x, 384 - h, 36, h);
    }
    [
      [85, 290, 14, 'rgba(255,255,255,0.88)'],
      [140, 260, 10, 'rgba(255,215,150,0.85)'],
      [250, 280, 18, 'rgba(255,248,225,0.8)'],
      [355, 245, 11, 'rgba(190,220,255,0.75)'],
      [420, 295, 16, 'rgba(255,205,130,0.85)'],
      [195, 315, 9, 'rgba(255,240,200,0.75)'],
      [310, 325, 12, 'rgba(255,255,255,0.7)']
    ].forEach(([x, y, r, col]) => {
      g.fillStyle = col;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(x - 36, y - 2, 72, 4);
    });
    if (withRain) {
      g.strokeStyle = 'rgba(180,215,255,0.38)';
      g.lineWidth = 2;
      for (let i = 0; i < 42; i++) {
        const rx = Math.random() * 512;
        const ry = Math.random() * 384;
        g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 8, ry + 34); g.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeCodeScreenTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 170;
    const g = c.getContext('2d');
    g.fillStyle = '#141826';
    g.fillRect(0, 0, 256, 170);
    g.fillStyle = '#1e2438';
    g.fillRect(0, 0, 42, 170);
    ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, i) => {
      g.fillStyle = col;
      g.beginPath(); g.arc(14 + i * 10, 10, 3, 0, Math.PI * 2); g.fill();
    });
    const colors = ['#ff7a92', '#ffd89b', '#7be0ff', '#a8ff78', '#c6a0ff', '#ffffff'];
    for (let row = 0; row < 12; row++) {
      const y = 26 + row * 11;
      const indent = (row % 3) * 10;
      g.fillStyle = colors[row % colors.length];
      g.fillRect(54 + indent, y, 28 + (row * 17) % 60, 5);
      g.fillStyle = colors[(row + 2) % colors.length];
      g.fillRect(54 + indent + 42 + (row * 11) % 30, y, 22 + (row * 13) % 45, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeLaptopBackTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 170;
    const g = c.getContext('2d');
    g.fillStyle = '#aeb3bc';
    g.fillRect(0, 0, 256, 170);
    g.fillStyle = '#f8f5ef';
    g.fillRect(98, 52, 60, 66);
    g.strokeStyle = '#d4c9bc';
    g.lineWidth = 3;
    g.strokeRect(98, 52, 60, 66);
    g.fillStyle = '#e86a42';
    g.beginPath();
    g.moveTo(128, 98);
    g.bezierCurveTo(106, 84, 106, 66, 120, 66);
    g.bezierCurveTo(125, 66, 128, 70, 128, 74);
    g.bezierCurveTo(128, 70, 131, 66, 136, 66);
    g.bezierCurveTo(150, 66, 150, 84, 128, 98);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeKeyboardTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#b4b9c2';
    g.fillRect(0, 0, 256, 128);
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 12; col++) {
        g.fillStyle = (r === 2 && col === 0) ? '#e87842' : '#20242f';
        g.fillRect(10 + col * 20, 12 + r * 20, 16, 15);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function drawCanvasHeart(g, cx, cy, size, fill, stroke) {
    g.save();
    g.translate(cx, cy);
    g.scale(size, size);
    g.beginPath();
    g.moveTo(0, 0.72);
    g.bezierCurveTo(-1.15, 0.05, -1.15, -0.82, -0.48, -0.82);
    g.bezierCurveTo(-0.18, -0.82, 0, -0.58, 0, -0.35);
    g.bezierCurveTo(0, -0.58, 0.18, -0.82, 0.48, -0.82);
    g.bezierCurveTo(1.15, -0.82, 1.15, 0.05, 0, 0.72);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 0.09;
      g.stroke();
    }
    // Glossy sparkle highlight
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath();
    g.arc(-0.42, -0.38, 0.14, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function makeFaceTexture(mood = 'neutral', isGirl = false) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = isGirl ? '#f8d2b4' : '#edc29c';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(180,115,70,0.12)';
    g.fillRect(0, 224, 256, 32);

    if (!isGirl) {
      g.fillStyle = '#c59975';
      g.fillRect(28, 168, 200, 64);
      g.fillStyle = '#734b2e';
      g.fillRect(92, 164, 72, 12);
      g.fillRect(88, 176, 14, 34);
      g.fillRect(154, 176, 14, 34);
      g.fillRect(102, 204, 52, 14);
    }

    if (isGirl || mood === 'smile' || mood === 'happy' || mood === 'sleep' || mood === 'heart_eyes') {
      g.fillStyle = mood === 'heart_eyes'
        ? 'rgba(255,88,128,0.46)'
        : (isGirl ? 'rgba(255,115,145,0.42)' : 'rgba(255,120,130,0.28)');
      g.fillRect(22, 142, 46, 24);
      g.fillRect(188, 142, 46, 24);
    }

    // Eyebrows
    g.fillStyle = isGirl ? '#5b3926' : '#5e3c22';
    const browY = (mood === 'happy' || mood === 'smile' || mood === 'heart_eyes') ? 60 : 74;
    g.fillRect(46, browY, 54, 13);
    g.fillRect(156, browY, 54, 13);

    // Eyes
    if (mood === 'heart_eyes') {
      // Big adorable glowing heart eyes (😍)!
      drawCanvasHeart(g, 73, 114, 32, '#ff3568', '#a8133b');
      drawCanvasHeart(g, 183, 114, 32, '#ff3568', '#a8133b');
    } else if (mood === 'sleep' || mood === 'blink') {
      g.fillStyle = '#2d221c';
      g.fillRect(50, 118, 48, 9);
      g.fillRect(46, 112, 10, 8);
      g.fillRect(92, 112, 10, 8);

      g.fillRect(158, 118, 48, 9);
      g.fillRect(154, 112, 10, 8);
      g.fillRect(200, 112, 10, 8);
    } else if (mood === 'happy') {
      g.fillStyle = '#2d221c';
      g.fillRect(52, 106, 42, 10);
      g.fillRect(44, 114, 12, 10);
      g.fillRect(90, 114, 12, 10);

      g.fillRect(162, 106, 42, 10);
      g.fillRect(154, 114, 12, 10);
      g.fillRect(200, 114, 12, 10);
    } else {
      g.fillStyle = '#ffffff';
      g.fillRect(48, 98, 50, 38);
      g.fillRect(158, 98, 50, 38);
      g.fillStyle = isGirl ? '#4a3529' : '#356bb8';
      g.fillRect(68, 102, 24, 30);
      g.fillRect(178, 102, 24, 30);
      g.fillStyle = '#151926';
      g.fillRect(76, 110, 12, 14);
      g.fillRect(186, 110, 12, 14);
      g.fillStyle = '#ffffff';
      g.fillRect(72, 104, 6, 6);
      g.fillRect(182, 104, 6, 6);
      if (isGirl) {
        g.fillStyle = '#2a1c15';
        g.fillRect(42, 92, 58, 8);
        g.fillRect(156, 92, 58, 8);
      }
    }

    // Nose
    g.fillStyle = isGirl ? '#dfa886' : '#d49d78';
    g.fillRect(116, 134, 24, 18);

    // Mouth
    if (mood === 'smile' || mood === 'happy' || mood === 'heart_eyes') {
      g.fillStyle = '#4e271b';
      g.fillRect(90, 173, 76, 25);
      g.fillStyle = '#ffffff';
      g.fillRect(96, 175, 64, 10);
      g.fillStyle = '#f07184';
      g.fillRect(106, 188, 44, 8);
    } else if (mood === 'sleep') {
      g.fillStyle = '#5c3123';
      g.fillRect(106, 180, 44, 8);
      g.fillRect(146, 174, 8, 8);
    } else if (mood === 'focused') {
      g.fillStyle = '#5c3123';
      g.fillRect(106, 178, 44, 10);
    } else {
      g.fillStyle = '#5c3123';
      g.fillRect(102, 178, 52, 8);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Shared textures & materials
  const texWoodDesk = makeWoodTexture('#9a612c', '#633a16', 6);
  const texWoodWall = makeWallTexture();
  const texDuvet = makeFabricTexture('#335e9c', '#294c80');
  const texRug = makeFabricTexture('#9e524e', '#7f3c39');
  const texNightRain = makeNightBokehTexture(true);
  const texNightBokeh = makeNightBokehTexture(false);
  const texCode = makeCodeScreenTexture();
  const texLaptopBack = makeLaptopBackTexture();
  const texKeyboard = makeKeyboardTexture();

  const facesSasha = {
    neutral:    makeFaceTexture('neutral', false),
    blink:      makeFaceTexture('blink', false),
    focused:    makeFaceTexture('focused', false),
    smile:      makeFaceTexture('smile', false),
    happy:      makeFaceTexture('happy', false),
    heart_eyes: makeFaceTexture('heart_eyes', false),
    sleep:      makeFaceTexture('sleep', false)
  };
  const facesSonya = {
    smile: makeFaceTexture('smile', true),
    happy: makeFaceTexture('happy', true)
  };

  function mat(color, rough = 0.5, metal = 0.08, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  }

  function box(w, h, d, material, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }

  function createHeart3D(color = '#ff5e82', scale = 1) {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.35);
    shape.bezierCurveTo(-0.55, 0.02, -0.52, 0.52, -0.22, 0.52);
    shape.bezierCurveTo(-0.08, 0.52, 0, 0.4, 0, 0.3);
    shape.bezierCurveTo(0, 0.4, 0.08, 0.52, 0.22, 0.52);
    shape.bezierCurveTo(0.52, 0.52, 0.55, 0.02, 0, -0.35);
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2
    });
    geom.center();
    const mesh = new THREE.Mesh(geom, mat(color, 0.3, 0.15, { emissive: color, emissiveIntensity: 0.35 }));
    mesh.scale.setScalar(scale);
    return mesh;
  }

  // Soft additive light cone for realistic warm lamp atmosphere
  function createLightCone(topR, botR, height, color = '#ffcf86', opacity = 0.11) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(topR, botR, height, 18, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    return mesh;
  }

  // ---------------- High-Res Live 3D Smartphone ----------------
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function wrapLines(g, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let curr = '';
    for (const w of words) {
      const test = curr ? curr + ' ' + w : w;
      if (g.measureText(test).width > maxW && curr) {
        lines.push(curr); curr = w;
      } else { curr = test; }
    }
    if (curr) lines.push(curr);
    return lines;
  }

  function createSmartPhone3D(scale = 1) {
    const group = new THREE.Group();
    const W = 0.28 * scale;
    const H = 0.54 * scale;
    const D = 0.032 * scale;
    group.userData.halfW = W / 2;
    group.userData.halfH = H / 2;

    const frame = box(W, H, D, mat('#1b202d', 0.25, 0.72));
    const camBump = box(W * 0.34, H * 0.16, 0.012 * scale, mat('#11141e', 0.2, 0.8), false, false);
    camBump.position.set(-W * 0.24, H * 0.34, -D * 0.55);
    frame.add(camBump);
    group.add(frame);

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 440;
    screenCanvas.height = 840;
    const ctx = screenCanvas.getContext('2d');
    const screenTex = new THREE.CanvasTexture(screenCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = maxAniso;

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(W * 0.9, H * 0.93),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screenMesh.position.z = D * 0.52;
    group.add(screenMesh);

    function drawStatusBar(timeStr = '22:14') {
      ctx.fillStyle = '#0e111b';
      roundRect(ctx, 150, 14, 140, 30, 15);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 20px Montserrat, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(timeStr, 26, 37);
      ctx.textAlign = 'right';
      ctx.fillText('5G  100%', 414, 37);
    }

    function drawKeyboard(highlightIdx = -1) {
      ctx.fillStyle = '#181e2e';
      ctx.fillRect(0, 610, 440, 230);
      const rows = [
        ['Й','Ц','У','К','Е','Н','Г','Ш','Щ','З'],
        ['Ф','Ы','В','А','П','Р','О','Л','Д'],
        ['Я','Ч','С','М','И','Т','Ь','Б','Ю']
      ];
      let keyId = 0;
      rows.forEach((row, r) => {
        const kw = 38, gap = 5;
        const totalW = row.length * (kw + gap) - gap;
        const startX = (440 - totalW) / 2;
        const y = 626 + r * 52;
        row.forEach((ch, c) => {
          ctx.fillStyle = (keyId === highlightIdx) ? '#ff6b8b' : '#2d354d';
          roundRect(ctx, startX + c * (kw + gap), y, kw, 42, 8);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '700 18px Nunito, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ch, startX + c * (kw + gap) + kw / 2, y + 27);
          keyId++;
        });
      });
      ctx.fillStyle = '#2d354d';
      roundRect(ctx, 88, 784, 210, 40, 10); ctx.fill();
      ctx.fillStyle = '#ff5c82';
      roundRect(ctx, 310, 784, 108, 40, 10); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 17px Montserrat, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Отпр.', 364, 810);
    }

    function drawChatHeader(status = 'в сети') {
      ctx.fillStyle = '#192138';
      ctx.fillRect(0, 0, 440, 118);
      drawStatusBar('23:59');
      const avGrad = ctx.createLinearGradient(24, 58, 78, 110);
      avGrad.addColorStop(0, '#ff9ebb');
      avGrad.addColorStop(1, '#ff4f78');
      ctx.fillStyle = avGrad;
      ctx.beginPath(); ctx.arc(52, 84, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 22px Montserrat, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('С', 52, 92);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff';
      ctx.font = '800 24px Montserrat, sans-serif';
      ctx.fillText('Соня ♥', 90, 81);
      ctx.fillStyle = '#79e6bc';
      ctx.font = '700 17px Nunito, sans-serif';
      ctx.fillText(status, 90, 104);
    }

    function drawBubble(text, isOut, y, checks = true) {
      ctx.font = '700 22px Nunito, sans-serif';
      const lines = wrapLines(ctx, text, 280);
      let maxW = 0;
      lines.forEach(l => { maxW = Math.max(maxW, ctx.measureText(l).width); });
      const bw = Math.max(110, maxW + 44);
      const bh = lines.length * 30 + 26;
      const bx = isOut ? 420 - bw : 20;

      ctx.fillStyle = isOut ? '#f2557c' : '#25304d';
      roundRect(ctx, bx, y, bw, bh, 20);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      lines.forEach((l, i) => ctx.fillText(l, bx + 18, y + 32 + i * 30));
      if (isOut && checks) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 15px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('✓✓', bx + bw - 12, y + bh - 8);
      }
      return y + bh + 14;
    }

    function render(mode, p = {}) {
      ctx.clearRect(0, 0, 440, 840);
      if (mode === 'reels' || mode === 'reels_notif') {
        const t = p.t || 0;
        const grad = ctx.createLinearGradient(0, 0, 440, 840);
        grad.addColorStop(0, `hsl(${(t * 28 + 210) % 360}, 62%, 34%)`);
        grad.addColorStop(1, `hsl(${(t * 28 + 280) % 360}, 58%, 18%)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 440, 840);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        for (let i = 0; i < 4; i++) {
          const ry = ((t * 140 + i * 210) % 860) - 80;
          roundRect(ctx, 40, ry, 280, 120, 24);
          ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.font = '700 32px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('♡', 392, 520);
        ctx.fillText('💬', 392, 595);
        ctx.fillText('➤', 392, 668);
        ctx.font = '700 20px Montserrat, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Reels', 28, 92);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = '600 18px Nunito, sans-serif';
        ctx.fillText('@random_video · вечерние рилсы', 26, 775);
        drawStatusBar('22:14');

        if (mode === 'reels_notif') {
          ctx.fillStyle = 'rgba(255,255,255,0.96)';
          roundRect(ctx, 18, 62, 404, 134, 28); ctx.fill();
          ctx.fillStyle = '#ff5a82';
          ctx.beginPath(); ctx.arc(68, 128, 30, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.font = '800 28px Montserrat, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('С', 68, 138);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#151926';
          ctx.font = '800 24px Montserrat, sans-serif';
          ctx.fillText('Соня ♥', 114, 108);
          ctx.fillStyle = '#7b849b';
          ctx.font = '600 18px Nunito, sans-serif';
          ctx.fillText('сейчас', 332, 106);
          ctx.fillStyle = '#222838';
          ctx.font = '700 21px Nunito, sans-serif';
          ctx.fillText('Привет! Как вечер? 🌧️✨', 114, 146);
        }
      } else if (mode === 'lock_notif') {
        const grad = ctx.createLinearGradient(0, 0, 0, 840);
        grad.addColorStop(0, '#131d38');
        grad.addColorStop(1, '#251a38');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 440, 840);
        drawStatusBar(p.time || '23:02');
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 92px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.time || '23:02', 220, 210);
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.font = '600 22px Nunito, sans-serif';
        ctx.fillText('Новое сообщение', 220, 250);
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        roundRect(ctx, 20, 305, 400, 152, 28); ctx.fill();
        ctx.fillStyle = '#ff5a82';
        ctx.beginPath(); ctx.arc(70, 381, 30, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 28px Montserrat, sans-serif';
        ctx.fillText('С', 70, 391);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#141824';
        ctx.font = '800 24px Montserrat, sans-serif';
        ctx.fillText('Соня ♥', 116, 355);
        ctx.fillStyle = '#252c3e';
        ctx.font = '700 21px Nunito, sans-serif';
        ctx.fillText(p.line1 || 'Ты всё ещё кодишь?', 116, 394);
        ctx.fillText(p.line2 || 'Не забывай отдыхать 💛', 116, 426);
      } else if (mode === 'chat') {
        ctx.fillStyle = '#101628';
        ctx.fillRect(0, 0, 440, 840);
        drawChatHeader(p.status || 'в сети');
        let y = 140;
        (p.messages || []).forEach(m => { y = drawBubble(m.text, m.out, y, m.checks !== false); });
        ctx.fillStyle = '#1d253b';
        roundRect(ctx, 16, 544, 408, 54, 24); ctx.fill();
        ctx.fillStyle = p.draft ? '#ffffff' : 'rgba(255,255,255,0.45)';
        ctx.font = '700 21px Nunito, sans-serif';
        ctx.textAlign = 'left';
        const cursor = (Math.floor((p.t || 0) * 3) % 2 === 0 && p.draft) ? '|' : '';
        ctx.fillText((p.draft || 'Сообщение...') + cursor, 34, 578);
        drawKeyboard(p.keyIdx !== undefined ? p.keyIdx : -1);
      } else if (mode === 'photo_sent') {
        ctx.fillStyle = '#101628';
        ctx.fillRect(0, 0, 440, 840);
        drawChatHeader('онлайн');
        ctx.fillStyle = '#f2557c';
        roundRect(ctx, 64, 142, 356, 412, 26); ctx.fill();

        ctx.save();
        roundRect(ctx, 78, 156, 328, 316, 18); ctx.clip();
        const snowG = ctx.createRadialGradient(242, 310, 20, 242, 310, 210);
        snowG.addColorStop(0, '#f2f8ff');
        snowG.addColorStop(1, '#b8d0ef');
        ctx.fillStyle = snowG;
        ctx.fillRect(78, 156, 328, 316);

        ctx.strokeStyle = '#ff5a82';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(242, 405);
        ctx.bezierCurveTo(132, 330, 126, 224, 194, 218);
        ctx.bezierCurveTo(222, 215, 238, 236, 242, 254);
        ctx.bezierCurveTo(246, 236, 262, 215, 290, 218);
        ctx.bezierCurveTo(358, 224, 352, 330, 242, 405);
        ctx.stroke();

        ctx.fillStyle = '#edc29c';
        ctx.strokeStyle = '#754d32';
        ctx.lineWidth = 4;
        ctx.save();
        ctx.translate(310, 395);
        ctx.rotate(-0.35);
        roundRect(ctx, -18, -56, 24, 72, 10); ctx.fill(); ctx.stroke();
        ctx.rotate(0.75);
        roundRect(ctx, -8, -52, 24, 68, 10); ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.font = '38px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('❤️', 302, 318);
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font = '700 22px Nunito, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Тебе с прогулки ❄️🫰❤️✨', 88, 514);
        ctx.font = '700 16px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('✓✓', 404, 542);

        ctx.fillStyle = '#ffffff';
        roundRect(ctx, 74, 566, 86, 44, 22); ctx.fill();
        ctx.font = '26px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('❤️😍', 117, 597);
        if (p.replied) drawBubble('Какая красота!! 🥰❤️', false, 632, false);
      }
      screenTex.needsUpdate = true;
    }

    render('reels', { t: 0 });
    return { group, screenMesh, render };
  }

  // ---------------- Articulated Blocky Character ----------------
  function createCharacter(opts = {}) {
    const isGirl = !!opts.isGirl;
    const outfit = opts.outfit || 'home';
    const root = new THREE.Group();

    const skinMat = mat(isGirl ? '#f8d2b4' : '#edc29c', 0.48, 0.05);
    const hairMat = mat(isGirl ? '#6e3f28' : '#5e3c22', 0.65, 0.04);

    let shirtColor = '#f4f4f6';
    let pantsColor = '#2e5894';
    if (outfit === 'winter') {
      shirtColor = isGirl ? '#f2a8b8' : '#263a5c';
      pantsColor = isGirl ? '#3b4259' : '#242b3d';
    }
    const shirtMat = mat(shirtColor, 0.58, 0.04);
    const pantsMat = mat(pantsColor, 0.68, 0.04);
    const shoeMat = mat(isGirl ? '#8b5a68' : '#2a221d', 0.55, 0.08);

    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.18, 0.72, 0);
      const thigh = box(0.27, 0.36, 0.27, pantsMat); thigh.position.set(0, -0.18, 0);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.36, 0);
      hip.add(knee);

      const shin = box(0.25, 0.34, 0.25, pantsMat); shin.position.set(0, -0.17, 0);
      knee.add(shin);

      const foot = box(0.28, 0.16, 0.4, shoeMat); foot.position.set(0, -0.32, 0.07);
      knee.add(foot);

      return { hip, knee, foot };
    }

    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);
    root.add(leftLeg.hip, rightLeg.hip);

    const torso = box(0.68, 0.78, 0.38, shirtMat);
    torso.position.set(0, 1.1, 0);
    root.add(torso);

    // Subtle chain detail only if explicitly requested (never gets in front of phone camera!)
    let chain = null;
    if (!isGirl && outfit === 'home' && opts.withChain !== false) {
      chain = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.018, 8, 16, Math.PI),
        mat('#f2c14e', 0.28, 0.75)
      );
      chain.rotation.z = Math.PI;
      chain.position.set(0, 0.31, 0.195);
      torso.add(chain);
    }

    if (outfit === 'winter') {
      const scarfMat = mat(isGirl ? '#ffe9ef' : '#d94d66', 0.75, 0.02);
      const scarf = box(0.76, 0.19, 0.48, scarfMat); scarf.position.set(0, 0.34, 0);
      const tail = box(0.18, 0.42, 0.1, scarfMat); tail.position.set(0.22, -0.22, 0.24); tail.rotation.z = -0.15;
      scarf.add(tail);
      torso.add(scarf);
    }

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 1.52, 0);
    root.add(headPivot);

    const faceTex = isGirl ? facesSonya.smile : facesSasha.neutral;
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.48, metalness: 0.04 });
    const headMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.74, 0.72),
      [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]
    );
    headMesh.position.set(0, 0.38, 0);
    headMesh.castShadow = true;
    headMesh.receiveShadow = true;
    headPivot.add(headMesh);

    const hairTop = box(0.82, 0.18, 0.78, hairMat); hairTop.position.set(0, 0.78, -0.02);
    const hairBack = box(0.82, isGirl ? 0.85 : 0.56, 0.18, hairMat); hairBack.position.set(0, isGirl ? 0.36 : 0.48, -0.34);
    const hairSideL = box(0.1, isGirl ? 0.72 : 0.38, 0.62, hairMat); hairSideL.position.set(-0.39, isGirl ? 0.36 : 0.54, -0.06);
    const hairSideR = hairSideL.clone(); hairSideR.position.x = 0.39;
    headPivot.add(hairTop, hairBack, hairSideL, hairSideR);

    if (opts.cap === 'pink') {
      const capMat = mat('#ef5f96', 0.48, 0.06);
      const dome = box(0.86, 0.26, 0.84, capMat); dome.position.set(0, 0.86, -0.02);
      const brim = box(0.76, 0.06, 0.44, capMat); brim.position.set(0, 0.74, 0.44);
      headPivot.add(dome, brim);
    } else if (opts.cap === 'beanie') {
      const beanieMat = mat(isGirl ? '#ff8fa8' : '#d94d66', 0.75, 0.03);
      const dome = box(0.84, 0.32, 0.8, beanieMat); dome.position.set(0, 0.84, -0.02);
      const cuff = box(0.86, 0.12, 0.84, mat('#ffffff', 0.8, 0.02)); cuff.position.set(0, 0.72, -0.01);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), mat('#fff6f8', 0.85, 0)); pom.position.set(0, 1.05, -0.02);
      headPivot.add(dome, cuff, pom);
    }

    function makeArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.45, 1.38, 0);

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.24, 10), shirtMat);
      sleeve.position.set(0, -0.1, 0); sleeve.castShadow = true;
      shoulder.add(sleeve);

      const upper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.095, 0.34, 10),
        outfit === 'winter' ? shirtMat : skinMat
      );
      upper.position.set(0, -0.2, 0); upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.35, 0);
      shoulder.add(elbow);

      elbow.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), outfit === 'winter' ? shirtMat : skinMat));

      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.082, 0.32, 10),
        outfit === 'winter' ? shirtMat : skinMat
      );
      forearm.position.set(0, -0.16, 0); forearm.castShadow = true;
      elbow.add(forearm);

      const hand = new THREE.Group();
      hand.position.set(0, -0.33, 0);
      elbow.add(hand);

      const palm = box(0.14, 0.13, 0.085, skinMat); palm.position.set(0, -0.05, 0);
      hand.add(palm);

      const fingers = new THREE.Group();
      fingers.position.set(0, -0.11, 0.01);
      for (let f = -1; f <= 1; f++) {
        const finger = box(0.036, 0.085, 0.04, skinMat);
        finger.position.set(f * 0.042, -0.038, 0);
        fingers.add(finger);
      }
      hand.add(fingers);

      const thumb = new THREE.Group();
      thumb.position.set(-side * 0.075, -0.04, 0.032);
      const thumbMesh = box(0.042, 0.085, 0.045, skinMat);
      thumbMesh.position.set(0, -0.035, 0.015);
      thumbMesh.rotation.z = side * 0.35;
      thumb.add(thumbMesh);
      hand.add(thumb);

      return { shoulder, elbow, hand, fingers, thumb };
    }

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    root.add(leftArm.shoulder, rightArm.shoulder);

    let lastMood = '';
    function setMood(mood, timeSec = 0) {
      let actual = mood;
      // Natural realistic blinking every ~3.6s when awake!
      if (!isGirl && (mood === 'neutral' || mood === 'focused' || mood === 'smile')) {
        const cycle = timeSec % 3.7;
        if (cycle > 3.55) actual = 'blink';
      }
      if (actual === lastMood) return;
      lastMood = actual;
      faceMat.map = isGirl ? (facesSonya[actual] || facesSonya.smile) : (facesSasha[actual] || facesSasha.neutral);
      faceMat.needsUpdate = true;
    }

    return { root, headPivot, torso, chain, leftArm, rightArm, leftLeg, rightLeg, setMood };
  }

  // Refined, realistic multi-segment 3D finger-heart hand (rounded phalanges, knuckles, nails)
  function createFingerHeartHand() {
    const g = new THREE.Group();
    const skin = mat('#ecc09a', 0.44, 0.04);
    const skinWarm = mat('#e1ae84', 0.48, 0.04);
    const nailMat = mat('#f8e4d8', 0.25, 0.08);
    const sleeve = mat('#263a5c', 0.65, 0.03);

    // Helper for a rounded finger segment with sphere joints + optional fingernail
    function addPhalanx(parent, rTop, rBot, len, yPos, withNail = false) {
      const seg = new THREE.Group();
      seg.position.y = yPos;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 14), skin);
      cyl.castShadow = true;
      const joint = new THREE.Mesh(new THREE.SphereGeometry(rBot, 14, 12), skinWarm);
      joint.position.y = -len / 2;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(rTop, 14, 12), skin);
      tip.position.y = len / 2;
      seg.add(cyl, joint, tip);
      if (withNail) {
        const nail = new THREE.Mesh(new THREE.BoxGeometry(rTop * 1.15, len * 0.42, 0.008), nailMat);
        nail.position.set(0, len * 0.28, rTop * 0.88);
        seg.add(nail);
      }
      parent.add(seg);
      return seg;
    }

    // Subtle wrist peeking from the edge (sleeve kept further back out of frame)
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.24, 16), skinWarm);
    wrist.scale.set(1.0, 1.0, 0.68);
    wrist.position.set(0, -0.22, 0);
    g.add(wrist);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.28, 16), sleeve);
    cuff.scale.set(1.0, 1.0, 0.78);
    cuff.position.set(0, -0.46, 0);
    g.add(cuff);

    // Sculpted palm (rounded oval block)
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.105), skin);
    palm.position.set(0, -0.02, 0);
    const palmPad = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skin);
    palmPad.scale.set(1.05, 0.95, 0.52);
    palmPad.position.set(0, -0.03, 0.015);
    g.add(palm, palmPad);

    // Curled middle, ring, and pinky fingers with rounded knuckles
    const curlDefs = [
      { x: 0.012, r: 0.031, len: 0.12 },
      { x: 0.068, r: 0.029, len: 0.11 },
      { x: 0.118, r: 0.025, len: 0.09 }
    ];
    curlDefs.forEach(({ x, r, len }) => {
      const f = new THREE.Group();
      f.position.set(x, 0.09, 0.01);
      f.rotation.x = 0.85;
      addPhalanx(f, r * 0.9, r, len, len * 0.42, false);
      const tipCurl = new THREE.Group();
      tipCurl.position.set(0, len * 0.85, 0);
      tipCurl.rotation.x = 1.15;
      addPhalanx(tipCurl, r * 0.8, r * 0.88, len * 0.78, len * 0.32, false);
      f.add(tipCurl);
      g.add(f);
    });

    // Articulated INDEX finger angled gracefully across to form half of the heart
    const indexRoot = new THREE.Group();
    indexRoot.position.set(-0.065, 0.09, 0.005);
    indexRoot.rotation.set(0.12, 0, -0.34);
    addPhalanx(indexRoot, 0.028, 0.032, 0.11, 0.055, false);
    const indexDist = new THREE.Group();
    indexDist.position.set(0, 0.115, 0);
    indexDist.rotation.set(0.28, 0, -0.22);
    addPhalanx(indexDist, 0.024, 0.028, 0.105, 0.05, true);
    indexRoot.add(indexDist);
    g.add(indexRoot);

    // Articulated THUMB crossing softly over the index finger (🫰)
    const thumbRoot = new THREE.Group();
    thumbRoot.position.set(-0.095, -0.02, 0.048);
    thumbRoot.rotation.set(0.18, 0.15, 0.56);
    addPhalanx(thumbRoot, 0.032, 0.036, 0.115, 0.058, false);
    const thumbDist = new THREE.Group();
    thumbDist.position.set(0, 0.12, 0);
    thumbDist.rotation.set(-0.1, 0, 0.18);
    addPhalanx(thumbDist, 0.028, 0.031, 0.1, 0.05, true);
    thumbRoot.add(thumbDist);
    g.add(thumbRoot);

    // Delicate glowing mini heart hovering right above the crossed fingertips
    const miniHeart = createHeart3D('#ff5c82', 0.22);
    miniHeart.position.set(-0.04, 0.30, 0.08);
    g.add(miniHeart);

    return { group: g, miniHeart };
  }

  function createBlockyDog() {
    const g = new THREE.Group();
    const fur = mat('#d6944e', 0.65, 0.04);
    const cream = mat('#f5dfc2', 0.7, 0.04);
    const dark = mat('#231d19', 0.5, 0.1);
    const scarf = mat('#ff5c7f', 0.7, 0.02);

    const body = box(0.42, 0.34, 0.72, fur); body.position.set(0, 0.38, 0);
    const neckScarf = box(0.38, 0.12, 0.18, scarf); neckScarf.position.set(0, 0.52, 0.28);
    const head = box(0.38, 0.34, 0.36, fur); head.position.set(0, 0.64, 0.38);
    const snout = box(0.22, 0.14, 0.14, cream); snout.position.set(0, -0.06, 0.22);
    const nose = box(0.08, 0.06, 0.06, dark); nose.position.set(0, -0.02, 0.3);
    const eyeL = box(0.055, 0.055, 0.03, dark); eyeL.position.set(-0.1, 0.05, 0.19);
    const eyeR = eyeL.clone(); eyeR.position.x = 0.1;
    const earL = box(0.1, 0.14, 0.08, fur); earL.position.set(-0.13, 0.22, 0.02);
    const earR = earL.clone(); earR.position.x = 0.13;
    head.add(snout, nose, eyeL, eyeR, earL, earR);
    g.add(body, neckScarf, head);

    [[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.22], [0.14, -0.22]].forEach(([x, z]) => {
      const leg = box(0.12, 0.24, 0.12, cream);
      leg.position.set(x, 0.12, z);
      g.add(leg);
    });

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.5, -0.34);
    const tail = box(0.1, 0.28, 0.1, fur);
    tail.position.set(0, 0.12, -0.08); tail.rotation.x = -0.5;
    tailPivot.add(tail);
    g.add(tailPivot);

    return { group: g, body, tailPivot, head };
  }

  function createGiftBox(color = '#e84a68', ribbonColor = '#ffd166') {
    const g = new THREE.Group();
    const base = box(0.56, 0.42, 0.56, mat(color, 0.45, 0.08)); base.position.y = 0.21;
    const lid = box(0.62, 0.12, 0.62, mat(color, 0.42, 0.1)); lid.position.y = 0.44;
    const ribMat = mat(ribbonColor, 0.3, 0.45, { emissive: ribbonColor, emissiveIntensity: 0.12 });
    const r1 = box(0.64, 0.48, 0.1, ribMat); r1.position.y = 0.25;
    const r2 = box(0.1, 0.48, 0.64, ribMat); r2.position.y = 0.25;
    const bow = new THREE.Group();
    bow.position.set(0, 0.54, 0);
    const bL = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 14), ribMat);
    bL.position.set(-0.1, 0.04, 0); bL.rotation.set(0.4, 0.2, 0.4);
    const bR = bL.clone(); bR.position.x = 0.1; bR.rotation.z = -0.4;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), ribMat);
    bow.add(bL, bR, knot);
    g.add(base, lid, r1, r2, bow);
    return { group: g, bow };
  }

  // ---------------- Cozy Realistic Room & Tucked-In Bed ----------------
  function createRoomShell(windowTex, opts = {}) {
    const g = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ map: texWoodWall, roughness: 0.72, metalness: 0.04 });
    const floorMat = new THREE.MeshStandardMaterial({ map: texWoodDesk, roughness: 0.62, metalness: 0.06 });
    const trimMat = mat('#6e4826', 0.55, 0.08);

    const floor = box(11, 0.2, 9, floorMat, false, true); floor.position.set(0, -0.1, 0);
    g.add(floor);

    // Baseboard trim along walls for extra interior realism!
    const baseBack = box(10.5, 0.2, 0.1, trimMat, false, true); baseBack.position.set(0, 0.1, -2.35);
    const baseSide = box(0.1, 0.2, 8.2, trimMat, false, true); baseSide.position.set(-4.05, 0.1, 0.5);
    g.add(baseBack, baseSide);

    if (opts.openWindow) {
      const leftW = box(4.0, 6.2, 0.25, wallMat, false, true); leftW.position.set(-3.8, 3.0, -2.5);
      const rightW = box(4.0, 6.2, 0.25, wallMat, false, true); rightW.position.set(3.8, 3.0, -2.5);
      const botW = box(4.0, 1.35, 0.25, wallMat, false, true); botW.position.set(0, 0.675, -2.5);
      const topW = box(4.0, 2.1, 0.25, wallMat, false, true); topW.position.set(0, 5.05, -2.5);
      g.add(leftW, rightW, botW, topW);

      const frameMat = mat('#7c5530', 0.55, 0.08);
      const sill = box(4.1, 0.16, 0.36, frameMat); sill.position.set(0, 1.35, -2.42);
      const topF = box(4.1, 0.16, 0.26, frameMat); topF.position.set(0, 4.02, -2.44);
      const lF = box(0.16, 2.75, 0.26, frameMat); lF.position.set(-1.95, 2.68, -2.44);
      const rF = lF.clone(); rF.position.x = 1.95;
      const mullion = box(0.08, 2.68, 0.14, frameMat); mullion.position.set(0, 2.68, -2.44);
      const curtainMat = mat('#b64545', 0.85, 0.02);
      const cL = box(0.5, 3.0, 0.18, curtainMat); cL.position.set(-2.05, 2.68, -2.28);
      const cR = box(0.5, 3.0, 0.18, curtainMat); cR.position.set(2.05, 2.68, -2.28);
      g.add(sill, topF, lF, rF, mullion, cL, cR);
    } else {
      const backWall = box(10, 6.2, 0.25, wallMat, false, true); backWall.position.set(0, 3.0, -2.5);
      const sideWall = box(0.25, 6.2, 8, wallMat, false, true); sideWall.position.set(-4.2, 3.0, 0.5);
      g.add(backWall, sideWall);

      // Cozy framed wall poster on the left wall
      const posterFrame = box(1.25, 0.92, 0.06, mat('#4e341e', 0.5, 0.06));
      posterFrame.position.set(-2.1, 2.85, -2.35);
      const posterArt = box(1.08, 0.76, 0.07, mat('#2c446e', 0.8, 0));
      posterArt.position.set(-2.1, 2.85, -2.35);
      g.add(posterFrame, posterArt);

      const winGroup = new THREE.Group();
      winGroup.position.set(1.65, 2.55, -2.35);
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 2.35),
        new THREE.MeshBasicMaterial({ map: windowTex })
      );
      winGroup.add(glass);

      const frameMat = mat('#8c633a', 0.55, 0.08);
      const topF = box(3.26, 0.16, 0.2, frameMat); topF.position.y = 1.22;
      const botF = box(3.34, 0.18, 0.28, frameMat); botF.position.y = -1.22;
      const lF = box(0.16, 2.5, 0.2, frameMat); lF.position.x = -1.55;
      const rF = lF.clone(); rF.position.x = 1.55;
      const curtainMat = mat('#b64545', 0.85, 0.02);
      const cL = box(0.45, 2.75, 0.16, curtainMat); cL.position.set(-1.62, -0.05, 0.1);
      const cR = box(0.45, 2.75, 0.16, curtainMat); cR.position.set(1.62, -0.05, 0.1);
      winGroup.add(topF, botF, lF, rF, cL, cR);
      g.add(winGroup);
    }
    return g;
  }

  // Realistic layered bed with soft sculpted pillow, woven rug & duvet draped OVER Sasha's legs!
  function createRealisticBed(x = -0.6, z = -0.6) {
    const bed = new THREE.Group();
    bed.position.set(x, 0, z);
    const frameMat = mat('#7c4d24', 0.58, 0.06);
    const sheetMat = mat('#f3f1ee', 0.88, 0);
    const duvetMat = new THREE.MeshStandardMaterial({ map: texDuvet, roughness: 0.9, metalness: 0.02 });
    const pillowMat = mat('#e3ecff', 0.92, 0);

    // Woven bedside rug
    const rug = box(3.6, 0.03, 3.8, new THREE.MeshStandardMaterial({ map: texRug, roughness: 0.95 }), false, true);
    rug.position.set(0.25, 0.015, 0.1);
    bed.add(rug);

    // Wooden frame + legs + headboard + footboard
    const bedBase = box(2.55, 0.42, 3.35, frameMat); bedBase.position.y = 0.32;
    const headboard = box(2.6, 1.45, 0.22, frameMat); headboard.position.set(0, 0.82, -1.64);
    const footboard = box(2.6, 0.78, 0.18, frameMat); footboard.position.set(0, 0.46, 1.64);
    bed.add(bedBase, headboard, footboard);

    // Thick soft mattress
    const mattress = box(2.34, 0.38, 3.08, sheetMat); mattress.position.y = 0.68;
    bed.add(mattress);

    // Plump sculpted pillow with raised side bolsters so head sinks gently INTO it!
    const pillowGroup = new THREE.Group();
    pillowGroup.position.set(0, 0.95, -1.08);
    const pilCenter = box(1.56, 0.22, 0.72, pillowMat);
    const pilBolsterL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.68, 12), pillowMat);
    pilBolsterL.rotation.x = Math.PI / 2; pilBolsterL.position.set(-0.76, 0.04, 0);
    const pilBolsterR = pilBolsterL.clone(); pilBolsterR.position.x = 0.76;
    const pilTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.52, 12), pillowMat);
    pilTop.rotation.z = Math.PI / 2; pilTop.position.set(0, 0.06, -0.32);
    pillowGroup.add(pilCenter, pilBolsterL, pilBolsterR, pilTop);
    bed.add(pillowGroup);

    // Draped duvet/blanket group covering waist & legs (rises gently with breathing!)
    const blanketGroup = new THREE.Group();
    blanketGroup.position.set(0, 0.88, 0.56);

    // Main thick duvet body draped slightly over left & right mattress edges
    const duvetMain = box(2.44, 0.42, 1.98, duvetMat);
    duvetMain.position.set(0, 0.16, 0);
    // Natural curved body & bent-knee mound under the duvet!
    const kneeMound = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 1.48, 14), duvetMat);
    kneeMound.rotation.z = Math.PI / 2;
    kneeMound.scale.set(1, 1, 1.35);
    kneeMound.position.set(0, 0.22, 0.18);
    // Cozy white folded top-sheet cuff right across his chest!
    const sheetCuff = box(2.48, 0.18, 0.28, sheetMat);
    sheetCuff.position.set(0, 0.34, -0.88);
    // Soft side overhang drapes
    const drapeL = box(0.12, 0.48, 1.96, duvetMat); drapeL.position.set(-1.22, -0.08, 0);
    const drapeR = drapeL.clone(); drapeR.position.x = 1.22;

    blanketGroup.add(duvetMain, kneeMound, sheetCuff, drapeL, drapeR);
    bed.add(blanketGroup);

    return { bed, blanketGroup };
  }

  function createPineTree(x, z, scale = 1) {
    const g = new THREE.Group();
    const trunk = box(0.32, 0.9, 0.32, mat('#593b25', 0.85, 0)); trunk.position.y = 0.45;
    g.add(trunk);
    const green = mat('#2a5c46', 0.82, 0.02);
    const snowCap = mat('#eef5ff', 0.72, 0.02);
    [[1.9, 0.8, 1.15], [1.45, 0.75, 1.8], [0.95, 0.65, 2.38]].forEach(([w, h, y]) => {
      const layer = box(w, h, w, green); layer.position.y = y;
      const cap = box(w * 0.96, 0.14, w * 0.96, snowCap); cap.position.y = h / 2 + 0.04;
      layer.add(cap);
      g.add(layer);
    });
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    return g;
  }

  function createStreetLamp(x, z) {
    const g = new THREE.Group();
    const poleMat = mat('#252c3b', 0.4, 0.65);
    const base = box(0.38, 0.35, 0.38, poleMat); base.position.y = 0.175;
    const pole = box(0.14, 3.8, 0.14, poleMat); pole.position.y = 2.1;
    const top = box(0.55, 0.12, 0.55, poleMat); top.position.y = 4.0;
    const bulb = box(0.36, 0.42, 0.36, mat('#ffe3a3', 0.2, 0, { emissive: '#ffcf70', emissiveIntensity: 1.55 }), false, false);
    bulb.position.y = 3.74;
    const cone = createLightCone(0.28, 2.1, 3.6, '#ffcf86', 0.09);
    cone.position.y = 1.9;
    const light = new THREE.PointLight('#ffcf7c', 3.4, 15, 1.4);
    light.position.y = 3.6; light.castShadow = true;
    g.add(base, pole, top, bulb, cone, light);
    g.position.set(x, 0, z);
    return g;
  }

  function createRainSystem() {
    const count = 260;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = 0.2 + Math.random() * 2.9;
      pos[i * 3 + 1] = 1.4 + Math.random() * 2.4;
      pos[i * 3 + 2] = -2.2 + Math.random() * 0.25;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#9fc5ff', size: 0.065, transparent: true, opacity: 0.85 }));
  }

  function createSnowSystem(count = 280, spreadX = 14, spreadZ = 10) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spreadX;
      pos[i * 3 + 1] = Math.random() * 8;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.11, transparent: true, opacity: 0.9 }));
  }

  // ---------------- Camera Helpers ----------------
  const _wp = new THREE.Vector3();
  const _wq = new THREE.Quaternion();
  const _normal = new THREE.Vector3();
  const _up = new THREE.Vector3();

  function setCameraToPhone(phoneObj, dist = 0.86, offsetRight = 0, offsetUp = 0.02) {
    phoneObj.updateWorldMatrix(true, false);
    phoneObj.getWorldPosition(_wp);
    phoneObj.getWorldQuaternion(_wq);
    _normal.set(0, 0, 1).applyQuaternion(_wq).normalize();
    _up.set(0, 1, 0).applyQuaternion(_wq).normalize();
    const right = new THREE.Vector3().crossVectors(_up, _normal).normalize();
    camPosGoal.copy(_wp)
      .addScaledVector(_normal, dist)
      .addScaledVector(right, offsetRight)
      .addScaledVector(_up, offsetUp);
    camLookGoal.copy(_wp);
  }

  function setCameraGoal(px, py, pz, lx, ly, lz) {
    camPosGoal.set(px, py, pz);
    camLookGoal.set(lx, ly, lz);
  }

  // ---------------- Analytical 2-Bone Arm & Leg IK Solvers ----------------
  const _downY = new THREE.Vector3(0, -1, 0);
  const _ikTargetLocal = new THREE.Vector3();
  const _ikD = new THREE.Vector3();
  const _ikU = new THREE.Vector3();
  const _ikPole = new THREE.Vector3();
  const _ikV = new THREE.Vector3();
  const _ikJoint = new THREE.Vector3();
  const _ikDir1 = new THREE.Vector3();
  const _ikDir2 = new THREE.Vector3();
  const _ikInvQ = new THREE.Quaternion();
  const _ikPhoneQ = new THREE.Quaternion();
  const _ikElbowWQ = new THREE.Quaternion();
  const _ikGripQ = new THREE.Quaternion();
  const _ikLeftGripPos = new THREE.Vector3();
  const _ikRightGripPos = new THREE.Vector3();
  const _shLWorld = new THREE.Vector3();
  const _shRWorld = new THREE.Vector3();

  function solveArmIK(ch, arm, side, targetWorld, poleOffsetLocal, alignQuatWorld) {
    ch.root.updateWorldMatrix(true, false);
    const L1 = 0.35, L2 = 0.35;
    const S = arm.shoulder.position;
    _ikTargetLocal.copy(targetWorld);
    ch.root.worldToLocal(_ikTargetLocal);

    _ikD.subVectors(_ikTargetLocal, S);
    const d = Math.max(0.08, Math.min(L1 + L2 - 0.005, _ikD.length()));
    _ikU.copy(_ikD).normalize();

    _ikPole.set(
      side * 0.76 + (poleOffsetLocal ? poleOffsetLocal.x : 0),
      0.34 + (poleOffsetLocal ? poleOffsetLocal.y : 0),
      -0.22 + (poleOffsetLocal ? poleOffsetLocal.z : 0)
    ).sub(S);

    _ikV.copy(_ikPole).addScaledVector(_ikU, -_ikPole.dot(_ikU));
    if (_ikV.lengthSq() < 1e-6) _ikV.set(side, -1, 0);
    _ikV.normalize();

    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    _ikJoint.copy(S).addScaledVector(_ikU, a).addScaledVector(_ikV, h);

    _ikDir1.subVectors(_ikJoint, S).normalize();
    arm.shoulder.quaternion.setFromUnitVectors(_downY, _ikDir1);

    _ikDir2.subVectors(_ikTargetLocal, _ikJoint).normalize();
    _ikInvQ.copy(arm.shoulder.quaternion).invert();
    _ikDir2.applyQuaternion(_ikInvQ).normalize();
    arm.elbow.quaternion.setFromUnitVectors(_downY, _ikDir2);

    if (alignQuatWorld) {
      arm.elbow.updateWorldMatrix(true, false);
      arm.elbow.getWorldQuaternion(_ikElbowWQ);
      arm.hand.quaternion.copy(_ikElbowWQ).invert().multiply(alignQuatWorld);
    } else {
      arm.hand.rotation.set(0.35, 0, 0);
    }
  }

  function solveLegIK(ch, leg, side, footTargetWorld) {
    ch.root.updateWorldMatrix(true, false);
    const L1 = 0.36, L2 = 0.36;
    const S = leg.hip.position;
    _ikTargetLocal.copy(footTargetWorld);
    ch.root.worldToLocal(_ikTargetLocal);

    _ikD.subVectors(_ikTargetLocal, S);
    const d = Math.max(0.12, Math.min(L1 + L2 - 0.005, _ikD.length()));
    _ikU.copy(_ikD).normalize();

    // Knee bends naturally forward (+Z)!
    _ikPole.set(side * 0.22, 0.38, 0.65).sub(S);
    _ikV.copy(_ikPole).addScaledVector(_ikU, -_ikPole.dot(_ikU));
    if (_ikV.lengthSq() < 1e-6) _ikV.set(0, 0, 1);
    _ikV.normalize();

    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    _ikJoint.copy(S).addScaledVector(_ikU, a).addScaledVector(_ikV, h);

    _ikDir1.subVectors(_ikJoint, S).normalize();
    leg.hip.quaternion.setFromUnitVectors(_downY, _ikDir1);

    _ikDir2.subVectors(_ikTargetLocal, _ikJoint).normalize();
    _ikInvQ.copy(leg.hip.quaternion).invert();
    _ikDir2.applyQuaternion(_ikInvQ).normalize();
    leg.knee.quaternion.setFromUnitVectors(_downY, _ikDir2);
  }

  function gripPhoneWithIK(ch, phoneObj, timeSec, typing = false, oneHandSide = 0) {
    ch.root.updateWorldMatrix(true, false);
    phoneObj.updateWorldMatrix(true, false);
    phoneObj.getWorldQuaternion(_ikPhoneQ);

    const edgeX = (phoneObj.userData.halfW || 0.15) + 0.068;
    const gripY = -(phoneObj.userData.halfH || 0.27) * 0.56;
    const gripZ = -0.058;

    _ikLeftGripPos.set(-edgeX, gripY, gripZ).applyMatrix4(phoneObj.matrixWorld);
    _ikRightGripPos.set(edgeX, gripY, gripZ).applyMatrix4(phoneObj.matrixWorld);

    ch.leftArm.shoulder.getWorldPosition(_shLWorld);
    ch.rightArm.shoulder.getWorldPosition(_shRWorld);

    const normalAssign = (_shLWorld.distanceTo(_ikLeftGripPos) + _shRWorld.distanceTo(_ikRightGripPos))
      <= (_shLWorld.distanceTo(_ikRightGripPos) + _shRWorld.distanceTo(_ikLeftGripPos));

    const targetForLeftArm = normalAssign ? _ikLeftGripPos : _ikRightGripPos;
    const targetForRightArm = normalAssign ? _ikRightGripPos : _ikLeftGripPos;
    const signFlip = normalAssign ? 1 : -1;

    if (oneHandSide !== -1) {
      _ikGripQ.copy(_ikPhoneQ).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.32 * signFlip, 0.18 * signFlip)));
      solveArmIK(ch, ch.rightArm, 1, targetForRightArm, null, _ikGripQ);
      ch.rightArm.fingers.rotation.x = 0.85;
      ch.rightArm.thumb.rotation.set(typing ? -0.15 + Math.cos(timeSec * 14) * 0.12 : -0.1, 0, -0.35);
    }

    if (oneHandSide !== 1) {
      _ikGripQ.copy(_ikPhoneQ).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, -0.32 * signFlip, -0.18 * signFlip)));
      solveArmIK(ch, ch.leftArm, -1, targetForLeftArm, null, _ikGripQ);
      ch.leftArm.fingers.rotation.x = 0.85;
      ch.leftArm.thumb.rotation.set(typing ? -0.15 + Math.sin(timeSec * 14) * 0.12 : -0.1, 0, 0.35);
    }
  }

  // =====================================================================
  // BUILD ALL 6 SCENES
  // =====================================================================

  // ---------------- SCENE 0: Rain -> Realistic Tucked-In Bed -> Phone -> Heart Eyes! ----------------
  const s0 = new THREE.Group();
  s0.add(createRoomShell(texNightRain));
  const s0Rain = createRainSystem();
  s0.add(s0Rain);

  s0.add(new THREE.AmbientLight('#ffdcb0', 0.56));
  const s0Lamp = new THREE.PointLight('#ffbd73', 2.8, 13);
  s0Lamp.position.set(-2.3, 2.15, -1.1); s0Lamp.castShadow = true;
  s0.add(s0Lamp);
  const s0WinLight = new THREE.DirectionalLight('#6b98ff', 1.0);
  s0WinLight.position.set(2, 3, -3);
  s0.add(s0WinLight);

  const s0BedObj = createRealisticBed(-0.6, -0.6);
  s0.add(s0BedObj.bed);

  const s0Stand = box(0.85, 0.82, 0.85, mat('#7c4d24', 0.6, 0.06)); s0Stand.position.set(-2.35, 0.41, -1.55);
  const s0Shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.38, 10), mat('#ffe4ae', 0.4, 0, { emissive: '#ffbe66', emissiveIntensity: 0.85 }));
  s0Shade.position.set(-2.35, 1.28, -1.55);
  const s0LampCone = createLightCone(0.26, 1.1, 1.15, '#ffcf86', 0.12);
  s0LampCone.position.set(-2.35, 0.72, -1.55);
  const s0Base = box(0.14, 0.34, 0.14, mat('#383e4f', 0.4, 0.5)); s0Base.position.set(-2.35, 0.96, -1.55);
  s0.add(s0Stand, s0Base, s0Shade, s0LampCone);

  // Sasha nestled naturally INTO the pillow & tucked UNDER the duvet!
  const s0Sasha = createCharacter({ outfit: 'home', withChain: false });
  s0Sasha.root.position.set(-0.6, 0.96, 0.12);
  s0Sasha.root.rotation.x = -Math.PI / 2 + 0.14;
  // Legs bent comfortably underneath the blanket mound
  s0Sasha.leftLeg.hip.rotation.x = -0.35; s0Sasha.leftLeg.knee.rotation.x = 0.75;
  s0Sasha.rightLeg.hip.rotation.x = -0.35; s0Sasha.rightLeg.knee.rotation.x = 0.75;
  s0.add(s0Sasha.root);

  // 3D Phone held SCREEN FACING SASHA lying comfortably in bed!
  const s0Phone = createSmartPhone3D(1.05);
  s0Phone.group.rotation.order = 'YXZ';
  s0Phone.group.position.set(-0.6, 1.72, -0.82);
  s0Phone.group.rotation.set(0.24, Math.PI, 0);
  s0.add(s0Phone.group);
  scene.add(s0);

  // ---------------- SCENE 1: Coding -> Short Buzz -> Grabs Phone (NO gold ring visible!) ----------------
  const s1 = new THREE.Group();
  s1.add(createRoomShell(texNightBokeh));
  s1.add(new THREE.AmbientLight('#ffdcb0', 0.65));
  const s1Key = new THREE.DirectionalLight('#ffe4bc', 1.45);
  s1Key.position.set(-2.2, 4.2, 3.5); s1Key.castShadow = true;
  s1.add(s1Key);
  const s1Rim = new THREE.PointLight('#6fa0ff', 1.65, 10);
  s1Rim.position.set(1.8, 2.5, -1.8);
  s1.add(s1Rim);

  const desk1 = new THREE.Group();
  desk1.position.set(-0.3, 0, 0.1);
  const deskTop1 = box(2.9, 0.14, 1.38, new THREE.MeshStandardMaterial({ map: texWoodDesk, roughness: 0.45, metalness: 0.08 }));
  deskTop1.position.y = 1.0;
  const legMat = mat('#c8c9ce', 0.45, 0.45);
  const dLegL = box(0.14, 1.0, 1.1, legMat); dLegL.position.set(-1.24, 0.5, 0);
  const dLegR = dLegL.clone(); dLegR.position.x = 1.24;
  desk1.add(deskTop1, dLegL, dLegR);
  s1.add(desk1);

  // Cozy ceramic coffee mug on desk for extra realism!
  const mug = new THREE.Group();
  mug.position.set(0.75, 1.16, 0.25);
  mug.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.18, 12), mat('#f4efe8', 0.35, 0.08)));
  const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 12, Math.PI), mat('#f4efe8', 0.35, 0.08));
  mugHandle.rotation.z = -Math.PI / 2; mugHandle.position.set(0.095, 0, 0);
  const coffeeTop = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), mat('#3a2214', 0.2, 0.1));
  coffeeTop.rotation.x = -Math.PI / 2; coffeeTop.position.y = 0.085;
  mug.add(mugHandle, coffeeTop);
  s1.add(mug);

  const chair1 = box(0.95, 0.9, 0.25, mat('#247ba0', 0.65, 0.05));
  chair1.position.set(-0.62, 1.05, -1.08);
  s1.add(chair1);

  const laptop = new THREE.Group();
  laptop.position.set(-0.22, 1.08, 0.18);
  laptop.rotation.y = Math.PI - 0.14;
  const lBase = box(0.98, 0.06, 0.7, mat('#b4b9c4', 0.35, 0.55));
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.44), new THREE.MeshBasicMaterial({ map: texKeyboard }));
  kb.rotation.x = -Math.PI / 2; kb.position.set(0, 0.032, 0.04);
  lBase.add(kb);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.03, -0.34); lidPivot.rotation.x = -0.26;
  const lLid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.68, 0.04), [
    mat('#aeb3bc', 0.35, 0.55), mat('#aeb3bc', 0.35, 0.55),
    mat('#aeb3bc', 0.35, 0.55), mat('#aeb3bc', 0.35, 0.55),
    new THREE.MeshBasicMaterial({ map: texCode }),
    new THREE.MeshBasicMaterial({ map: texLaptopBack })
  ]);
  lLid.position.set(0, 0.34, 0); lLid.castShadow = true;
  lidPivot.add(lLid);
  laptop.add(lBase, lidPivot);
  s1.add(laptop);

  const s1Phone = createSmartPhone3D(1.05);
  s1.add(s1Phone.group);

  // withChain: false in coding scene so NO ring/chain can ever appear near the camera!
  const s1Sasha = createCharacter({ outfit: 'home', cap: 'pink', withChain: false });
  s1Sasha.root.position.set(-0.58, 0.05, -0.66);
  s1Sasha.root.rotation.y = 0.18;
  s1Sasha.leftLeg.hip.rotation.x = -1.45; s1Sasha.leftLeg.knee.rotation.x = 1.45;
  s1Sasha.rightLeg.hip.rotation.x = -1.45; s1Sasha.rightLeg.knee.rotation.x = 1.45;
  s1.add(s1Sasha.root);
  scene.add(s1);

  // ---------------- SCENE 2: Snow Walk -> 2-Stroke Foot-Drawn Heart (Leg IK + Snow Puffs!) -> True POV Photo + Flash ----------------
  const s2 = new THREE.Group();
  s2.add(new THREE.HemisphereLight('#c4dcff', '#4b5a78', 1.0));
  const s2Moon = new THREE.DirectionalLight('#d5e6ff', 0.92);
  s2Moon.position.set(-4, 7, 5); s2Moon.castShadow = true;
  s2.add(s2Moon);

  const snowGround = new THREE.Mesh(new THREE.BoxGeometry(18, 0.4, 14), mat('#eaf2ff', 0.82, 0.02));
  snowGround.position.y = -0.2; snowGround.receiveShadow = true;
  s2.add(snowGround);

  s2.add(createPineTree(-3.4, -2.5, 1.15));
  s2.add(createPineTree(-1.8, -3.6, 0.95));
  s2.add(createPineTree(2.8, -2.8, 1.25));
  s2.add(createPineTree(4.2, -1.6, 0.9));
  s2.add(createStreetLamp(2.3, -1.0));

  const s2Snow = createSnowSystem(340);
  s2.add(s2Snow);

  // Tiny snow kick-up puff particles under Sasha's boot while drawing!
  const snowPuffs = [];
  const puffMat = mat('#ffffff', 0.9, 0, { transparent: true, opacity: 0.85 });
  const puffGeo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  function spawnSnowPuff(wx, wz) {
    if (snowPuffs.length > 26) return;
    const m = new THREE.Mesh(puffGeo, puffMat.clone());
    m.position.set(wx + (Math.random() - 0.5) * 0.1, 0.05, wz + (Math.random() - 0.5) * 0.1);
    m.userData = {
      vx: (Math.random() - 0.5) * 0.45,
      vy: 0.45 + Math.random() * 0.35,
      vz: (Math.random() - 0.5) * 0.45,
      age: 0
    };
    s2.add(m);
    snowPuffs.push(m);
  }
  function updateSnowPuffs(dt) {
    for (let i = snowPuffs.length - 1; i >= 0; i--) {
      const p = snowPuffs[i];
      p.userData.age += dt;
      p.userData.vy -= 1.8 * dt;
      p.position.x += p.userData.vx * dt;
      p.position.y = Math.max(0.02, p.position.y + p.userData.vy * dt);
      p.position.z += p.userData.vz * dt;
      p.material.opacity = Math.max(0, 0.85 * (1 - p.userData.age / 0.55));
      if (p.userData.age > 0.55) {
        s2.remove(p); p.material.dispose(); snowPuffs.splice(i, 1);
      }
    }
  }

  // Dynamic 2-stroke snow-heart canvas!
  const snowHeartCanvas = document.createElement('canvas');
  snowHeartCanvas.width = 512;
  snowHeartCanvas.height = 512;
  const shCtx = snowHeartCanvas.getContext('2d');
  const snowHeartTex = new THREE.CanvasTexture(snowHeartCanvas);
  snowHeartTex.colorSpace = THREE.SRGBColorSpace;
  const snowHeartPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshBasicMaterial({ map: snowHeartTex, transparent: true })
  );
  // Lobes face +Z (ahead of Sasha), pointy tip faces -Z (toward Sasha's boots)!
  snowHeartPlane.rotation.set(-Math.PI / 2, 0, Math.PI);
  snowHeartPlane.position.set(0.0, 0.02, 0.72);
  s2.add(snowHeartPlane);

  // Parametric heart point for angle in [-PI .. +PI]:
  // angle = 0 -> TOP CENTER CLEFT; angle = +PI / -PI -> BOTTOM POINTY TIP!
  function heartAtAngle(angle) {
    const x = 16 * Math.pow(Math.sin(angle), 3);
    const y = -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle));
    return {
      wx: 0.0 - (x / 18) * 0.62,
      wz: 0.72 - (y / 18) * 0.62,
      cx: 256 + (x / 18) * 182,
      cy: 256 + (y / 18) * 182
    };
  }

  let lastS1 = -1, lastS2 = -1;
  function updateSnowHeartTwoStrokes(stroke1Frac, stroke2Frac) {
    const s1 = Math.max(0, Math.min(1, stroke1Frac));
    const s2 = Math.max(0, Math.min(1, stroke2Frac));
    if (Math.abs(s1 - lastS1) < 0.005 && Math.abs(s2 - lastS2) < 0.005) return;
    lastS1 = s1; lastS2 = s2;

    shCtx.clearRect(0, 0, 512, 512);
    shCtx.lineCap = 'round';
    shCtx.lineJoin = 'round';

    function traceArc(sign, frac) {
      if (frac <= 0.01) return;
      const steps = Math.max(2, Math.floor(frac * 64));
      // Carved snow groove
      shCtx.strokeStyle = 'rgba(130, 160, 210, 0.62)';
      shCtx.lineWidth = 34;
      shCtx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = heartAtAngle(sign * (i / 64) * Math.PI);
        if (i === 0) shCtx.moveTo(pt.cx, pt.cy); else shCtx.lineTo(pt.cx, pt.cy);
      }
      shCtx.stroke();

      // Rosy pink carved heart line
      shCtx.strokeStyle = '#ff6389';
      shCtx.lineWidth = 18;
      shCtx.shadowColor = 'rgba(255, 99, 137, 0.55)';
      shCtx.shadowBlur = 16;
      shCtx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const pt = heartAtAngle(sign * (i / 64) * Math.PI);
        if (i === 0) shCtx.moveTo(pt.cx, pt.cy); else shCtx.lineTo(pt.cx, pt.cy);
      }
      shCtx.stroke();
      shCtx.shadowBlur = 0;
    }

    // Stroke 1: Top cleft -> Right curve -> Bottom tip (angle 0 -> +PI)
    traceArc(1, s1);
    // Stroke 2: Exact same Top cleft -> Left curve -> Bottom tip (angle 0 -> -PI)
    traceArc(-1, s2);
    snowHeartTex.needsUpdate = true;
  }

  const s2Sasha = createCharacter({ outfit: 'winter', cap: 'beanie' });
  s2Sasha.root.position.set(-0.22, 0, -0.35);
  s2.add(s2Sasha.root);

  const s2FingerHand = createFingerHeartHand();
  s2FingerHand.group.visible = false;
  s2.add(s2FingerHand.group);

  const s2Phone = createSmartPhone3D(1.1);
  s2Phone.group.visible = false;
  s2.add(s2Phone.group);

  const s2Dog = createBlockyDog();
  s2Dog.group.position.set(1.45, 0, 0.15);
  s2Dog.group.rotation.y = -0.75;
  s2.add(s2Dog.group);

  const leashGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.62, 1.0, -0.25),
    new THREE.Vector3(1.28, 0.54, 0.3)
  ]);
  const s2Leash = new THREE.Line(leashGeo, new THREE.LineBasicMaterial({ color: '#e65a75' }));
  s2.add(s2Leash);
  scene.add(s2);

  // ---------------- SCENE 3: Wrapping Gifts at Desk ----------------
  const s3 = new THREE.Group();
  s3.add(createRoomShell(texNightBokeh));
  s3.add(new THREE.AmbientLight('#ffe0b5', 0.7));
  const s3Lamp = new THREE.PointLight('#ffcc82', 3.1, 13);
  s3Lamp.position.set(1.05, 2.0, 0.45); s3Lamp.castShadow = true;
  s3.add(s3Lamp);

  // Cozy desk lamp on right side of wrapping table
  const dLampBase = box(0.26, 0.08, 0.26, mat('#343a4d', 0.4, 0.5)); dLampBase.position.set(1.18, 1.11, -0.28);
  const dLampStem = box(0.06, 0.65, 0.06, mat('#343a4d', 0.4, 0.5)); dLampStem.position.set(1.18, 1.44, -0.28);
  const dLampHead = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.26, 10), mat('#ffe2a6', 0.35, 0, { emissive: '#ffbe66', emissiveIntensity: 0.9 }));
  dLampHead.position.set(1.08, 1.78, -0.2); dLampHead.rotation.z = 0.28;
  const dLampCone = createLightCone(0.2, 0.95, 0.95, '#ffd089', 0.11);
  dLampCone.position.set(0.95, 1.38, -0.14); dLampCone.rotation.z = 0.2;
  s3.add(dLampBase, dLampStem, dLampHead, dLampCone);

  for (let i = 0; i < 9; i++) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      mat('#fff0b3', 0.2, 0, { emissive: '#ffd26b', emissiveIntensity: 1.6 })
    );
    bulb.position.set(-2.8 + i * 0.7, 3.55 + Math.sin(i * 0.9) * 0.16, -2.36);
    s3.add(bulb);
  }

  const desk3 = new THREE.Group();
  desk3.position.set(0, 0, 0.15);
  const top3 = box(3.0, 0.14, 1.45, new THREE.MeshStandardMaterial({ map: texWoodDesk, roughness: 0.45, metalness: 0.08 }));
  top3.position.y = 1.0;
  const leg3L = box(0.14, 1.0, 1.15, mat('#c8c9ce', 0.45, 0.45)); leg3L.position.set(-1.3, 0.5, 0);
  const leg3R = leg3L.clone(); leg3R.position.x = 1.3;
  desk3.add(top3, leg3L, leg3R);
  s3.add(desk3);

  const s3Sasha = createCharacter({ outfit: 'home', withChain: false });
  s3Sasha.root.position.set(-0.1, 0.05, -0.68);
  s3Sasha.leftLeg.hip.rotation.x = -1.45; s3Sasha.leftLeg.knee.rotation.x = 1.45;
  s3Sasha.rightLeg.hip.rotation.x = -1.45; s3Sasha.rightLeg.knee.rotation.x = 1.45;
  s3Sasha.setMood('smile');
  s3.add(s3Sasha.root);

  const mainGift = createGiftBox('#eb4d6d', '#ffd166');
  mainGift.group.position.set(-0.08, 1.08, 0.08);
  s3.add(mainGift.group);

  const paperRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.85, 12), mat('#ffcad4', 0.55, 0.05));
  paperRoll.rotation.z = Math.PI / 2; paperRoll.position.set(0.95, 1.17, 0.25);
  s3.add(paperRoll);

  const sideGift = createGiftBox('#ffd166', '#ff5e82');
  sideGift.group.scale.setScalar(0.65);
  sideGift.group.position.set(-0.98, 1.08, 0.12);
  sideGift.group.rotation.y = 0.35;
  s3.add(sideGift.group);
  scene.add(s3);

  // ---------------- SCENE 4: Realistic Sleeping at Night + LIVE 3D Dream Cloud (Bench Hug!) ----------------
  const s4 = new THREE.Group();
  s4.add(createRoomShell(texNightBokeh));
  s4.add(new THREE.AmbientLight('#6f89c4', 0.55));
  const s4Moon = new THREE.DirectionalLight('#86aaff', 1.1);
  s4Moon.position.set(2.5, 4.0, -2.0);
  s4.add(s4Moon);
  const s4NightLamp = new THREE.PointLight('#ffbd78', 1.6, 10);
  s4NightLamp.position.set(-2.3, 1.9, -1.2);
  s4.add(s4NightLamp);

  const s4BedObj = createRealisticBed(-0.2, -0.55);
  s4.add(s4BedObj.bed);

  const s4Sasha = createCharacter({ outfit: 'home', withChain: false });
  s4Sasha.root.position.set(-0.2, 0.94, 0.14);
  s4Sasha.root.rotation.x = -Math.PI / 2 + 0.06;
  s4Sasha.setMood('sleep');
  s4Sasha.leftArm.shoulder.rotation.set(-0.18, 0, -0.2);
  s4Sasha.leftArm.elbow.rotation.set(-0.45, 0, 0.12);
  s4Sasha.rightArm.shoulder.rotation.set(-0.18, 0, 0.2);
  s4Sasha.rightArm.elbow.rotation.set(-0.45, 0, -0.12);
  s4Sasha.leftLeg.hip.rotation.x = -0.32; s4Sasha.leftLeg.knee.rotation.x = 0.7;
  s4Sasha.rightLeg.hip.rotation.x = -0.32; s4Sasha.rightLeg.knee.rotation.x = 0.7;
  s4.add(s4Sasha.root);

  // Live 3D Dream Cloud Mini-Scene (Snowy Bench Hug)
  const dreamRT = new THREE.WebGLRenderTarget(640, 440, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const dreamScene = new THREE.Scene();
  dreamScene.background = new THREE.Color('#273b6b');
  const dreamCam = new THREE.PerspectiveCamera(42, 640 / 440, 0.1, 40);
  dreamCam.position.set(0, 1.55, 4.55);
  dreamCam.lookAt(0, 1.25, 0);

  dreamScene.add(new THREE.HemisphereLight('#d6e6ff', '#5d6b8f', 1.25));
  const dKey = new THREE.DirectionalLight('#fff0d6', 1.2); dKey.position.set(2, 4, 4);
  dreamScene.add(dKey);

  const dGround = box(10, 0.3, 8, mat('#eaf3ff', 0.85, 0), false, false); dGround.position.y = -0.15;
  dreamScene.add(dGround);
  dreamScene.add(createPineTree(-2.25, -1.6, 0.85));
  dreamScene.add(createPineTree(2.25, -1.5, 0.9));
  dreamScene.add(createStreetLamp(1.65, -0.9));

  const bench = new THREE.Group();
  const benchWood = new THREE.MeshStandardMaterial({ map: texWoodDesk, roughness: 0.5 });
  const benchIron = mat('#2a2f3d', 0.4, 0.7);
  const seat = box(2.2, 0.1, 0.62, benchWood); seat.position.set(0, 0.55, 0);
  const backrest = box(2.2, 0.52, 0.09, benchWood); backrest.position.set(0, 0.96, -0.28); backrest.rotation.x = -0.12;
  const bLegL = box(0.1, 0.55, 0.55, benchIron); bLegL.position.set(-0.92, 0.275, 0);
  const bLegR = bLegL.clone(); bLegR.position.x = 0.92;
  bench.add(seat, backrest, bLegL, bLegR);
  dreamScene.add(bench);

  const dSasha = createCharacter({ outfit: 'winter', cap: 'beanie' });
  dSasha.root.position.set(-0.42, 0.04, 0.02); dSasha.root.rotation.y = 0.14;
  dSasha.setMood('happy');
  dSasha.leftLeg.hip.rotation.x = -1.42; dSasha.leftLeg.knee.rotation.x = 1.42;
  dSasha.rightLeg.hip.rotation.x = -1.42; dSasha.rightLeg.knee.rotation.x = 1.42;
  dSasha.rightArm.shoulder.rotation.set(-0.18, 0.18, 1.02); dSasha.rightArm.elbow.rotation.set(-0.4, 0, -0.45);
  dSasha.leftArm.shoulder.rotation.set(-0.55, 0, -0.15); dSasha.leftArm.elbow.rotation.set(-0.65, 0, 0.2);
  dSasha.headPivot.rotation.set(0.04, 0.14, -0.08);
  dreamScene.add(dSasha.root);

  const dSonya = createCharacter({ outfit: 'winter', isGirl: true, cap: 'beanie' });
  dSonya.root.position.set(0.42, 0.04, 0.04); dSonya.root.rotation.y = -0.14;
  dSonya.setMood('happy');
  dSonya.leftLeg.hip.rotation.x = -1.42; dSonya.leftLeg.knee.rotation.x = 1.42;
  dSonya.rightLeg.hip.rotation.x = -1.42; dSonya.rightLeg.knee.rotation.x = 1.42;
  dSonya.leftArm.shoulder.rotation.set(-0.42, -0.22, -0.92); dSonya.leftArm.elbow.rotation.set(-0.65, 0, 0.35);
  dSonya.rightArm.shoulder.rotation.set(-0.52, 0, 0.18); dSonya.rightArm.elbow.rotation.set(-0.75, 0, -0.2);
  dSonya.headPivot.rotation.set(0.04, -0.14, 0.1);
  dreamScene.add(dSonya.root);

  const dreamSnow = createSnowSystem(160, 7, 6);
  dreamScene.add(dreamSnow);

  const dreamHearts = [];
  for (let i = 0; i < 6; i++) {
    const h = createHeart3D(i % 2 === 0 ? '#ff6389' : '#ffd166', 0.17 + Math.random() * 0.09);
    const sideX = (i % 2 === 0 ? -1 : 1) * (0.95 + Math.random() * 0.65);
    h.position.set(sideX, 1.85 + Math.random() * 0.85, -0.15);
    h.userData = { speed: 0.35 + Math.random() * 0.25, offset: Math.random() * 6 };
    dreamScene.add(h);
    dreamHearts.push(h);
  }

  function createDreamCloudGroup() {
    const g = new THREE.Group();
    const maskC = document.createElement('canvas'); maskC.width = 640; maskC.height = 440;
    const mg = maskC.getContext('2d');
    const borderC = document.createElement('canvas'); borderC.width = 640; borderC.height = 440;
    const bg = borderC.getContext('2d');

    const puffs = [
      [155, 165, 92], [265, 118, 102], [388, 122, 102], [492, 175, 90],
      [512, 265, 84], [430, 326, 86], [312, 342, 92], [195, 324, 86], [128, 255, 84]
    ];
    mg.fillStyle = '#000'; mg.fillRect(0, 0, 640, 440);
    mg.fillStyle = '#fff';
    puffs.forEach(([x, y, r]) => { mg.beginPath(); mg.arc(x, y, r - 18, 0, Math.PI * 2); mg.fill(); });
    mg.fillRect(150, 145, 340, 165);

    bg.clearRect(0, 0, 640, 440);
    bg.fillStyle = '#181c28';
    puffs.forEach(([x, y, r]) => { bg.beginPath(); bg.arc(x, y, r + 6, 0, Math.PI * 2); bg.fill(); });
    bg.fillStyle = '#ffffff';
    puffs.forEach(([x, y, r]) => { bg.beginPath(); bg.arc(x, y, r - 2, 0, Math.PI * 2); bg.fill(); });
    bg.globalCompositeOperation = 'destination-out';
    puffs.forEach(([x, y, r]) => { bg.beginPath(); bg.arc(x, y, r - 19, 0, Math.PI * 2); bg.fill(); });
    bg.fillRect(155, 150, 330, 155);
    bg.globalCompositeOperation = 'source-over';

    const alphaTex = new THREE.CanvasTexture(maskC);
    const borderTex = new THREE.CanvasTexture(borderC);
    borderTex.colorSpace = THREE.SRGBColorSpace;

    const portalMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.45, 2.38),
      new THREE.MeshBasicMaterial({ map: dreamRT.texture, alphaMap: alphaTex, transparent: true })
    );
    const frameMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.45, 2.38),
      new THREE.MeshBasicMaterial({ map: borderTex, transparent: true })
    );
    frameMesh.position.z = 0.012;
    g.add(portalMesh, frameMesh);

    function makeDot(r, x, y) {
      const d = new THREE.Group();
      const outer = new THREE.Mesh(new THREE.CircleGeometry(r + 0.025, 20), new THREE.MeshBasicMaterial({ color: '#181c28' }));
      const inner = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      inner.position.z = 0.005;
      d.add(outer, inner);
      d.position.set(x, y, 0.02);
      return d;
    }
    g.add(makeDot(0.12, -0.14, -1.08), makeDot(0.08, -0.05, -1.32), makeDot(0.05, 0.01, -1.50));
    return { group: g };
  }

  const dreamCloud = createDreamCloudGroup();
  dreamCloud.group.position.set(-0.2, 2.55, -1.05);
  dreamCloud.group.rotation.x = 0.08;
  dreamCloud.group.scale.setScalar(0.001);
  s4.add(dreamCloud.group);
  scene.add(s4);

  // ---------------- SCENE 5: Window Fireworks + Over-the-Shoulder "С Новым годом ❤️" ----------------
  const s5 = new THREE.Group();
  s5.add(createRoomShell(null, { openWindow: true }));
  s5.add(new THREE.AmbientLight('#7a8db8', 0.55));
  const s5Warm = new THREE.PointLight('#ffca88', 1.7, 10); s5Warm.position.set(-2.2, 2.5, 1.5);
  s5.add(s5Warm);
  const s5FwLight = new THREE.PointLight('#ff8aa8', 2.5, 18); s5FwLight.position.set(0, 3.5, -5.0);
  s5.add(s5FwLight);

  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(28, 16), new THREE.MeshBasicMaterial({ map: texNightBokeh }));
  skyPlane.position.set(0, 3.6, -12.5);
  s5.add(skyPlane);

  const fwBursts = [];
  const fwPalette = ['#ffd166', '#ff4f7d', '#ff9e44', '#5ce1e6', '#d883ff', '#ffe66d'];
  let fwColorIdx = 0;

  const sparkCanvas = document.createElement('canvas'); sparkCanvas.width = 64; sparkCanvas.height = 64;
  const sg = sparkCanvas.getContext('2d');
  const sGrad = sg.createRadialGradient(32, 32, 2, 32, 32, 30);
  sGrad.addColorStop(0, 'rgba(255,255,255,1)');
  sGrad.addColorStop(0.35, 'rgba(255,255,255,0.92)');
  sGrad.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = sGrad; sg.fillRect(0, 0, 64, 64);
  const sparkTex = new THREE.CanvasTexture(sparkCanvas);

  function spawnFirework(forcedX) {
    const count = 95;
    const cx = forcedX !== undefined ? forcedX : (-1.1 + Math.random() * 3.1);
    const cy = 2.1 + Math.random() * 1.55;
    const cz = -5.2 - Math.random() * 1.8;
    const col = fwPalette[fwColorIdx++ % fwPalette.length];
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = cx; positions[i * 3 + 1] = cy; positions[i * 3 + 2] = cz;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.1 + Math.random() * 1.9;
      velocities.push(new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed,
        Math.sin(phi) * Math.sin(theta) * speed
      ));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({
      color: col, map: sparkTex, size: 0.34, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const pts = new THREE.Points(geo, m);
    s5.add(pts);
    s5FwLight.color.set(col);
    s5FwLight.intensity = 4.6;
    fwBursts.push({ pts, velocities, age: 0, life: 2.3 });
  }

  let fwSpawnTimer = 0;
  function updateFireworks(dt) {
    fwSpawnTimer -= dt;
    if (fwSpawnTimer <= 0) {
      spawnFirework();
      fwSpawnTimer = 0.42 + Math.random() * 0.35;
    }
    s5FwLight.intensity = Math.max(1.4, s5FwLight.intensity - dt * 3.0);
    for (let b = fwBursts.length - 1; b >= 0; b--) {
      const fw = fwBursts[b];
      fw.age += dt;
      const arr = fw.pts.geometry.attributes.position.array;
      for (let i = 0; i < fw.velocities.length; i++) {
        fw.velocities[i].y -= 1.05 * dt;
        fw.velocities[i].multiplyScalar(0.985);
        arr[i * 3] += fw.velocities[i].x * dt;
        arr[i * 3 + 1] += fw.velocities[i].y * dt;
        arr[i * 3 + 2] += fw.velocities[i].z * dt;
      }
      fw.pts.geometry.attributes.position.needsUpdate = true;
      fw.pts.material.opacity = Math.max(0, 1 - fw.age / fw.life);
      if (fw.age >= fw.life) {
        s5.remove(fw.pts); fw.pts.geometry.dispose(); fw.pts.material.dispose();
        fwBursts.splice(b, 1);
      }
    }
  }

  const s5Sasha = createCharacter({ outfit: 'home', withChain: false });
  s5Sasha.root.position.set(-0.62, 0, -1.05);
  s5Sasha.root.rotation.y = Math.PI - 0.22;
  s5Sasha.setMood('happy');
  s5.add(s5Sasha.root);

  const s5Phone = createSmartPhone3D(1.18);
  s5Phone.group.position.set(-0.22, 1.46, -1.62);
  s5Phone.group.rotation.set(-0.14, 0.28, 0);
  s5.add(s5Phone.group);
  scene.add(s5);

  const sceneGroups = [s0, s1, s2, s3, s4, s5];
  const sceneBgColors = ['#11182c', '#1c1826', '#162544', '#231b26', '#0e1630', '#0c1328'];

  // ---------------- UI Helpers ----------------
  function setSubtitle(text) {
    if (subtitleText.textContent !== text) subtitleText.textContent = text;
  }

  function showBubble(html, show = true) {
    if (!show) { comicBubble.classList.add('hidden'); return; }
    bubbleContent.innerHTML = html;
    comicBubble.classList.remove('hidden');
  }

  function setActiveScene(idx) {
    sceneGroups.forEach((g, i) => { g.visible = (i === idx); });
    const bg = new THREE.Color(sceneBgColors[idx]);
    scene.background = bg;
    scene.fog.color.copy(bg);
    if (idx !== 5) finaleCard.classList.add('hidden');
    showBubble('', false);
    camSnapNext = true;
  }

  function getSceneState(totalT) {
    let acc = 0;
    for (let i = 0; i < SCENES.length; i++) {
      if (totalT < acc + SCENES[i].duration || i === SCENES.length - 1) {
        return { idx: i, localT: Math.min(totalT - acc, SCENES[i].duration), dur: SCENES[i].duration };
      }
      acc += SCENES[i].duration;
    }
    return { idx: 0, localT: 0, dur: SCENES[0].duration };
  }

  function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
  function smooth(t) { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); }

  // =====================================================================
  // FILM CHOREOGRAPHY
  // =====================================================================
  let lastPhoneDraw = 0;
  let lastPuffTime = 0;

  function updateStory(t, timeSec, dt) {
    const { idx, localT } = getSceneState(t);
    if (idx !== currentSceneIdx) {
      currentSceneIdx = idx;
      lastBeatKey = '';
      setActiveScene(idx);
    }

    // -------------------- SCENE 0: Rain -> Realistic Bed -> Phone -> HEART EYES! -> Reply --------------------
    if (idx === 0) {
      const pos = s0Rain.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] -= 0.095; pos[i] -= 0.016;
        if (pos[i + 1] < 1.35) { pos[i + 1] = 3.7; pos[i] = 0.2 + Math.random() * 2.9; }
      }
      s0Rain.geometry.attributes.position.needsUpdate = true;

      // Subtle realistic breathing in bed!
      const breath = Math.sin(timeSec * 1.7);
      s0BedObj.blanketGroup.scale.y = 1 + breath * 0.032;
      s0Sasha.torso.position.y = 1.1 + breath * 0.012;

      // Phone held naturally screen-facing-Sasha above his chest, both hands gripping outer bezels!
      s0Phone.group.position.set(-0.6, 1.74 + breath * 0.014, -0.82);
      s0Phone.group.rotation.set(0.24, Math.PI, 0);
      gripPhoneWithIK(s0Sasha, s0Phone.group, timeSec, localT >= 13.2);

      if (localT < 3.2) {
        setCameraGoal(1.55, 2.5, 0.85, 1.65, 2.5, -2.3);
        s0Sasha.setMood('neutral', timeSec);
        showBubble('', false);
        setSubtitle('');
      } else if (localT < 6.8) {
        setCameraGoal(1.22, 2.38, 0.65, -0.6, 1.48, -1.08);
        s0Sasha.setMood('neutral', timeSec);
        s0Sasha.headPivot.rotation.set(0.1, Math.sin(timeSec * 0.7) * 0.04, 0);
        if (timeSec - lastPhoneDraw > 0.08) {
          s0Phone.render('reels', { t: timeSec });
          lastPhoneDraw = timeSec;
        }
        setSubtitle('');
      } else if (localT < 10.6) {
        if (lastBeatKey !== 's0-notif') {
          lastBeatKey = 's0-notif';
          s0Phone.render('reels_notif', { t: timeSec });
          showBubble('<span class="bubble-sender">💌 Уведомление</span><div class="bubble-msg">Соня написала!</div>', true);
        }
        setCameraGoal(-0.56, 1.94, -1.56, -0.6, 1.74, -0.82);
        s0Sasha.setMood('smile', timeSec);
        setSubtitle('«Ого... она написала»');
      } else if (localT < 13.2) {
        // CAMERA TURNS BACK TO SASHA — HIS EYES TURN INTO HEARTS (😍)!
        showBubble('', false);
        setCameraGoal(0.62, 2.25, -0.05, -0.6, 1.42, -1.42);
        s0Sasha.setMood('heart_eyes', timeSec);
        // Joyful head spring tilt when seeing her message!
        const joy = smooth((localT - 10.6) / 0.5);
        s0Sasha.headPivot.rotation.set(-0.08 * joy, 0.14 * joy, Math.sin(timeSec * 5) * 0.04);
        setSubtitle('«И сразу так тепло внутри»');
      } else {
        const draftFull = 'Привет! Уже намного лучше ✨';
        const chars = Math.floor(Math.min(1, (localT - 13.2) / 2.6) * draftFull.length);
        const sent = localT > 15.8;
        if (timeSec - lastPhoneDraw > 0.09) {
          s0Phone.render('chat', {
            t: timeSec,
            messages: sent
              ? [{ text: 'Привет! Как вечер? 🌧️✨', out: false }, { text: draftFull, out: true }]
              : [{ text: 'Привет! Как вечер? 🌧️✨', out: false }],
            draft: sent ? '' : draftFull.slice(0, chars),
            keyIdx: sent ? -1 : (chars * 5) % 26
          });
          lastPhoneDraw = timeSec;
        }
        setCameraGoal(-0.56, 1.94, -1.56, -0.6, 1.74, -0.82);
        s0Sasha.setMood('happy', timeSec);
        setSubtitle('');
      }
    }

    // -------------------- SCENE 1: Coding -> Short Buzz -> Grabs Phone -> Clean Unobstructed POV --------------------
    if (idx === 1) {
      if (localT < 5.0) {
        s1Sasha.headPivot.visible = true;
        s1Sasha.torso.visible = true;
        if (lastBeatKey !== 's1-code') {
          lastBeatKey = 's1-code';
          s1Phone.render('lock_notif', { time: '23:02', line1: 'Режим фокуса', line2: 'Пишу код...' });
        }
        setCameraGoal(1.45, 2.25, 2.75, -0.45, 1.48, -0.2);
        s1Sasha.root.rotation.y = 0.18;
        s1Sasha.setMood('focused', timeSec);
        s1Sasha.headPivot.rotation.set(0.16, 0.08 + Math.sin(timeSec * 1.1) * 0.04, 0);

        solveArmIK(s1Sasha, s1Sasha.leftArm, -1, new THREE.Vector3(-0.42, 1.18 + Math.sin(timeSec * 18) * 0.015, 0.08));
        solveArmIK(s1Sasha, s1Sasha.rightArm, 1, new THREE.Vector3(-0.08, 1.18 + Math.cos(timeSec * 18) * 0.015, 0.08));
        s1Sasha.leftArm.fingers.rotation.x = 0.25 + Math.sin(timeSec * 18) * 0.22;
        s1Sasha.rightArm.fingers.rotation.x = 0.25 + Math.cos(timeSec * 18) * 0.22;

        s1Phone.group.position.set(-1.08, 1.09, 0.15);
        s1Phone.group.rotation.set(-Math.PI / 2, 0, 0.22);
        setSubtitle('');
      } else if (localT < 7.4) {
        s1Sasha.headPivot.visible = true;
        s1Sasha.torso.visible = true;
        if (lastBeatKey !== 's1-buzz') {
          lastBeatKey = 's1-buzz';
          s1Phone.render('lock_notif', { time: '23:02', line1: 'Ты всё ещё кодишь?', line2: 'Не забывай отдыхать 💛' });
        }
        const buzzT = localT - 5.0;
        const isBuzzing = (buzzT < 0.28) || (buzzT > 0.46 && buzzT < 0.74);
        const buzz = isBuzzing ? Math.sin(timeSec * 52) * 0.012 : 0;
        s1Phone.group.position.set(-1.08 + buzz, 1.09, 0.15);
        s1Phone.group.rotation.set(-Math.PI / 2, 0, 0.22);
        setCameraToPhone(s1Phone.group, 0.86, 0.06, -0.05);
        s1Sasha.root.rotation.y = 0.18;
        s1Sasha.setMood('smile', timeSec);
        s1Sasha.headPivot.rotation.set(0.22, -0.52, 0);
        setSubtitle('«Всё остальное подождёт»');
      } else if (localT < 9.4) {
        s1Sasha.headPivot.visible = true;
        s1Sasha.torso.visible = true;
        const grabP = smooth((localT - 7.4) / 1.45);
        s1Sasha.root.rotation.y = lerp(0.18, 0.28, grabP);
        s1Phone.group.position.set(
          lerp(-1.08, -0.42, grabP),
          lerp(1.09, 1.48, grabP),
          lerp(0.15, -0.08, grabP)
        );
        s1Phone.group.rotation.set(
          lerp(-Math.PI / 2, -0.14, grabP),
          lerp(0, Math.PI + 0.28, grabP),
          lerp(0.22, 0, grabP)
        );
        if (grabP < 0.45) {
          solveArmIK(s1Sasha, s1Sasha.rightArm, 1, new THREE.Vector3(-0.22, 1.18, 0.05));
          gripPhoneWithIK(s1Sasha, s1Phone.group, timeSec, false, -1);
        } else {
          gripPhoneWithIK(s1Sasha, s1Phone.group, timeSec, false, 0);
        }
        s1Sasha.headPivot.rotation.set(0.16, 0.05, 0);
        s1Sasha.setMood('happy', timeSec);
        setCameraGoal(0.85, 2.15, 2.05, -0.46, 1.48, -0.25);
        setSubtitle('');
      } else {
        // Symmetric POV: head & torso hidden so NOTHING (no ring/chain/head) ever blocks the keyboard!
        s1Sasha.headPivot.visible = false;
        s1Sasha.torso.visible = false;
        s1Sasha.root.rotation.y = 0.28;
        s1Phone.group.position.set(-0.42, 1.48, -0.08);
        s1Phone.group.rotation.set(-0.14, Math.PI + 0.28, 0);
        gripPhoneWithIK(s1Sasha, s1Phone.group, timeSec, true, 0);

        const reply = 'Для тебя всегда есть перерыв) ❤️';
        const chars = Math.floor(Math.min(1, (localT - 9.4) / 3.4) * reply.length);
        const sent = localT > 13.0;
        if (timeSec - lastPhoneDraw > 0.09) {
          s1Phone.render('chat', {
            t: timeSec,
            messages: sent
              ? [{ text: 'Ты всё ещё кодишь? Не забывай отдыхать 💛', out: false }, { text: reply, out: true }]
              : [{ text: 'Ты всё ещё кодишь? Не забывай отдыхать 💛', out: false }],
            draft: sent ? '' : reply.slice(0, chars),
            keyIdx: sent ? -1 : (chars * 7) % 26
          });
          lastPhoneDraw = timeSec;
        }
        setCameraToPhone(s1Phone.group, 0.78, 0, 0.02);
        setSubtitle('');
      }
    }

    // -------------------- SCENE 2: Snow Walk -> 2-STROKE FOOT-DRAWN HEART (from top cleft down both sides!) -> POV Photo + Flash ----------------
    if (idx === 2) {
      const pos = s2Snow.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] -= 0.025; pos[i] += Math.sin(timeSec + i) * 0.004;
        if (pos[i + 1] < 0) pos[i + 1] = 7.5;
      }
      s2Snow.geometry.attributes.position.needsUpdate = true;
      updateSnowPuffs(dt);

      // Lively dog breathing & tail wagging!
      s2Dog.tailPivot.rotation.z = Math.sin(timeSec * 12) * 0.45;
      s2Dog.body.scale.y = 1 + Math.sin(timeSec * 4) * 0.03;

      if (localT < 8.0) {
        s2Sasha.headPivot.visible = true;
        s2Sasha.torso.visible = true;
        s2Sasha.leftArm.shoulder.visible = true;
        s2Sasha.rightArm.shoulder.visible = true;

        // 2-STROKE HEART DRAWING:
        // 0.00..0.44: Top cleft (angle=0) -> Right lobe -> Bottom tip (angle=+PI)
        // 0.44..0.56: Lift foot off snow & return smoothly to exact same Top cleft (angle=0)
        // 0.56..1.00: Top cleft (angle=0) -> Left lobe -> Bottom tip (angle=-PI)
        const drawP = Math.max(0, Math.min(1, (localT - 0.5) / 7.0));
        let s1Frac = 0, s2Frac = 0;
        let bootTargetX = 0, bootTargetZ = 0.90, bootY = 0.08;
        let isDrawingNow = false;

        if (drawP <= 0.44) {
          s1Frac = smooth(drawP / 0.44);
          const pt = heartAtAngle(s1Frac * Math.PI);
          bootTargetX = pt.wx; bootTargetZ = pt.wz; bootY = 0.08;
          isDrawingNow = drawP > 0.02;
        } else if (drawP <= 0.56) {
          s1Frac = 1;
          const ret = smooth((drawP - 0.44) / 0.12);
          const pTip = heartAtAngle(Math.PI);
          const pCleft = heartAtAngle(0);
          bootTargetX = lerp(pTip.wx, pCleft.wx, ret);
          bootTargetZ = lerp(pTip.wz, pCleft.wz, ret);
          bootY = 0.08 + Math.sin(ret * Math.PI) * 0.24; // lifts foot realistically off the snow!
        } else {
          s1Frac = 1;
          s2Frac = smooth((drawP - 0.56) / 0.44);
          const pt = heartAtAngle(-s2Frac * Math.PI);
          bootTargetX = pt.wx; bootTargetZ = pt.wz; bootY = 0.08;
          isDrawingNow = drawP < 0.98;
        }

        updateSnowHeartTwoStrokes(s1Frac, s2Frac);
        if (isDrawingNow && timeSec - lastPuffTime > 0.11) {
          spawnSnowPuff(bootTargetX, bootTargetZ);
          lastPuffTime = timeSec;
        }

        // Shift Sasha naturally to stay right behind his drawing boot with realistic balance lean!
        const desiredBodyX = bootTargetX * 0.48 - 0.18;
        const desiredBodyZ = Math.min(-0.18, bootTargetZ - 0.62);
        s2Sasha.root.position.set(desiredBodyX, 0, desiredBodyZ);
        s2Sasha.root.rotation.y = Math.atan2(bootTargetX - desiredBodyX, bootTargetZ - desiredBodyZ) * 0.65;
        // Lean slightly away from extended leg for natural physical balance!
        s2Sasha.torso.rotation.z = -(bootTargetX - desiredBodyX) * 0.18;
        s2Sasha.torso.rotation.x = 0.08;

        // Standing left leg firmly planted on snow, RIGHT LEG driven by real 2-bone IK right onto the snow heart stroke!
        s2Sasha.leftLeg.hip.rotation.set(0.06, 0, 0);
        s2Sasha.leftLeg.knee.rotation.set(0.08, 0, 0);
        solveLegIK(s2Sasha, s2Sasha.rightLeg, 1, new THREE.Vector3(bootTargetX, bootY, bootTargetZ));

        // Arms slightly out for physical balance on slippery snow!
        s2Sasha.leftArm.shoulder.rotation.set(-0.18, 0, -0.36);
        s2Sasha.leftArm.elbow.rotation.set(-0.32, 0, 0);
        s2Sasha.rightArm.shoulder.rotation.set(-0.14, 0, 0.42);
        s2Sasha.rightArm.elbow.rotation.set(-0.28, 0, 0);
        s2Sasha.headPivot.rotation.set(0.42, 0, 0);
        s2Sasha.setMood('smile', timeSec);

        // Dog watches Sasha's boot curiously!
        s2Dog.head.rotation.y = Math.sin(drawP * Math.PI * 2) * 0.25;
        s2Dog.head.rotation.x = 0.22;

        s2FingerHand.group.visible = false;
        s2Phone.group.visible = false;
        s2Leash.visible = true;
        setCameraGoal(0.62, 2.75, 4.95, 0.05, 0.72, 0.42);
        setSubtitle('');
      } else if (localT < 12.6) {
        // TRUE FIRST-PERSON TOP-DOWN POV FROM SASHA'S SIDE!
        updateSnowHeartTwoStrokes(1, 1);
        s2Sasha.torso.rotation.set(0, 0, 0);
        s2Sasha.root.position.set(0.0, 0, -0.12);
        s2Sasha.root.rotation.y = 0;
        s2Sasha.rightLeg.hip.rotation.set(0, 0, 0);
        s2Sasha.rightLeg.knee.rotation.set(0, 0, 0);
        s2Sasha.headPivot.visible = false;
        s2Sasha.torso.visible = false;
        s2Sasha.leftArm.shoulder.visible = false;
        s2Sasha.rightArm.shoulder.visible = false;

        s2Leash.visible = false;
        s2FingerHand.group.visible = true;
        s2FingerHand.group.rotation.set(-Math.PI / 2, 0, Math.PI - 0.24);
        s2FingerHand.miniHeart.rotation.set(0, 0, Math.sin(timeSec * 3) * 0.1);
        const enterP = smooth((localT - 8.2) / 1.0);
        // Pulled closer toward Sasha so only the realistic fingers and a bit of wrist peek in from the edge!
        s2FingerHand.group.position.set(lerp(-0.98, -0.28, enterP), 1.04, lerp(-0.18, 0.16, enterP));
        s2Phone.group.visible = false;

        setCameraGoal(0.0, 2.25, 0.04, 0.0, 0.02, 0.78);

        if (localT > 11.7 && lastBeatKey !== 's2-flash') {
          lastBeatKey = 's2-flash';
          triggerCameraFlash();
        }
        setSubtitle('');
      } else {
        // Symmetric POV into 3D phone showing sent photo with smileys!
        s2Sasha.torso.rotation.set(0, 0, 0);
        s2Sasha.headPivot.visible = false;
        s2Sasha.torso.visible = false;
        s2Sasha.leftArm.shoulder.visible = true;
        s2Sasha.rightArm.shoulder.visible = true;
        updateSnowHeartTwoStrokes(1, 1);
        s2Leash.visible = false;
        s2FingerHand.group.visible = false;
        s2Phone.group.visible = true;
        s2Sasha.root.position.set(-0.36, 0, -0.35);
        s2Sasha.root.rotation.y = 0.25;
        s2Phone.group.position.set(-0.22, 1.48, 0.22);
        s2Phone.group.rotation.set(-0.14, Math.PI + 0.25, 0);
        gripPhoneWithIK(s2Sasha, s2Phone.group, timeSec, false, 0);

        const replied = localT > 16.0;
        if (lastBeatKey !== 's2-send') {
          lastBeatKey = 's2-send';
          s2Phone.render('photo_sent', { replied: false });
        }
        if (replied && lastBeatKey !== 's2-replied') {
          lastBeatKey = 's2-replied';
          s2Phone.render('photo_sent', { replied: true });
        }
        setCameraToPhone(s2Phone.group, 0.80, 0, 0.02);
        setSubtitle('');
      }
    }

    // -------------------- SCENE 3: Wrapping Gifts at Desk --------------------
    if (idx === 3) {
      if (lastBeatKey !== 's3-init') {
        lastBeatKey = 's3-init';
        showBubble('<span class="bubble-emoji">🎁✨</span><div class="bubble-msg">Упаковываю для Сони!</div>', true);
      }
      setCameraGoal(1.45, 2.28, 3.25, -0.08, 1.38, -0.05);
      s3Sasha.setMood(localT > 5.5 ? 'happy' : 'smile', timeSec);
      s3Sasha.headPivot.rotation.set(0.22, Math.sin(timeSec * 1.4) * 0.14, 0);

      const giftLift = localT > 8.2 ? Math.sin(timeSec * 3) * 0.05 + 0.05 : 0;
      mainGift.group.position.y = 1.08 + giftLift;
      solveArmIK(s3Sasha, s3Sasha.leftArm, -1, new THREE.Vector3(-0.36, 1.46 + giftLift + Math.sin(timeSec * 5) * 0.04, 0.04));
      solveArmIK(s3Sasha, s3Sasha.rightArm, 1, new THREE.Vector3(0.20, 1.46 + giftLift + Math.cos(timeSec * 5) * 0.04, 0.04));
      s3Sasha.leftArm.fingers.rotation.x = 0.5 + Math.sin(timeSec * 6) * 0.2;
      s3Sasha.rightArm.fingers.rotation.x = 0.5 + Math.cos(timeSec * 6) * 0.2;

      const bowScale = smooth((localT - 5.0) / 0.8);
      mainGift.bow.scale.setScalar(Math.max(0.01, bowScale));

      setSubtitle('');
    }

    // -------------------- SCENE 4: Realistic Sleeping at Night + Foot-of-Bed Camera + Live 3D Dream Cloud! --------------------
    if (idx === 4) {
      const breath = Math.sin(timeSec * 1.5);
      s4BedObj.blanketGroup.scale.y = 1 + breath * 0.04;
      s4Sasha.torso.position.y = 1.1 + breath * 0.015;

      const sp = dreamSnow.geometry.attributes.position.array;
      for (let i = 0; i < sp.length; i += 3) {
        sp[i + 1] -= 0.018; sp[i] += Math.sin(timeSec + i) * 0.003;
        if (sp[i + 1] < 0) sp[i + 1] = 5.0;
      }
      dreamSnow.geometry.attributes.position.needsUpdate = true;

      dSasha.headPivot.rotation.z = -0.08 + Math.sin(timeSec * 1.5) * 0.035;
      dSonya.headPivot.rotation.z = 0.1 - Math.sin(timeSec * 1.5) * 0.035;
      dreamHearts.forEach(h => {
        h.position.y += 0.006 * h.userData.speed;
        if (h.position.y > 2.8) h.position.y = 1.65;
        h.rotation.y = timeSec * 1.4 + h.userData.offset;
      });

      const cloudP = smooth((localT - 2.0) / 1.3);
      dreamCloud.group.scale.setScalar(Math.max(0.001, cloudP * 0.82));
      dreamCloud.group.position.y = 2.52 + Math.sin(timeSec * 1.6) * 0.05;

      setCameraGoal(
        -0.2 + Math.sin(timeSec * 0.25) * 0.18,
        lerp(2.75, 2.95, cloudP),
        lerp(3.55, 4.45, cloudP),
        -0.2,
        lerp(1.25, 1.88, cloudP),
        -0.85
      );

      setSubtitle(localT < 2.6
        ? ''
        : '«Как же мне хочется, чтобы мы сейчас были вот так... ♥»'
      );
    }

    // -------------------- SCENE 5: Window Fireworks + Over-the-Shoulder Phone "С Новым годом ❤️" --------------------
    if (idx === 5) {
      if (lastBeatKey === '') {
        lastBeatKey = 's5-start';
        spawnFirework(0.6);
        spawnFirework(1.5);
      }
      updateFireworks(dt);

      if (localT < 4.0) {
        s5Sasha.leftArm.shoulder.rotation.set(-0.15, 0, -0.1);
        s5Sasha.leftArm.elbow.rotation.set(-0.25, 0, 0);
        s5Sasha.rightArm.shoulder.rotation.set(-0.15, 0, 0.1);
        s5Sasha.rightArm.elbow.rotation.set(-0.25, 0, 0);
        s5Sasha.headPivot.rotation.set(-0.12, Math.sin(timeSec * 0.7) * 0.18, 0);
        s5Phone.group.visible = false;
        finaleCard.classList.add('hidden');
        setCameraGoal(0.85, 2.05, 1.05, -0.05, 1.95, -3.5);
        setSubtitle('');
      } else {
        s5Phone.group.visible = true;
        s5Sasha.headPivot.rotation.set(0.18, -0.22, 0);

        const raiseP = smooth((localT - 4.0) / 0.85);
        s5Phone.group.position.set(-0.22, lerp(1.05, 1.46, raiseP), -1.62);
        s5Phone.group.rotation.set(-0.14, 0.28, 0);

        const msg = 'С Новым годом! ❤️✨';
        const typeStart = 5.0;
        const typeDur = 4.2;
        const chars = Math.floor(Math.max(0, Math.min(1, (localT - typeStart) / typeDur)) * msg.length);
        const sent = localT > 9.8;

        gripPhoneWithIK(s5Sasha, s5Phone.group, timeSec, chars > 0 && !sent, 0);
        if (sent && lastBeatKey !== 's5-sent') {
          lastBeatKey = 's5-sent';
          spawnFirework(0.8);
          spawnFirework(-0.6);
        }

        if (timeSec - lastPhoneDraw > 0.08) {
          s5Phone.render('chat', {
            t: timeSec,
            status: 'онлайн',
            messages: sent
              ? [{ text: 'Скоро полночь! ✨', out: false }, { text: msg, out: true }]
              : [{ text: 'Скоро полночь! ✨', out: false }],
            draft: sent ? '' : msg.slice(0, chars),
            keyIdx: sent ? -1 : (chars * 6) % 26
          });
          lastPhoneDraw = timeSec;
        }

        setCameraGoal(0.24, 1.62, -0.74, -0.22, 1.46, -1.62);

        if (localT > 11.2) {
          finaleCard.classList.remove('hidden');
          setSubtitle('«С Новым годом, моя Соня. ♥»');
        } else {
          finaleCard.classList.add('hidden');
          setSubtitle('');
        }
      }
    }
  }

  // ---------------- Pure Cinema Controls ----------------
  startBtn.addEventListener('click', () => {
    isStarted = true;
    isPlaying = true;
    introOverlay.classList.add('hidden');
    Music.start();
    lastTime = performance.now();
  });

  replayBtn.addEventListener('click', () => {
    elapsedTotal = 0;
    currentSceneIdx = -1;
    lastBeatKey = '';
    isPlaying = true;
    finaleCard.classList.add('hidden');
    Music.start();
  });

  // ---------------- Main Cinema Render Loop ----------------
  setActiveScene(0);
  updateStory(1.0, 0, 0.016);

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;
    const timeSec = now * 0.001;

    Music.update(dt);

    if (isStarted && isPlaying) {
      elapsedTotal += dt;
      if (elapsedTotal >= TOTAL_DURATION) {
        elapsedTotal = TOTAL_DURATION - 0.05;
        isPlaying = false;
      }
    }

    updateStory(elapsedTotal, timeSec, dt);

    if (camSnapNext) {
      camPosCurr.copy(camPosGoal);
      camLookCurr.copy(camLookGoal);
      camSnapNext = false;
    } else {
      const k = 1 - Math.exp(-dt * 4.4);
      camPosCurr.lerp(camPosGoal, k);
      camLookCurr.lerp(camLookGoal, k);
    }

    // Subtle organic cinema handheld camera breathing!
    camera.position.set(
      camPosCurr.x + Math.sin(timeSec * 0.75) * 0.012,
      camPosCurr.y + Math.cos(timeSec * 0.58) * 0.008,
      camPosCurr.z
    );
    camera.lookAt(camLookCurr);

    if (currentSceneIdx === 4) {
      renderer.setRenderTarget(dreamRT);
      renderer.render(dreamScene, dreamCam);
      renderer.setRenderTarget(null);
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();

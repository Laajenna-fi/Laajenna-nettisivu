(function initParticleGrounds() {
  "use strict";

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const THREE = window.THREE;

  const heroCanvas = document.getElementById("heroGroundParticles");
  const footerCanvas = document.getElementById("footerGroundParticles");
  const heroSection = document.getElementById("hero");
  const heroTitle = document.getElementById("heroHeadline");
  const scrollHint = document.querySelector(".scroll-indicator");
  const heroSub = document.querySelector(".hero-sub");
  const heroActions = document.querySelector(".hero-actions");

  if (!THREE || reducedMotion) return;

  function createGround(canvas, options) {
    if (!canvas) return null;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      canvas,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(options.background ?? 0x080c10);

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
    camera.position.set(0, 0.1, 2);
    camera.lookAt(0, 1.0, -6);

    const cols = options.cols ?? 260;
    const rows = options.rows ?? 120;
    const spreadX = options.spreadX ?? 50;
    const depth = options.depth ?? 50;
    const baseY = options.baseY ?? -0.5;
    const depthOffset = options.depthOffset ?? 4;
    const count = cols * rows;

    const positions = new Float32Array(count * 3);
    const randX = new Float32Array(count);
    const randY = new Float32Array(count);
    const randZ = new Float32Array(count);
    const randPhase = new Float32Array(count);
    const colorSeed = new Float32Array(count);
    // Per-particle noise for burst direction (used by spring sim)
    const noiseX = new Float32Array(count);
    const noiseZ = new Float32Array(count);

    // CPU spring sim state
    const velX = new Float32Array(count);
    const velY = new Float32Array(count);
    const velZ = new Float32Array(count);
    const offX = new Float32Array(count);
    const offY = new Float32Array(count);
    const offZ = new Float32Array(count);
    const disturb = new Float32Array(count);

    let index = 0;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = (col / (cols - 1) - 0.5) * spreadX;
        const z = -(row / (rows - 1)) * depth + depthOffset;

        positions[index * 3 + 0] = x;
        positions[index * 3 + 1] = baseY;
        positions[index * 3 + 2] = z;

        randX[index] = (Math.random() - 0.5) * 2.0;
        randY[index] = Math.random() * 0.5 + 0.5;
        randZ[index] = (Math.random() - 0.5) * 1.2;
        randPhase[index] = Math.random() * Math.PI * 2;
        colorSeed[index] = Math.random();
        noiseX[index] = (Math.random() - 0.5) * 2.0;
        noiseZ[index] = (Math.random() - 0.5) * 2.0;

        index += 1;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("aRandX", new THREE.BufferAttribute(randX, 1));
    geometry.setAttribute("aRandY", new THREE.BufferAttribute(randY, 1));
    geometry.setAttribute("aRandZ", new THREE.BufferAttribute(randZ, 1));
    geometry.setAttribute(
      "aRandPhase",
      new THREE.BufferAttribute(randPhase, 1),
    );
    geometry.setAttribute(
      "aColorSeed",
      new THREE.BufferAttribute(colorSeed, 1),
    );

    // Dynamic attributes updated every frame by the spring sim
    const offXAttr = new THREE.BufferAttribute(offX, 1);
    offXAttr.setUsage(THREE.DynamicDrawUsage);
    const offYAttr = new THREE.BufferAttribute(offY, 1);
    offYAttr.setUsage(THREE.DynamicDrawUsage);
    const offZAttr = new THREE.BufferAttribute(offZ, 1);
    offZAttr.setUsage(THREE.DynamicDrawUsage);
    const disturbAttr = new THREE.BufferAttribute(disturb, 1);
    disturbAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aOffX", offXAttr);
    geometry.setAttribute("aOffY", offYAttr);
    geometry.setAttribute("aOffZ", offZAttr);
    geometry.setAttribute("aDisturb", disturbAttr);

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: (options.pointSize ?? 2.8) * renderer.getPixelRatio() },
        uScroll: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uSize;
        uniform float uScroll;

        attribute float aRandX;
        attribute float aRandY;
        attribute float aRandZ;
        attribute float aRandPhase;
        attribute float aColorSeed;
        attribute float aOffX;
        attribute float aOffY;
        attribute float aOffZ;
        attribute float aDisturb;

        varying float vHeight;
        varying float vDepth;
        varying float vScroll;
        varying float vColorSeed;
        varying float vX;
        varying float vDisturb;

        void main() {
          vec3 pos = position;

          float w1 = sin(pos.x * 0.18 + uTime * 0.50) * 1.20;
          float w2 = sin(pos.z * 0.22 + uTime * 0.38) * 1.00;
          float w3 = sin(pos.x * 0.38 - pos.z * 0.28 + uTime * 0.65) * 0.70;
          float w4 = cos(pos.x * 0.22 + pos.z * 0.42 - uTime * 0.45) * 0.55;
          float w5 = sin(pos.x * 0.80 + pos.z * 0.60 + uTime * 1.10) * 0.22;
          float w6 = cos(pos.x * 1.10 - pos.z * 0.80 - uTime * 0.90) * 0.18;
          float wave = w1 + w2 + w3 + w4 + w5 + w6;

          float nz = clamp((-pos.z) / 50.0, 0.0, 1.0);
          wave *= smoothstep(0.0, 0.12, nz) * (1.0 - smoothstep(0.75, 1.0, nz));
          pos.y = wave - 6.0;

          // Apply CPU spring offset
          pos.x += aOffX;
          pos.y += aOffY;
          pos.z += aOffZ;

          vHeight    = wave;
          vColorSeed = aColorSeed;
          vX         = pos.x / 25.0;
          vDisturb   = aDisturb;

          float s       = pow(uScroll, 0.35);
          float stagger = clamp((s - aRandPhase * 0.05) / 0.85, 0.0, 1.0);
          pos.x += aRandX * stagger * 4.0;
          pos.y += aRandY * stagger * 3.0;
          pos.z += aRandZ * stagger * 2.0;
          vScroll = stagger;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          vDepth = -mvPosition.z;

          gl_PointSize = uSize * (32.0 / vDepth) * mix(1.0, 0.2, stagger);
          gl_Position  = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;

        varying float vHeight;
        varying float vDepth;
        varying float vScroll;
        varying float vColorSeed;
        varying float vX;
        varying float vDisturb;

        vec3 hsv2rgb(vec3 c) {
          vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
          vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
          return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
        }

        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float alpha = 1.0 - smoothstep(0.28, 0.50, d);

          float t            = clamp((vHeight + 2.0) / 4.5, 0.0, 1.0);
          float baseHue      = mix(0.60, 0.52, t);
          float lateralShift = vX * 0.06;
          float seedShift    = (vColorSeed - 0.5) * 0.10;
          float shimmer      = sin(uTime * 0.4 + vColorSeed * 6.28) * 0.03;
          float hue          = baseHue + lateralShift + seedShift + shimmer;
          float sat          = mix(0.15, 1.0, t);
          float specular     = pow(clamp(t, 0.0, 1.0), 4.0) * 0.6;
          float val          = mix(0.05, 0.92, t) + specular;

          vec3 col = hsv2rgb(vec3(hue, sat, val));
          col = mix(col, vec3(0.7, 1.0, 1.0), specular * 0.4);

          // Subtle cyan tint when disturbed — no harsh flash
          col = mix(col, vec3(0.4, 0.8, 1.0), vDisturb * 0.35);

          float fog          = 1.0 - smoothstep(18.0, 55.0, vDepth);
          float nearFade     = smoothstep(2.0, 6.0, vDepth);
          float disperseFade = 1.0 - pow(vScroll, 0.5);

          gl_FragColor = vec4(col, alpha * fog * nearFade * disperseFade * 0.92);
        }
      `,
      transparent: true,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(
        1,
        Math.round(rect.width || canvas.clientWidth || window.innerWidth),
      );
      const height = Math.max(
        1,
        Math.round(rect.height || canvas.clientHeight || window.innerHeight),
      );
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      material.uniforms.uSize.value =
        (options.pointSize ?? 2.8) * renderer.getPixelRatio();
    }

    // ── Spring sim knobs ───────────────────────────────────────
    const RADIUS = 5.0; // world-space cursor influence radius
    const STRENGTH = 0.35; // kick strength — keep low for subtlety
    const SPRING = 0.048; // return stiffness
    const DAMPING = 0.85; // velocity damping — lower = more oscillation

    function simulateSpring(cursorX, cursorZ, cursorSpeedSq) {
      // Only apply kicks when cursor is actually moving
      const isMoving = cursorSpeedSq > 0.0002;

      for (let i = 0; i < count; i++) {
        const bx = positions[i * 3 + 0];
        const bz = positions[i * 3 + 2];

        if (isMoving) {
          const dx = bx - cursorX;
          const dz = bz - cursorZ;
          const dist = Math.sqrt(dx * dx + dz * dz);

          if (dist < RADIUS) {
            const prox = 1 - dist / RADIUS;
            const speed = Math.min(Math.sqrt(cursorSpeedSq) * 4.0, 1.4);
            const force = prox * prox * STRENGTH * speed;
            const len = dist > 0.001 ? dist : 1;

            velX[i] += (dx / len + noiseX[i] * 0.1) * force;
            velY[i] += prox * force * 0.2;
            velZ[i] += (dz / len + noiseZ[i] * 0.1) * force * 0.5;
          }
        }

        // Spring always pulls back to rest, even while hovering still
        velX[i] += -offX[i] * SPRING;
        velY[i] += -offY[i] * SPRING;
        velZ[i] += -offZ[i] * SPRING;

        velX[i] *= DAMPING;
        velY[i] *= DAMPING;
        velZ[i] *= DAMPING;

        offX[i] += velX[i];
        offY[i] += velY[i];
        offZ[i] += velZ[i];

        // Disturb amount drives the colour tint
        const mag = Math.sqrt(
          offX[i] * offX[i] + offY[i] * offY[i] + offZ[i] * offZ[i],
        );
        disturb[i] = Math.min(mag / 1.5, 1.0);
      }

      offXAttr.needsUpdate = true;
      offYAttr.needsUpdate = true;
      offZAttr.needsUpdate = true;
      disturbAttr.needsUpdate = true;
    }

    return {
      _camera: camera,
      _mat: material,
      simulateSpring: options.scrollSensitive ? simulateSpring : null,
      resize,
      render(time, scrollValue) {
        material.uniforms.uTime.value = time;
        material.uniforms.uScroll.value =
          options.scrollSensitive === false ? 0 : scrollValue;
        renderer.render(scene, camera);
      },
    };
  }

  const instances = [];
  const heroInstance = createGround(heroCanvas, {
    scrollSensitive: true,
    background: 0x080c10,
    pointSize: 2.8,
  });
  const footerInstance = createGround(footerCanvas, {
    scrollSensitive: false,
    background: 0x080c10,
    pointSize: 2.5,
  });

  if (heroInstance) instances.push(heroInstance);
  if (footerInstance) instances.push(footerInstance);
  if (!instances.length) return;

  // ── Cursor world-space tracking ────────────────────────────
  const _ray = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();
  const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 6);
  const _cWorld = new THREE.Vector3();
  const _smooth = new THREE.Vector3(-9999, 0, -9999);
  const _prev = new THREE.Vector3(-9999, 0, -9999);
  let _mx = -9999,
    _my = -9999;

  window.addEventListener("mousemove", (e) => {
    _mx = e.clientX;
    _my = e.clientY;
  });

  function getCursorWorld(cam) {
    if (_mx === -9999) return null;
    _ndc.x = (_mx / window.innerWidth) * 2 - 1;
    _ndc.y = -(_my / window.innerHeight) * 2 + 1;
    _ray.setFromCamera(_ndc, cam);
    if (_ray.ray.intersectPlane(_plane, _cWorld)) {
      _smooth.x += (_cWorld.x - _smooth.x) * 0.18;
      _smooth.z += (_cWorld.z - _smooth.z) * 0.18;
      return _smooth;
    }
    return null;
  }

  let scrollProgress = 0;
  let currentScroll = 0;
  const clock = new THREE.Clock();
  const heroScrollSpan = heroSection
    ? heroSection.offsetHeight
    : window.innerHeight;

  function syncScroll() {
    scrollProgress = Math.min(window.scrollY / heroScrollSpan, 1);
    const heroOpacity = Math.max(0, 1 - scrollProgress / 0.3);
    if (heroTitle) heroTitle.style.opacity = heroOpacity;
    if (scrollHint) scrollHint.style.opacity = heroOpacity;
    if (heroSub) heroSub.style.opacity = heroOpacity;
    if (heroActions) heroActions.style.opacity = heroOpacity;
  }

  function resizeAll() {
    instances.forEach((instance) => instance.resize());
  }

  window.addEventListener("scroll", syncScroll, { passive: true });
  window.addEventListener("resize", resizeAll, { passive: true });

  syncScroll();
  resizeAll();

  function animate() {
    requestAnimationFrame(animate);
    currentScroll += (scrollProgress - currentScroll) * 0.06;
    const time = clock.getElapsedTime() * 0.3;

    // Cursor velocity in world space
    const cursor = heroInstance ? getCursorWorld(heroInstance._camera) : null;
    let speedSq = 0;
    if (cursor && _prev.x !== -9999) {
      const dx = cursor.x - _prev.x;
      const dz = cursor.z - _prev.z;
      speedSq = dx * dx + dz * dz;
    }
    if (cursor) _prev.copy(cursor);

    if (heroInstance && heroInstance.simulateSpring) {
      heroInstance.simulateSpring(
        cursor ? cursor.x : -9999,
        cursor ? cursor.z : -9999,
        speedSq,
      );
    }

    instances.forEach((instance) => instance.render(time, currentScroll));
  }

  animate();
})();

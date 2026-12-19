import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  getAssemblyById,
  normalizeExplodeFactor,
  dampValue,
  createShowcaseState,
  reduceShowcaseState,
} from './showcase3d-state.js';
import { createProceduralTextures } from './showcase3d-textures.js';
import { createShowcaseAssemblies } from './showcase3d-models.js';

function detectSoftwareWebGL() {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl =
      /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function initShowcase3D() {
  const stageEl = document.getElementById('showcase-stage');
  const canvasHost = document.getElementById('showcase-canvas-host');
  const fallbackEl = document.getElementById('showcase-fallback');
  if (!stageEl || !canvasHost) return;

  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;
  const { supported, isSoftwareGl } = detectSoftwareWebGL();

  // DOM references
  const kickerEl = document.getElementById('showcase-kicker');
  const titleEl = document.getElementById('showcase-title');
  const descEl = document.getElementById('showcase-description');
  const specsEl = document.getElementById('showcase-specs');
  const ctaEl = document.getElementById('showcase-cta');
  const tabButtons = Array.from(
    stageEl.querySelectorAll('[data-assembly-tab]')
  );
  const explodeInput = document.getElementById('showcase-explode-slider');
  const explodeValueEl = document.getElementById('showcase-explode-value');
  const xrayBtn = document.getElementById('showcase-xray-btn');
  const spinBtn = document.getElementById('showcase-spin-btn');
  const zoomInBtn = document.getElementById('showcase-zoom-in');
  const zoomOutBtn = document.getElementById('showcase-zoom-out');
  const resetBtn = document.getElementById('showcase-reset-btn');
  const dockEl = document.getElementById('showcase-dock');
  const dockToggleBtn = document.getElementById('showcase-dock-toggle');

  let state = createShowcaseState({
    activeId: 'mechatronics',
    defaultSpin: !prefersReducedMotion && !isSoftwareGl,
  });

  function syncDomFromState() {
    const active = getAssemblyById(state.activeId);
    stageEl.dataset.activeAssembly = state.activeId;
    stageEl.dataset.explode = String(state.explodePercent);
    stageEl.dataset.xray = String(state.xray);
    stageEl.dataset.spin = String(state.spin);
    stageEl.dataset.dockCollapsed = String(state.dockCollapsed);

    if (kickerEl) kickerEl.textContent = active.kicker;
    if (titleEl) titleEl.textContent = active.title;
    if (descEl) descEl.textContent = active.description;
    if (ctaEl) {
      ctaEl.textContent = active.ctaLabel;
      ctaEl.setAttribute('href', active.ctaHref);
    }
    if (specsEl) {
      specsEl.textContent = active.specs.join(' · ');
    }

    tabButtons.forEach((btn) => {
      const selected = btn.dataset.assemblyTab === state.activeId;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    });

    if (explodeInput && Number(explodeInput.value) !== state.explodePercent) {
      explodeInput.value = String(state.explodePercent);
    }
    if (explodeValueEl) {
      explodeValueEl.textContent = `${state.explodePercent}%`;
    }

    if (xrayBtn) {
      xrayBtn.classList.toggle('is-active', state.xray);
      xrayBtn.setAttribute('aria-pressed', state.xray ? 'true' : 'false');
    }
    if (spinBtn) {
      spinBtn.classList.toggle('is-active', state.spin);
      spinBtn.setAttribute('aria-pressed', state.spin ? 'true' : 'false');
    }
    if (dockEl && dockToggleBtn) {
      dockEl.classList.toggle('is-collapsed', state.dockCollapsed);
      dockToggleBtn.setAttribute(
        'aria-expanded',
        state.dockCollapsed ? 'false' : 'true'
      );
      dockToggleBtn.textContent = state.dockCollapsed
        ? 'Show controls'
        : 'Hide controls';
    }
  }

  syncDomFromState();

  function showFallback() {
    if (fallbackEl) fallbackEl.hidden = false;
    stageEl.dataset.ready = 'fallback';
  }

  if (!supported) {
    showFallback();
    return;
  }

  // Initialize Three.js WebGLRenderer with Software-WebGL Guard
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch {
    showFallback();
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x070d1a, 1);

  const initialRect = canvasHost.getBoundingClientRect();
  const initWidth = Math.max(320, Math.floor(initialRect.width || 1200));
  const initHeight = Math.max(320, Math.floor(initialRect.height || 680));
  renderer.setSize(initWidth, initHeight, false);
  renderer.domElement.className = 'showcase-canvas';
  renderer.domElement.setAttribute(
    'aria-label',
    'Interactive 3D hardware assembly viewer'
  );
  canvasHost.appendChild(renderer.domElement);

  // Scene & Fog
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d1a);
  scene.fog = new THREE.FogExp2(0x070d1a, 0.088);

  // Procedural Studio Environment Reflection (RoomEnvironment on every device)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRenderTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRenderTarget.texture;
  pmremGenerator.dispose();

  // Camera & OrbitControls
  const camera = new THREE.PerspectiveCamera(
    38,
    initWidth / initHeight,
    0.1,
    80
  );
  const initialAssembly = getAssemblyById(state.activeId);
  const isCompactViewport = () =>
    (canvasHost.getBoundingClientRect().width || window.innerWidth) < 960;
  const resolvedTargetX = (def) => (isCompactViewport() ? 0 : def.camera.target[0]);
  camera.position.set(...initialAssembly.camera.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(
    resolvedTargetX(initialAssembly),
    initialAssembly.camera.target[1],
    initialAssembly.camera.target[2]
  );
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.enableZoom = false; // Prevents scroll-jacking the landing page
  controls.minPolarAngle = 0.24;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 2.6;
  controls.maxDistance = 10.5;
  controls.autoRotate = false;
  controls.update();

  // Balanced 3-Point Warm/Cool Studio Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0x9bc2ff, 0x0b1224, 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
  keyLight.position.set(5.5, 8.2, 5.2);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x2563eb, 1.45);
  rimLight.position.set(-5.8, 4.4, -5.2);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xc7ddff, 0.65);
  fillLight.position.set(-4.2, 2.2, 4.4);
  scene.add(fillLight);

  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    const softbox = new THREE.RectAreaLight(0xdbeafe, 2.4, 5.2, 2.2);
    softbox.position.set(0, 5.6, 2.8);
    softbox.lookAt(0, 1.0, 0);
    scene.add(softbox);
  }

  // Procedural Textures & Studio Turntable Floor
  const textures = createProceduralTextures(renderer);

  const floorPlane = new THREE.Mesh(
    new THREE.CircleGeometry(36, 64),
    new THREE.MeshStandardMaterial({
      color: 0x070d1a,
      roughness: 0.94,
      metalness: 0.08,
    })
  );
  floorPlane.rotation.x = -Math.PI / 2;
  floorPlane.position.y = -0.02;
  floorPlane.receiveShadow = !isSoftwareGl;
  scene.add(floorPlane);

  const turntableDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(2.75, 2.9, 0.08, 64),
    new THREE.MeshStandardMaterial({
      color: 0x0e182d,
      roughness: 0.62,
      metalness: 0.45,
    })
  );
  turntableDisk.position.y = -0.04;
  turntableDisk.receiveShadow = !isSoftwareGl;
  scene.add(turntableDisk);

  const gridOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshBasicMaterial({
      map: textures.turntableGridMap,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  gridOverlay.rotation.x = -Math.PI / 2;
  gridOverlay.position.y = 0.008;
  scene.add(gridOverlay);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 4.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  scene.add(contactShadow);

  // Build 3 Composite Procedural Hardware Assemblies
  const assemblyRig = new THREE.Group();
  scene.add(assemblyRig);
  const { assemblies, setXrayMode, dispose: disposeModels } =
    createShowcaseAssemblies(textures, isSoftwareGl);

  Object.entries(assemblies).forEach(([id, assembly]) => {
    assembly.root.visible = id === state.activeId;
    assemblyRig.add(assembly.root);
  });

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Reusable scratch objects (Zero GC inside render loop)
  const _desiredCamPos = new THREE.Vector3(...initialAssembly.camera.position);
  const _desiredTarget = new THREE.Vector3(...initialAssembly.camera.target);
  const _camOffset = new THREE.Vector3();

  let currentExplode = 0;
  let cameraTransitionActive = false;
  let isInView = true;
  let isDisposed = false;
  let frameId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let elapsed = 0;
  let lastTimestamp = performance.now();

  function setCameraGoalForAssembly(assemblyId, zoomLevel = 1) {
    const def = getAssemblyById(assemblyId);
    _desiredTarget.set(
      resolvedTargetX(def),
      def.camera.target[1],
      def.camera.target[2]
    );
    _camOffset
      .set(...def.camera.position)
      .sub(_desiredTarget)
      .multiplyScalar(1 / zoomLevel);
    _desiredCamPos.copy(_desiredTarget).add(_camOffset);

    if (isSoftwareGl || prefersReducedMotion) {
      camera.position.copy(_desiredCamPos);
      controls.target.copy(_desiredTarget);
      controls.update();
      cameraTransitionActive = false;
    } else {
      cameraTransitionActive = true;
    }
  }

  function applyExplodeImmediate(factor) {
    const active = assemblies[state.activeId];
    if (!active) return;
    active.explodables.forEach((part) => {
      const base = part.userData.explodeBase;
      const delta = part.userData.explodeDelta;
      part.position.set(
        base.x + delta.x * factor,
        base.y + delta.y * factor,
        base.z + delta.z * factor
      );
    });
  }

  // Cancel camera preset damping immediately when the user grabs the orbit controls
  controls.addEventListener('start', () => {
    cameraTransitionActive = false;
  });

  controls.addEventListener('change', () => {
    if (isSoftwareGl || !state.spin) {
      requestRender();
    }
  });

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const syncState = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (syncState === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function stepScene(dt) {
    const targetExplode = normalizeExplodeFactor(state.explodePercent);
    if (isSoftwareGl || prefersReducedMotion) {
      currentExplode = targetExplode;
    } else {
      currentExplode = dampValue(currentExplode, targetExplode, 9.5, dt);
    }

    const active = assemblies[state.activeId];
    if (active) {
      applyExplodeImmediate(currentExplode);
      active.animate(elapsed, dt, currentExplode, state.spin);
    }

    if (state.spin && !isSoftwareGl) {
      assemblyRig.rotation.y += dt * 0.24;
    }

    if (cameraTransitionActive) {
      const alpha = 1 - Math.exp(-7.5 * dt);
      camera.position.lerp(_desiredCamPos, alpha);
      controls.target.lerp(_desiredTarget, alpha);
      if (
        camera.position.distanceToSquared(_desiredCamPos) < 0.0004 &&
        controls.target.distanceToSquared(_desiredTarget) < 0.0004
      ) {
        camera.position.copy(_desiredCamPos);
        controls.target.copy(_desiredTarget);
        cameraTransitionActive = false;
      }
    }

    controls.update();
  }

  function shouldKeepLooping() {
    if (isDisposed || !isInView || isSoftwareGl) return false;
    const targetExplode = normalizeExplodeFactor(state.explodePercent);
    const explodeSettling = Math.abs(currentExplode - targetExplode) > 0.001;
    return state.spin || cameraTransitionActive || explodeSettling;
  }

  function requestRender() {
    if (isDisposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    frameId = requestAnimationFrame((now) => {
      if (isDisposed) return;
      renderDirty = false;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
      lastTimestamp = now;
      if (state.spin && !isSoftwareGl) {
        elapsed += dt;
      }

      stepScene(dt);
      renderer.render(scene, camera);

      const finish = () => {
        renderBusy = false;
        if (renderDirty || shouldKeepLooping()) {
          requestRender();
        }
      };
      if (isSoftwareGl) afterDraw(finish);
      else finish();
    });
  }

  function dispatch(action) {
    const prevId = state.activeId;
    const prevXray = state.xray;
    const prevZoom = state.zoomLevel;
    state = reduceShowcaseState(state, action);
    syncDomFromState();

    if (state.activeId !== prevId) {
      Object.entries(assemblies).forEach(([id, assembly]) => {
        assembly.root.visible = id === state.activeId;
      });
      assemblyRig.rotation.y = 0;
      setCameraGoalForAssembly(state.activeId, state.zoomLevel);
    } else if (action.type === 'RESET_VIEW') {
      assemblyRig.rotation.y = 0;
      setCameraGoalForAssembly(state.activeId, state.zoomLevel);
    } else if (state.zoomLevel !== prevZoom) {
      setCameraGoalForAssembly(state.activeId, state.zoomLevel);
    }

    if (state.xray !== prevXray) {
      setXrayMode(state.xray);
    }

    lastTimestamp = performance.now();
    requestRender();
  }

  // Wire UI Controls
  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      dispatch({ type: 'SELECT_ASSEMBLY', id: btn.dataset.assemblyTab });
    });
  });

  if (explodeInput) {
    explodeInput.addEventListener('input', (e) => {
      dispatch({ type: 'SET_EXPLODE', percent: Number(e.target.value) });
    });
  }

  if (xrayBtn) {
    xrayBtn.addEventListener('click', () => dispatch({ type: 'TOGGLE_XRAY' }));
  }

  if (spinBtn) {
    spinBtn.addEventListener('click', () => dispatch({ type: 'TOGGLE_SPIN' }));
  }

  if (zoomInBtn) {
    zoomInBtn.addEventListener('click', () =>
      dispatch({ type: 'STEP_ZOOM', delta: 0.16 })
    );
  }

  if (zoomOutBtn) {
    zoomOutBtn.addEventListener('click', () =>
      dispatch({ type: 'STEP_ZOOM', delta: -0.16 })
    );
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => dispatch({ type: 'RESET_VIEW' }));
  }

  if (dockToggleBtn) {
    dockToggleBtn.addEventListener('click', () =>
      dispatch({ type: 'TOGGLE_DOCK' })
    );
  }

  // Keyboard shortcut 'H' to toggle controls when focus is inside showcase or body
  window.addEventListener('keydown', (e) => {
    if (
      e.key.toLowerCase() === 'h' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      document.activeElement?.tagName !== 'INPUT' &&
      document.activeElement?.tagName !== 'TEXTAREA' &&
      isInView
    ) {
      dispatch({ type: 'TOGGLE_DOCK' });
    }
  });

  // ResizeObserver for crisp responsive framing
  const handleResize = () => {
    if (isDisposed) return;
    const rect = canvasHost.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(300, Math.floor(rect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    requestRender();
  };

  let resizeObserver = null;
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvasHost);
  } else {
    window.addEventListener('resize', handleResize);
  }

  // Pause continuous rendering when scrolled out of viewport
  let intersectionObserver = null;
  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          isInView = entry.isIntersecting;
          if (isInView) {
            lastTimestamp = performance.now();
            requestRender();
          }
        });
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(stageEl);
  }

  // WebGL context loss safety
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderBusy = false;
    renderDirty = false;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    if (fallbackEl) fallbackEl.hidden = false;
  });

  renderer.domElement.addEventListener('webglcontextrestored', () => {
    if (fallbackEl) fallbackEl.hidden = true;
    lastTimestamp = performance.now();
    requestRender();
  });

  window.addEventListener('beforeunload', () => {
    isDisposed = true;
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    controls.dispose();
    disposeModels();
    textures.dispose();
    envRenderTarget.dispose();
    renderer.dispose();
  });

  // Initial draw
  stageEl.dataset.ready = 'webgl';
  requestRender();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initShowcase3D);
} else {
  initShowcase3D();
}

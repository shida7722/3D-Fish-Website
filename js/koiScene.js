import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { interpolateKoiPose } from './shidalineMath.js';

export function initKoiScene() {
  const canvas = document.getElementById('koi');
  if (!canvas) return;

  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ptr = window.__slPtr || { tx: 0, ty: 0 };

  const isSoftwareGl = (() => {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param) || '');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  let fh = 2 * Math.tan(THREE.MathUtils.degToRad(15)) * 10;
  let fw = fh;

  function updateSize() {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fh = 2 * Math.tan(THREE.MathUtils.degToRad(15)) * 10;
    fw = fh * camera.aspect;
  }
  updateSize();

  // Studio environment & sunset rose-coral / dusk plum lighting
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight(0xf6cde2, 0x160922, 0.36);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffcb98, 1.05);
  keyLight.position.set(3, 5, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xff6b8b, 1.85);
  rimLight.position.set(-5, -1, -4);
  scene.add(rimLight);

  const rig = new THREE.Group();
  rig.rotation.order = 'XYZ';
  const body = new THREE.Group();
  rig.add(body);
  scene.add(rig);

  const swimUniforms = {
    uTime: { value: 0 },
    uFreq: { value: 5.2 },
    uSpeed: { value: 6.4 },
    uAmp: { value: 0.075 },
  };

  // Scroll choreography poses (smooth swimming glide through all 5 sections)
  const desktopPoses = [
    { key: 'hero',      pos: 0, x:  0.04, y:  0.17, s: 0.72, yaw:  0.18, pitch: -0.92, roll:  0.05 },
    { key: 'statement', pos: 0, x: -0.66, y: -0.58, s: 0.42, yaw:  0.50, pitch:  0.20, roll: -0.10 },
    { key: 'dash',      pos: 0, x:  0.50, y: -0.50, s: 0.46, yaw: -0.35, pitch:  0.32, roll:  0.10 },
    { key: 'packs',     pos: 0, x:  0.40, y: -0.78, s: 0.50, yaw:  0.55, pitch: -0.05, roll:  0.08 },
    { key: 'uses',      pos: 0, x: -0.42, y: -0.42, s: 0.60, yaw:  3.00, pitch:  0.12, roll: -0.06 },
    { key: 'end',       pos: 0, x: -0.70, y:  0.56, s: 0.48, yaw:  0.30, pitch: -0.14, roll:  0.05 },
  ];

  const phoneOverrides = {
    hero:      { x:  0.12, y:  0.38, s: 0.46 },
    statement: { x:  0.42, y: -0.72, s: 0.30 },
    dash:      { x: -0.35, y: -0.74, s: 0.30 },
    packs:     { x:  0.38, y: -0.74, s: 0.30 },
    uses:      { x: -0.30, y: -0.76, s: 0.32 },
    end:       { x:  0.30, y: -0.74, s: 0.32 },
  };

  function pageTop(el) {
    return el.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
  }

  let activePoses = [];
  function computePoses() {
    const h = window.innerHeight || 900;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - h);
    const studioEl = document.getElementById('studio');
    const dashEl = document.getElementById('dash');
    const packsEl = document.getElementById('packs');
    const usesEl = document.getElementById('uses');
    const endEl = document.getElementById('end');

    const studioTop = studioEl ? pageTop(studioEl) : h;
    const dashTop = dashEl ? pageTop(dashEl) : h * 1.6;
    const dashHeight = dashEl ? dashEl.getBoundingClientRect().height : 600;
    const packsTop = packsEl ? pageTop(packsEl) : h * 2.4;
    const usesTop = usesEl ? pageTop(usesEl) : h * 3.2;
    const endTop = endEl ? pageTop(endEl) : maxScroll;

    const positions = {
      hero: 0,
      statement: studioTop + 0.2 * h,
      dash: dashTop + dashHeight * 0.5 - 0.5 * h,
      packs: packsTop + 0.3 * h,
      uses: usesTop + 0.3 * h,
      end: Math.min(endTop, maxScroll),
    };

    const isPhone = window.innerWidth <= 820;
    activePoses = desktopPoses.map((p) => {
      const ov = isPhone ? phoneOverrides[p.key] : null;
      return {
        key: p.key,
        pos: positions[p.key],
        x: ov ? ov.x : p.x,
        y: ov ? ov.y : p.y,
        s: ov ? ov.s : p.s,
        yaw: p.yaw,
        pitch: p.pitch,
        roll: p.roll,
      };
    });
  }
  computePoses();

  function targetPoseAt(y) {
    if (!activePoses.length) return desktopPoses[0];
    return interpolateKoiPose(activePoses, y);
  }

  const initialPose = targetPoseAt(window.scrollY || 0);
  const cur = {
    x: initialPose.x,
    y: initialPose.y,
    s: initialPose.s,
    yaw: initialPose.yaw,
    pitch: initialPose.pitch,
    roll: initialPose.roll,
  };

  let lastScrollY = window.scrollY || 0;
  let lastScrollMs = performance.now();
  let vel = 0;
  let camRotY = 0;
  let camRotX = 0;
  let lastFrameMs = performance.now();
  let elapsedSec = 0;
  let swimClock = 0;
  let koiReady = false;

  function applyPoseToRig(t, useIdle) {
    const bob = useIdle ? Math.sin(0.9 * t) * 0.018 : 0;
    const wobYaw = useIdle ? Math.sin(0.5 * t) * 0.06 : 0;
    const wobRoll = useIdle ? Math.sin(0.7 * t) * 0.04 : 0;
    rig.position.set(cur.x * (fw / 2), (cur.y + bob) * (fh / 2), 0);
    rig.rotation.set(cur.roll + wobRoll, cur.yaw + wobYaw, cur.pitch);
    body.scale.setScalar(cur.s * fh);
  }

  function renderOnce() {
    renderer.render(scene, camera);
  }

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        window.setTimeout(cb, 80);
      }
    };
    window.setTimeout(poll, 5);
  }

  function tick(now) {
    const dt = Math.min((now - lastFrameMs) / 1000, 0.05);
    lastFrameMs = now;
    elapsedSec += dt;

    const y = window.scrollY || 0;
    const sDt = Math.max((now - lastScrollMs) / 1000, 0.001);
    const instantVel = (y - lastScrollY) / sDt;
    lastScrollY = y;
    lastScrollMs = now;
    vel += (instantVel - vel) * 0.1;

    const speedUp = Math.min(Math.abs(vel) / 1800, 1.4);
    swimClock += dt * (1 + speedUp);
    swimUniforms.uTime.value = swimClock;
    swimUniforms.uAmp.value = 0.072 + 0.032 * speedUp;

    const target = targetPoseAt(y);
    const k = 1 - Math.exp(-3.2 * dt);
    cur.x += (target.x - cur.x) * k;
    cur.y += (target.y - cur.y) * k;
    cur.s += (target.s - cur.s) * k;
    cur.yaw += (target.yaw - cur.yaw) * k;
    cur.pitch += (target.pitch - cur.pitch) * k;
    cur.roll += (target.roll - cur.roll) * k;

    const currentPtr = window.__slPtr || ptr;
    const kCam = 1 - Math.exp(-dt / 0.1);
    camRotY += (-currentPtr.tx * 0.01745 - camRotY) * kCam;
    camRotX += (currentPtr.ty * 0.01745 - camRotX) * kCam;
    camera.rotation.y = camRotY;
    camera.rotation.x = camRotX;

    applyPoseToRig(elapsedSec, true);
    renderOnce();

    if (isSoftwareGl) {
      afterDraw(() => requestAnimationFrame(tick));
    } else {
      requestAnimationFrame(tick);
    }
  }

  function snapAndRenderReduced() {
    const target = targetPoseAt(window.scrollY || 0);
    cur.x = target.x;
    cur.y = target.y;
    cur.s = target.s;
    cur.yaw = target.yaw;
    cur.pitch = target.pitch;
    cur.roll = target.roll;
    applyPoseToRig(0, false);
    if (koiReady) renderOnce();
  }

  window.addEventListener(
    'resize',
    () => {
      updateSize();
      computePoses();
      if (reducedMotion) snapAndRenderReduced();
    },
    { passive: true },
  );

  if (reducedMotion) {
    window.addEventListener('scroll', snapAndRenderReduced, { passive: true });
  }

  // Load original GLB koi model locally from /assets/models/koi.glb and recolor to ShidaLine palette
  const loader = new GLTFLoader();
  const koiUrl = `${import.meta.env.BASE_URL}assets/models/koi.glb`;

  loader.load(koiUrl, (gltf) => {
    gltf.scene.updateMatrixWorld(true);

    const meshes = [];
    let baseTex = null;
    gltf.scene.traverse((child) => {
      if (child.isMesh && child.geometry) {
        const g = child.geometry.clone();
        g.applyMatrix4(child.matrixWorld);
        if (!baseTex && child.material && child.material.map) {
          baseTex = child.material.map;
        }
        meshes.push(g);
      }
    });

    if (meshes.length > 0) {
      const combinedBox = new THREE.Box3();
      const tmpBox = new THREE.Box3();
      meshes.forEach((g) => {
        g.computeBoundingBox();
        if (g.boundingBox) {
          tmpBox.copy(g.boundingBox);
          combinedBox.union(tmpBox);
        }
      });

      const size = combinedBox.getSize(new THREE.Vector3());
      const rotateAxis =
        size.z >= size.x && size.z >= size.y
          ? 'Z'
          : size.y >= size.x && size.y >= size.z
            ? 'Y'
            : 'X';

      meshes.forEach((g) => {
        if (rotateAxis === 'Z') g.rotateY(Math.PI / 2);
        else if (rotateAxis === 'Y') g.rotateZ(-Math.PI / 2);
        g.rotateY(Math.PI);
      });

      const normBox = new THREE.Box3();
      meshes.forEach((g) => {
        g.computeBoundingBox();
        if (g.boundingBox) {
          tmpBox.copy(g.boundingBox);
          normBox.union(tmpBox);
        }
      });
      const center = normBox.getCenter(new THREE.Vector3());
      const normSize = normBox.getSize(new THREE.Vector3());
      const invScale = 1 / Math.max(normSize.x, normSize.y, normSize.z, 1e-6);

      const mat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: baseTex,
        emissiveMap: baseTex,
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        iridescence: 0.45,
        iridescenceIOR: 1.44,
        iridescenceThicknessMinimum: 240,
        iridescenceThicknessMaximum: 560,
        emissive: 0x8a2414,
        emissiveIntensity: 0.08,
        sheen: 0.0,
        transparent: true,
        opacity: 0.97,
        envMapIntensity: 0.50,
        side: THREE.DoubleSide,
      });

      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = swimUniforms.uTime;
        shader.uniforms.uFreq = swimUniforms.uFreq;
        shader.uniforms.uSpeed = swimUniforms.uSpeed;
        shader.uniforms.uAmp = swimUniforms.uAmp;

        shader.vertexShader =
          'uniform float uTime;\n' +
          'uniform float uFreq;\n' +
          'uniform float uSpeed;\n' +
          'uniform float uAmp;\n' +
          'varying vec3 vKoiPos;\n' +
          shader.vertexShader;

        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vKoiPos = position;
          float koiTail = clamp((0.32 - position.x) / 0.82, 0.0, 1.0);
          transformed.z += sin(position.x * uFreq - uTime * uSpeed) * uAmp * (0.15 + 1.6 * koiTail * koiTail);
          transformed.y += cos(position.x * uFreq * 0.5 - uTime * uSpeed * 0.5) * uAmp * 0.12 * koiTail;`,
        );

        shader.fragmentShader =
          'varying vec3 vKoiPos;\n' +
          shader.fragmentShader;

        // Crisp crystal-facet contrast + Kohaku fiery copper-vermilion, tangerine-coral & pearlescent ivory markings (linear RGB)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float rawLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float texFacet = clamp((rawLum - 0.55) * 3.0 + 0.46, 0.0, 1.0);
          float scaleA = abs(sin(vKoiPos.x * 40.0 + vKoiPos.y * 30.0));
          float scaleB = abs(sin(vKoiPos.x * 40.0 - vKoiPos.y * 30.0 + vKoiPos.z * 24.0));
          float scaleFacet = smoothstep(0.14, 0.88, scaleA * scaleB * 1.45);
          float facetLum = clamp(mix(texFacet, scaleFacet, 0.46), 0.0, 1.0);

          float patchField = sin(vKoiPos.x * 8.2 + vKoiPos.z * 6.5 + 0.4) * 0.48
                           + cos(vKoiPos.x * 13.5 - vKoiPos.y * 9.5) * 0.34
                           + sin(vKoiPos.z * 17.0 + vKoiPos.y * 11.0) * 0.18;
          float dorsalBias = smoothstep(-0.12, 0.12, vKoiPos.y) * 0.38;
          float texWarmth = clamp((diffuseColor.r - diffuseColor.b) * 4.0, 0.0, 1.0);
          float koiPatch = clamp(smoothstep(-0.22, 0.24, patchField + dorsalBias) * 0.88 + texWarmth * 0.35, 0.0, 1.0);

          float tailZone = smoothstep(-0.14, -0.34, vKoiPos.x);
          float lateralFin = smoothstep(0.065, 0.17, abs(vKoiPos.z));
          float dorsalFin = smoothstep(0.11, 0.20, vKoiPos.y) * smoothstep(-0.25, 0.18, vKoiPos.x);
          float finZone = clamp(max(tailZone, max(lateralFin, dorsalFin)), 0.0, 1.0);
          float finRays = 0.5 + 0.5 * sin(vKoiPos.y * 95.0 + vKoiPos.z * 75.0 + vKoiPos.x * 28.0);
          float finFacet = clamp(mix(facetLum, finRays, 0.52), 0.0, 1.0);

          vec3 pearlShadow = vec3(0.18, 0.045, 0.055);
          vec3 pearlMid    = vec3(0.62, 0.28,  0.22);
          vec3 pearlHigh   = vec3(0.96, 0.72,  0.60);
          vec3 pearlCol = mix(pearlShadow, pearlMid, smoothstep(0.06, 0.54, facetLum));
          pearlCol = mix(pearlCol, pearlHigh, smoothstep(0.54, 0.94, facetLum));

          vec3 flameShadow = vec3(0.16, 0.009, 0.004);
          vec3 flameMid    = vec3(0.58, 0.065, 0.015);
          vec3 flameHigh   = vec3(0.92, 0.26,  0.085);
          vec3 flameCol = mix(flameShadow, flameMid, smoothstep(0.06, 0.52, facetLum));
          flameCol = mix(flameCol, flameHigh, smoothstep(0.52, 0.94, facetLum));

          vec3 finShadow = vec3(0.30, 0.040, 0.022);
          vec3 finMid    = vec3(0.76, 0.16,  0.065);
          vec3 finHigh   = vec3(0.98, 0.62,  0.46);
          vec3 finCol = mix(finShadow, finMid, smoothstep(0.08, 0.56, finFacet));
          finCol = mix(finCol, finHigh, smoothstep(0.56, 0.94, finFacet));

          vec3 bodyCol = mix(pearlCol, flameCol, koiPatch);
          diffuseColor.rgb = mix(bodyCol, finCol, finZone * 0.85);`,
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float emissiveLum = dot(totalEmissiveRadiance, vec3(0.299, 0.587, 0.114));
          totalEmissiveRadiance = mix(vec3(0.14, 0.02, 0.02), vec3(0.72, 0.14, 0.04), clamp(emissiveLum * 1.1, 0.0, 1.0)) * 0.14;`,
        );
      };

      meshes.forEach((g) => {
        g.translate(-center.x, -center.y, -center.z);
        g.scale(invScale, invScale, invScale);
        g.computeVertexNormals();
        const mesh = new THREE.Mesh(g, mat);
        body.add(mesh);
      });
    }

    koiReady = true;
    canvas.dataset.koiLoaded = '1';
    computePoses();

    if (reducedMotion) {
      snapAndRenderReduced();
    } else {
      lastFrameMs = performance.now();
      requestAnimationFrame(tick);
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initKoiScene, { once: true });
} else {
  initKoiScene();
}

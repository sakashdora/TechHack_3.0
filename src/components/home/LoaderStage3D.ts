import * as THREE from 'three';
import { buildKonarkWheel } from '../../konark/buildKonarkWheel';
import { createKonarkTextureSet } from '../../konark/textures';

export interface LoaderStage3DController {
  updateGate: (idleSec: number) => void;
  update: (syncSec: number, bass: number, beat: number) => void;
  dispose: () => void;
}

function createRadialGlowTexture(inner: string, mid: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.35, mid);
    grad.addColorStop(1, 'rgba(236, 106, 44, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeInOutCubic = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export function createLoaderStage3D(container: HTMLDivElement): LoaderStage3DController | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x070518, 0.048);

  const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
  const camera = new THREE.PerspectiveCamera(46, aspect, 0.1, 60);
  camera.position.set(0, -0.3, 11.5);

  // Cinematic 3-point heritage lighting
  const hemi = new THREE.HemisphereLight(0xffe6ba, 0x160f3d, 0.85);
  const keyLight = new THREE.DirectionalLight(0xffd9a0, 2.5);
  keyLight.position.set(-5, 6, 7);
  const rimLight = new THREE.DirectionalLight(0xec6a2c, 2.4);
  rimLight.position.set(5, -2, -5);
  const beatBacklight = new THREE.PointLight(0xffb35c, 4, 26, 1.5);
  beatBacklight.position.set(0, 0.2, -2.6);
  scene.add(hemi, keyLight, rimLight, beatBacklight);

  // Procedural 3D Konark Sun Wheel
  const textures = createKonarkTextureSet(Math.min(renderer.capabilities.getMaxAnisotropy(), 4));
  const wheel = buildKonarkWheel(textures);
  wheel.rootGroup.position.set(0, 0, -1.4);
  scene.add(wheel.rootGroup);

  // Volumetric-style golden sun corona plane behind the 3D Konark Wheel
  const coronaTex = createRadialGlowTexture('rgba(255, 240, 200, 0.72)', 'rgba(236, 106, 44, 0.34)');
  const coronaGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const coronaMat = new THREE.MeshBasicMaterial({
    map: coronaTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const corona = new THREE.Mesh(coronaGeo, coronaMat);
  corona.position.set(0, 0, -2.8);
  scene.add(corona);

  // 3D golden ember dust field for true camera-dolly parallax
  const particleCount = 280;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 15;
    positions[i * 3 + 2] = Math.random() * 24 - 14;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const emberTex = createRadialGlowTexture('rgba(255, 244, 214, 1)', 'rgba(246, 200, 120, 0.75)');
  const particleMat = new THREE.PointsMaterial({
    size: 0.22,
    map: emberTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize, { passive: true });

  const lookTarget = new THREE.Vector3(0, 0.1, -1.4);
  let disposed = false;

  // Gentle atmospheric ember drift during the Option A "Enter" Gate (wheel stays hidden so the real temple photo shines)
  const updateGate = (idleSec: number) => {
    if (disposed) return;
    wheel.rootGroup.visible = false;
    coronaMat.opacity = 0;
    particles.rotation.y = idleSec * 0.025;
    particles.position.y = Math.sin(idleSec * 0.5) * 0.22;
    particleMat.size = 0.2;
    camera.position.set(Math.sin(idleSec * 0.22) * 0.45, -0.25 + Math.cos(idleSec * 0.18) * 0.15, 11.2);
    camera.fov = 46;
    lookTarget.set(0, 0.1, -1.4);
    camera.updateProjectionMatrix();
    camera.lookAt(lookTarget);
    renderer.render(scene, camera);
  };

  const update = (syncSec: number, bass: number, beat: number) => {
    if (disposed) return;

    wheel.rootGroup.visible = syncSec >= 4.4;
    wheel.wheelAssembly.rotation.z = -(syncSec * 0.26);
    particles.rotation.y = syncSec * 0.038;
    particles.position.y = Math.sin(syncSec * 0.45) * 0.2;

    // Dynamic beat-synced lighting
    beatBacklight.intensity = 3.5 + beat * 10.5;
    rimLight.intensity = 1.9 + bass * 3.0;
    particleMat.size = 0.2 + beat * 0.1;

    if (syncSec < 4.6) {
      // Shot 1: Low-angle dolly-in through embers toward Act I (0.00s - 4.55s)
      const t = easeInOutCubic(syncSec / 4.2);
      const whip = syncSec > 4.12 ? easeOutCubic((syncSec - 4.12) / 0.48) : 0;

      camera.position.set(
        -2.6 + t * 2.7,
        -1.3 + t * 1.0,
        12.2 - t * 4.2 - whip * 2.8 - bass * 0.14
      );
      camera.fov = 48 - t * 3 + whip * 7;
      lookTarget.set(0.15 - t * 0.15, 0.15, -1.4);
      coronaMat.opacity = whip * 0.35;
      wheel.rootGroup.rotation.set(0.22, -0.6, 0);
      wheel.rootGroup.scale.setScalar(0.86);
    } else if (syncSec < 6.7) {
      // Shot 2: Heavy drop! Low-angle hero orbit + camera-shake impulse (4.60s - 6.70s)
      const local = syncSec - 4.6;
      const t = easeOutCubic(local / 1.9);
      const shakeDecay = Math.exp(-local * 7.2);
      const shakeX = Math.sin(local * 52) * shakeDecay * 0.16;
      const shakeY = Math.cos(local * 44) * shakeDecay * 0.11;

      camera.position.set(
        shakeX,
        -1.15 + t * 1.05 + shakeY,
        8.2 - t * 1.7 - bass * 0.22
      );
      camera.fov = 44 + shakeDecay * 4.5 - t * 2;
      lookTarget.set(0, 0.05, -1.4);
      wheel.rootGroup.rotation.set(0.18 - t * 0.12, -0.45 + t * 0.45, 0);
      wheel.rootGroup.scale.setScalar(0.98 + beat * 0.055);
      coronaMat.opacity = 0.42 + beat * 0.48;
      corona.scale.setScalar(0.95 + beat * 0.24);
    } else {
      // Shot 3: Smooth pull-back & level hero framing (6.70s - 10.00s)
      const local = syncSec - 6.7;
      const t = easeInOutCubic(local / 3.3);

      camera.position.set(
        0,
        -0.1 + t * 0.1,
        6.5 + t * 2.2 - bass * 0.24
      );
      camera.fov = 42 - t * 2 + bass * 0.9;
      lookTarget.set(0, 0, -1.4);
      wheel.rootGroup.rotation.set(0.06, t * 0.08, 0);
      wheel.rootGroup.scale.setScalar(1.0 + beat * 0.06);
      coronaMat.opacity = 0.38 + beat * 0.45;
      corona.scale.setScalar(1.0 + beat * 0.22);
    }

    camera.updateProjectionMatrix();
    camera.lookAt(lookTarget);
    renderer.render(scene, camera);
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('resize', onResize);
    particleGeo.dispose();
    particleMat.dispose();
    coronaGeo.dispose();
    coronaMat.dispose();
    coronaTex.dispose();
    emberTex.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };

  return { updateGate, update, dispose };
}

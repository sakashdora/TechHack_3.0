import * as THREE from 'three';
import { buildKonarkWheel } from '../../konark/buildKonarkWheel';
import { createKonarkTextureSet } from '../../konark/textures';

export function renderHeroWheel(container: HTMLDivElement) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.z = 9.55;

  const keyLight = new THREE.DirectionalLight(0xffdca3, 3);
  keyLight.position.set(-4, 6, 6);
  const fillLight = new THREE.DirectionalLight(0xffead1, 1);
  fillLight.position.set(4, -2, 4);
  scene.add(keyLight, fillLight, new THREE.HemisphereLight(0xffebcd, 0x67452d, 1));

  const textures = createKonarkTextureSet(Math.min(renderer.capabilities.getMaxAnisotropy(), 4));
  const wheel = buildKonarkWheel(textures);
  wheel.rootGroup.rotation.set(0.08, 0, 0);
  scene.add(wheel.rootGroup);

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false;
  let frame = 0;
  let lastTime: number | undefined;
  let contextLost = false;
  // Idle spin plus a scroll-linked turn, and a soft pointer tilt so the wheel feels like a real object.
  let idleAngle = 0;
  let tiltX = 0;
  let tiltY = 0;
  let targetX = 0;
  let targetY = 0;
  const canTilt = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const onPointer = (event: PointerEvent) => {
    targetY = (event.clientX / window.innerWidth - 0.5) * 0.34;
    targetX = (event.clientY / window.innerHeight - 0.5) * 0.22;
  };
  if (canTilt) window.addEventListener('pointermove', onPointer, { passive: true });

  function render() {
    renderer.render(scene, camera);
    if (!container.hasAttribute('data-wheel-ready')) container.setAttribute('data-wheel-ready', '');
  }

  function draw(time: number) {
    const elapsed = lastTime === undefined ? 0 : Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;
    idleAngle += elapsed * (2 * Math.PI / 48);
    wheel.wheelAssembly.rotation.z = -(idleAngle + window.scrollY * 0.0046);
    const ease = 1 - Math.exp(-elapsed * 4);
    tiltX += (targetX - tiltX) * ease;
    tiltY += (targetY - tiltY) * ease;
    wheel.rootGroup.rotation.set(0.08 + tiltX, tiltY, 0); // faces the viewer: the hero is centered
    render();
    frame = requestAnimationFrame(draw);
  }

  function updateAnimation() {
    cancelAnimationFrame(frame);
    lastTime = undefined;
    if (!visible || document.hidden || contextLost) return;
    if (motion.matches) render();
    else frame = requestAnimationFrame(draw);
  }

  function onContextLost() {
    contextLost = true;
    container.removeAttribute('data-wheel-ready');
    updateAnimation();
  }

  function onContextRestored() {
    contextLost = false;
    updateAnimation();
  }

  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (visible && !contextLost) render();
  });
  resize.observe(container);

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateAnimation();
  });
  intersection.observe(container);
  motion.addEventListener('change', updateAnimation);
  document.addEventListener('visibilitychange', updateAnimation);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('pointermove', onPointer);
    resize.disconnect();
    intersection.disconnect();
    motion.removeEventListener('change', updateAnimation);
    document.removeEventListener('visibilitychange', updateAnimation);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
    container.removeAttribute('data-wheel-ready');
    wheel.dispose();
    textures.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}

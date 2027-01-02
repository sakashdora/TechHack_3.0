/**
 * Brings the rendered river scene to life: ripples on the water, flickering flames, drifting cloud,
 * moon glow, rising embers, a slight depth shift with the mouse, and lamps floated by a tap.
 * It is one full-screen triangle, so it stays cheap on phones.
 */
export interface Still {
  /** Helper image for the still: red is water, green is nearness, blue is open sky. */
  map: string;
  /** Positions in the still, 0 to 1 from the top left. */
  moon: readonly [number, number];
  waterTop: number;
  temple: number;
}

export interface DuskWater {
  /** Floats a lamp at a screen point, or somewhere on the water. False if the point is not water. */
  float: (at?: { x: number; y: number }) => boolean;
  /** Call after pausing or resuming. */
  refresh: () => void;
  destroy: () => void;
}

const LAMPS = 8;
const FRAME_MS = 32;

const VERTEX = `attribute vec2 p; varying vec2 vUv;
void main() { vUv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAGMENT = `precision highp float;
uniform sampler2D uImage, uMap;
uniform vec4 uCover;
uniform vec2 uMouse, uMoon;
uniform float uTime, uWaterTop, uTemple, uAspect;
uniform vec3 uLamps[${LAMPS}];
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  float t = uTime;
  vec2 uv = vUv * uCover.xy + uCover.zw;
  uv += uMouse * (texture2D(uMap, uv).g - 0.4) * vec2(0.006, 0.003);
  vec3 map = texture2D(uMap, uv).rgb;
  float water = step(0.5, map.r), sky = step(0.5, map.b);

  if (water > 0.5) {
    float depth = clamp((uv.y - uWaterTop) / (1.0 - uWaterTop), 0.0, 1.0);
    float phase = log(max(uv.y - uWaterTop, 0.0) + 0.05) * 38.0;
    vec2 wave = vec2(sin(phase - t * 2.2 + noise(uv * vec2(40.0, 90.0) + t * 0.5) * 5.0), sin(uv.x * 90.0 + phase - t * 1.5))
      * mix(0.0007, 0.0032, depth) * vec2(1.0, 0.45);
    // never drag a boat or a lamp sideways with the water
    if (texture2D(uMap, uv + wave).r > 0.5) uv += wave;
  }

  vec3 col = texture2D(uImage, uv).rgb;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));

  if (water > 0.5) col *= 1.0 + smoothstep(0.18, 0.7, lum) * (noise(uv * vec2(220.0, 700.0) + vec2(t * 0.7, -t * 2.6)) - 0.5) * 0.8;

  // flames and the stone they light: only strongly warm, bright pixels
  float flame = smoothstep(0.25, 0.5, col.r - col.b) * smoothstep(0.62, 0.9, col.r);
  col *= 1.0 + flame * (noise(uv * vec2(260.0, 110.0) + vec2(t * 1.7, t * 6.5)) - 0.45) * 0.7;

  vec2 toMoon = (uv - uMoon) * vec2(uAspect, 1.0);
  float nearMoon = exp(-dot(toMoon, toMoon) * 9.0);
  float fade = smoothstep(0.04, 0.3, uv.y); // leave the blend into the page alone
  if (sky > 0.5) {
    float cloud = noise(uv * vec2(uAspect * 3.0, 14.0) + vec2(t * 0.035, 0.0)) * 0.65
      + noise(uv * vec2(uAspect * 8.0, 36.0) + vec2(t * 0.08, 0.0)) * 0.35;
    col += vec3(0.62, 0.66, 0.72) * smoothstep(0.52, 0.85, cloud) * (0.025 + 0.12 * nearMoon) * fade;
    col *= 1.0 + smoothstep(0.22, 0.5, lum) * (1.0 - nearMoon) * (noise(uv * 700.0 + t * 1.8) - 0.5) * 1.2;
  }
  col += vec3(1.0, 0.92, 0.76) * exp(-dot(toMoon, toMoon) * 55.0) * 0.07 * (0.5 + 0.5 * sin(t * 0.55)) * fade;

  // embers drifting up around the temple
  float offTemple = (uv.x - uTemple) * 3.6;
  float area = exp(-offTemple * offTemple) * smoothstep(0.3, 0.55, uv.y) * smoothstep(1.0, 0.8, uv.y);
  for (int i = 0; i < 2; i++) {
    float layer = float(i);
    vec2 p = uv * vec2(uAspect, 1.0) * (16.0 + layer * 9.0) + vec2(sin(t * 0.3 + layer) * 0.4, t * (0.32 + layer * 0.14));
    vec2 cell = floor(p);
    float r = hash(cell + layer * 17.0);
    if (r > 0.88) {
      vec2 centre = 0.2 + 0.6 * vec2(hash(cell + 3.1), hash(cell + 7.7));
      col += vec3(1.0, 0.62, 0.24) * smoothstep(0.08, 0.0, length(fract(p) - centre)) * area * (0.5 + 0.5 * sin(t * 3.0 + r * 40.0));
    }
  }

  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 lamp = uLamps[i];
    if (lamp.z < 0.0) continue;
    float age = t - lamp.z + 0.15;
    float size = mix(0.009, 0.024, clamp((lamp.y - uWaterTop) / (1.0 - uWaterTop), 0.0, 1.0));
    vec2 pos = lamp.xy + vec2(age * 0.0035, sin(age * 1.4 + float(i)) * 0.0015);
    vec2 q = (uv - pos) * vec2(uAspect, 1.0) / size;
    float born = smoothstep(0.0, 0.5, age);
    col = mix(col, vec3(0.17, 0.075, 0.03), smoothstep(1.0, 0.8, length(q * vec2(1.0, 2.6))) * step(0.0, q.y) * born);
    vec2 f = (q + vec2(0.0, 0.55)) * vec2(3.2, 1.7);
    float streak = exp(-q.x * q.x * 5.0) * smoothstep(0.1, 0.6, q.y) * exp(-q.y * 0.45) * (0.5 + 0.5 * sin(q.y * 9.0 - t * 5.0));
    col += (vec3(1.6, 1.15, 0.6) * exp(-dot(f, f)) * (0.85 + 0.15 * noise(vec2(t * 9.0, float(i))))
      + vec3(0.28, 0.135, 0.04) * exp(-dot(q, q) * 0.22) + vec3(0.9, 0.46, 0.12) * streak * water) * born;
  }

  gl_FragColor = vec4(col, 1.0);
}`;

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(`Could not load ${src}`));
  image.src = src;
});

export async function mountWater(canvas: HTMLCanvasElement, img: HTMLImageElement, pick: () => Still, isPaused: () => boolean): Promise<DuskWater> {
  const options = { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' as const };
  const gl2 = canvas.getContext('webgl2', options);
  const gl = (gl2 ?? canvas.getContext('webgl', options)) as WebGLRenderingContext | null;
  if (!gl) throw new Error('No WebGL');

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Link failed');
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    cover: at('uCover'), mouse: at('uMouse'), moon: at('uMoon'), time: at('uTime'),
    waterTop: at('uWaterTop'), temple: at('uTemple'), aspect: at('uAspect'), lamps: at('uLamps'),
  };
  gl.uniform1i(at('uImage'), 0);
  gl.uniform1i(at('uMap'), 1);

  const textures = [gl.createTexture(), gl.createTexture()];
  const upload = (unit: number, source: HTMLImageElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    // WebGL 2 can mip any size, which keeps stars and lamps from sparkling when scaled down.
    const mip = unit === 0 && !!gl2;
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  };

  const lamps = new Float32Array(LAMPS * 3).fill(-1);
  const water = { data: new Uint8ClampedArray(0), width: 0, height: 0 };
  let still = pick();
  let ready = false, visible = false, destroyed = false;
  let frame = 0, last = 0, time = 0, next = 0;
  let mouseX = 0, mouseY = 0, aimX = 0, aimY = 0;

  /** Same crop as the picture underneath: object-fit cover at its object-position. */
  const cover = () => {
    const width = canvas.clientWidth || 1, height = canvas.clientHeight || 1;
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    const drawnWidth = img.naturalWidth * scale, drawnHeight = img.naturalHeight * scale;
    const [px = 50, py = 50] = getComputedStyle(img).objectPosition.split(' ').map(parseFloat);
    return [
      width / drawnWidth, height / drawnHeight,
      -((width - drawnWidth) * px / 100) / drawnWidth, -((height - drawnHeight) * py / 100) / drawnHeight,
    ] as const;
  };

  const draw = () => {
    if (!ready || destroyed) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform4f(uniforms.cover, ...cover());
    gl.uniform2f(uniforms.mouse, mouseX, mouseY);
    gl.uniform2f(uniforms.moon, ...still.moon);
    gl.uniform1f(uniforms.time, time);
    gl.uniform1f(uniforms.waterTop, still.waterTop);
    gl.uniform1f(uniforms.temple, still.temple);
    gl.uniform1f(uniforms.aspect, img.naturalWidth / img.naturalHeight);
    gl.uniform3fv(uniforms.lamps, lamps);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.ready = '';
  };

  const running = () => ready && visible && !destroyed && !document.hidden && !isPaused();
  const schedule = () => {
    if (!frame && running()) frame = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    frame = 0;
    if (!running()) return;
    if (now - last >= FRAME_MS) {
      time += Math.min((now - last) / 1000, 0.1);
      last = now;
      mouseX += (aimX - mouseX) * 0.08;
      mouseY += (aimY - mouseY) * 0.08;
      draw();
    }
    schedule();
  }

  /** Runs again when the picture switches between its wide and tall versions. */
  const load = async () => {
    const chosen = pick();
    await img.decode().catch(() => {});
    const map = await loadImage(chosen.map);
    if (destroyed || !img.naturalWidth) return;
    still = chosen;
    upload(0, img);
    upload(1, map);
    const scratch = document.createElement('canvas');
    scratch.width = map.naturalWidth;
    scratch.height = map.naturalHeight;
    const context = scratch.getContext('2d', { willReadFrequently: true });
    context?.drawImage(map, 0, 0);
    water.data = context?.getImageData(0, 0, scratch.width, scratch.height).data ?? new Uint8ClampedArray(0);
    water.width = scratch.width;
    water.height = scratch.height;
    lamps.fill(-1);
    ready = true;
    draw();
    schedule();
  };

  const isWater = (u: number, v: number) => {
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    return water.data[(Math.floor(v * water.height) * water.width + Math.floor(u * water.width)) * 4] > 127;
  };

  const host = canvas.parentElement ?? canvas;
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const box = host.getBoundingClientRect();
    aimX = ((event.clientX - box.left) / box.width) * 2 - 1;
    aimY = ((event.clientY - box.top) / box.height) * 2 - 1;
  };
  const onLeave = () => { aimX = 0; aimY = 0; };
  const onReload = () => { void load(); };
  const onLost = () => { destroyed = true; delete canvas.dataset.ready; };
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  const sized = new ResizeObserver(draw);

  await load();
  host.addEventListener('pointermove', onPointer);
  host.addEventListener('pointerleave', onLeave);
  img.addEventListener('load', onReload);
  canvas.addEventListener('webglcontextlost', onLost);
  document.addEventListener('visibilitychange', schedule);
  seen.observe(canvas);
  sized.observe(canvas);

  return {
    float(point) {
      if (!ready || destroyed) return false;
      const [sx, sy, ox, oy] = cover();
      let u = -1, v = -1;
      if (point) {
        const box = canvas.getBoundingClientRect();
        u = ((point.x - box.left) / box.width) * sx + ox;
        v = ((point.y - box.top) / box.height) * sy + oy;
      } else {
        for (let i = 0; i < 40 && !isWater(u, v); i++) {
          u = ox + sx * (0.15 + Math.random() * 0.7);
          v = still.waterTop + 0.02 + Math.random() * (oy + sy - still.waterTop - 0.08);
        }
      }
      if (!isWater(u, v)) return false;
      lamps.set([u, v, time], next * 3);
      next = (next + 1) % LAMPS;
      // While paused there is no next frame, so show the lamp fully lit now.
      if (isPaused()) lamps[((next + LAMPS - 1) % LAMPS) * 3 + 2] = Math.max(0, time - 1);
      draw();
      return true;
    },
    refresh() {
      last = performance.now();
      draw();
      schedule();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      host.removeEventListener('pointermove', onPointer);
      host.removeEventListener('pointerleave', onLeave);
      img.removeEventListener('load', onReload);
      canvas.removeEventListener('webglcontextlost', onLost);
      document.removeEventListener('visibilitychange', schedule);
      textures.forEach((texture) => gl.deleteTexture(texture));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

/**
 * The intro's world, drawn by one fragment shader: a procedural sky (sharp at any resolution), the
 * Konark wheel turning behind the temples, and the temples themselves as a cut-out foreground.
 * Everything is a function of the state passed to `frame`, so it can never drift from the music.
 */
const SCENE_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uScale, uTime, uDawn, uBeat, uCharge, uAngle, uRadius, uWheel, uSpread, uIris, uFade;
uniform vec2 uCenter, uPointer;
uniform vec3 uCursor;
uniform vec4 uLand;
uniform vec4 uRing[8];
uniform sampler2D uTemples, uWheelMap;
out vec4 outColor;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
  float unit = min(uSize.x, uSize.y);

  // Beat rings and touch ripples bend the picture as they travel outwards.
  vec2 bend = vec2(0);
  float ringLight = 0.;
  for (int i = 0; i < 8; i++) {
    vec4 r = uRing[i];
    if (r.w <= 0.) continue;
    vec2 d = p - r.xy;
    float len = length(d) + .001;
    float x = (len - r.z * unit * 1.15) / (unit * (.035 + r.z * .05));
    float k = exp(-x * x) * r.w * exp(-r.z * 2.6);
    bend += d / len * k;
    ringLight += k;
  }
  vec2 q = p - bend * unit * .022;

  // ── Sky ──
  vec2 s = q + uPointer * 6.;
  float horizon = uLand.y + uLand.w * .69;
  float up = clamp(s.y / horizon, 0., 1.);
  vec3 night = mix(vec3(.022, .026, .095), vec3(.105, .07, .255), up);
  night += vec3(.62, .20, .05) * pow(up, 7.) * (.5 + uBeat * .35);
  vec2 cell = floor(s / 26.), inCell = fract(s / 26.) - .5;
  float seed = hash(cell);
  vec2 starAt = (vec2(hash(cell + 7.1), hash(cell + 3.7)) - .5) * .7;
  float star = step(.86, seed) * smoothstep(.055, .0, length(inCell - starAt)) * (.45 + .55 * sin(uTime * 2.2 + seed * 90.));
  night += vec3(1., .92, .78) * star * (1. - up) * 1.1;

  vec2 fromSun = s - uCenter;
  float dist = length(fromSun);
  float dn = length(fromSun / vec2(uSize.x > uSize.y ? 1.45 : 1.05, 1.)) / (unit * .62);
  vec3 dawn = mix(vec3(1., .955, .83), vec3(1., .83, .52), smoothstep(.1, .62, dn));
  dawn = mix(dawn, vec3(.975, .565, .27), smoothstep(.55, 1.02, dn));
  dawn = mix(dawn, vec3(.62, .235, .32), smoothstep(.95, 1.5, dn));
  dawn = mix(dawn, vec3(.17, .095, .33), smoothstep(1.35, 2.3, dn));
  float cloud = noise(vec2(s.x / unit * 3.2 + uTime * .05, s.y / unit * 15.)) * .65
              + noise(vec2(s.x / unit * 7. - uTime * .04, s.y / unit * 34.)) * .35;
  dawn += vec3(.2, .1, .07) * smoothstep(.52, .85, cloud) * smoothstep(.45, 1.2, dn);

  // Sixteen rays, one per spoke, so the light itself turns on the beat.
  float ray = pow(.5 + .5 * cos((atan(fromSun.y, fromSun.x) - uAngle) * 16.), 3.);
  float rayFall = smoothstep(uRadius * .9, uRadius * 1.5, dist) * exp(-dist / (unit * .8));
  dawn += vec3(1., .8, .45) * ray * rayFall * (.16 + uBeat * .3);

  float front = clamp((uDawn * 3.2 - dn) * 1.5, 0., 1.);
  front = front * front * (3. - 2. * front);
  vec3 color = mix(night, dawn, front);

  // Glow that gathers behind the wheel before sunrise.
  float ember = exp(-dist / (uRadius * (1.05 - uCharge * .5)));
  color += vec3(1., .46, .13) * ember * (.16 + uBeat * .34 + uCharge * 1.1) * uWheel * (1. - front);
  color += vec3(1., .5, .16) * ray * rayFall * uWheel * (uBeat * .28 + uCharge * .5) * (1. - front);

  // ── Konark wheel ──
  float ca = cos(uAngle), sa = sin(uAngle);
  vec2 w = mat2(ca, -sa, sa, ca) * fromSun / (uRadius * 2.) + .5;
  vec4 wheel = texture(uWheelMap, w);
  if (w.x < 0. || w.y < 0. || w.x > 1. || w.y > 1.) wheel = vec4(0);
  // Draws itself in clockwise during the pick-up bar.
  float sweep = fract(atan(fromSun.x, -fromSun.y) / 6.28318 + 1.);
  float drawn = smoothstep(0., .06, uWheel * 1.07 - sweep);
  vec3 bronze = wheel.rgb * mix(vec3(.62, .5, .52) + vec3(.95, .62, .3) * (uBeat + uCharge), vec3(1.5, 1.3, 1.05), front);
  float wheelAlpha = wheel.a * drawn * mix(1., .4, front);
  color = mix(color, bronze / max(wheel.a, .01), wheelAlpha);

  // ── Temples: the two sides part like gates when the sun breaks ──
  float lx = (q.x + uPointer.x * 16. - uLand.x) / uLand.z;
  float a = .4245, b = .5535, mid = .489, grow = uSpread * (b - a) * .5;
  float u = lx < mid ? (lx < a - grow ? lx + grow : mid - (mid - lx) * (mid - a) / (mid - a + grow))
                     : (lx > b + grow ? lx - grow : mid + (lx - mid) * (b - mid) / (b - mid + grow));
  float v = (q.y + uPointer.y * 7. - uLand.y) / uLand.w;
  float water = smoothstep(.803, .82, v);
  u += water * sin(v * 210. - uTime * 2.4) * (.0009 + uBeat * .0011) * (1. + (v - .8) * 9.);
  vec4 land = v < 0. ? vec4(0) : texture(uTemples, vec2(u, min(v, .996)));
  float landFront = clamp((uDawn * 3.2 - dn * .8) * 1.2, 0., 1.);
  vec3 light = mix(vec3(.36, .31, .44) + vec3(.62, .36, .16) * (uBeat * .75 + uCharge * .6), vec3(1.22, 1.1, .95) + uBeat * .14, landFront);
  float cursorLight = uCursor.z * exp(-length(p - uCursor.xy) / (unit * .16));
  light += vec3(1., .72, .4) * cursorLight * .9;
  float shimmer = .55 + .45 * noise(vec2(s.x / unit * 14., v * 170. - uTime * 1.6));
  float path = exp(-abs(q.x - uCenter.x) / (unit * (.12 + max(v - .8, 0.) * .9)));
  land.rgb = land.rgb * light;
  land.rgb += vec3(1., .62, .27) * water * path * shimmer * (landFront * .85 + uWheel * (uBeat * .3 + uCharge * .4) * (1. - landFront));
  color = color * (1. - land.a) + land.rgb;
  // Morning haze along the far bank.
  color += vec3(1., .66, .34) * landFront * .16 * exp(-(v - .76) * (v - .76) * 121.);

  color += vec3(1., .74, .4) * (ringLight * mix(.2, .12, front) + cursorLight * .1);
  float edge = length((p / uSize - .5) * vec2(1.05, 1.15));
  color *= 1. - smoothstep(.42, .86, edge) * .55;
  color *= uFade;
  color += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 200.; // dither: no banding in the gradients

  // Exit: the sun opens into the site.
  float alpha = 1.;
  if (uIris >= 0.) {
    float e = length(p - uCenter) - uIris;
    alpha = smoothstep(-1., 1., e);
    color += vec3(1., .8, .45) * exp(-max(e, 0.) / (unit * .05)) * 1.1;
  }
  outColor = vec4(clamp(color, 0., 1.) * alpha, alpha);
}`;

const SCENE_VERTEX = /* glsl */ `#version 300 es
in vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0, 1); }`;

// Sparks are stateless: every position is computed from a seed and the clock.
const SPARK_VERTEX = /* glsl */ `#version 300 es
in vec4 aSeed;
uniform vec2 uSize, uCenter, uPointer;
uniform float uScale, uTime, uSinceDrop, uBeat, uCharge, uRadius, uIris, uFade;
uniform vec3 uTap;
out float vAlpha;
void main() {
  float unit = min(uSize.x, uSize.y);
  float turn = aSeed.x * 6.28318;
  vec2 dir = vec2(cos(turn), sin(turn)), pos;
  float size, alpha;
  if (aSeed.w < .45) {            // embers rising off the water
    float life = fract(aSeed.z + uTime * (.035 + aSeed.y * .05));
    pos = vec2(aSeed.x * uSize.x + sin(uTime * .7 + aSeed.z * 40.) * 22., uSize.y * (1.02 - life * 1.05));
    pos = mix(pos, uCenter + dir * uRadius, uCharge * uCharge * .75);
    size = 1.4 + aSeed.y * 2.4 + uBeat * 1.3;
    alpha = sin(life * 3.14159) * (.35 + uBeat * .5) * (.6 + .4 * sin(uTime * 5. + aSeed.z * 60.));
  } else if (aSeed.w < .8) {      // sunburst on the drop
    float t = max(uSinceDrop, 0.);
    pos = uCenter + dir * (uRadius * .5 + unit * (.25 + aSeed.y * .85) * (1. - exp(-t * 2.4)));
    pos.y += t * t * unit * .035;
    size = 1.6 + aSeed.z * 3.4;
    alpha = uSinceDrop < 0. ? 0. : exp(-t * (1. + aSeed.z * 1.3)) * 1.1;
  } else {                        // a small burst wherever the visitor touches
    float t = uTap.z;
    pos = uTap.xy + dir * unit * (.03 + aSeed.y * .17) * (1. - exp(-t * 5.)) + vec2(0, t * t * unit * .16);
    size = 1.6 + aSeed.z * 2.6;
    alpha = t < 0. ? 0. : exp(-t * 3.4);
  }
  pos -= uPointer * size * 3.;
  if (uIris >= 0. && length(pos - uCenter) < uIris) alpha = 0.;
  vAlpha = alpha * uFade;
  gl_Position = vec4(pos / uSize * vec2(2, -2) + vec2(-1, 1), 0, 1);
  gl_PointSize = size * uScale * 2.;
}`;

const SPARK_FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
in float vAlpha;
out vec4 outColor;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float core = smoothstep(.55, .3, d) + .35 * smoothstep(1., .3, d);
  outColor = vec4(vec3(1., .8, .46) * core * vAlpha, 0.);
}`;

export interface SceneState {
  time: number;
  beat: number;
  dawn: number;
  charge: number;
  angle: number;
  radius: number;
  wheel: number;
  spread: number;
  sinceDrop: number;
  /** Radius of the opening in CSS pixels, or -1 while closed. */
  iris: number;
  fade: number;
  pointerX: number;
  pointerY: number;
  cursor: number;
}

export interface LoaderScene {
  ready: Promise<void>;
  resize(center: { x: number; y: number }): void;
  ring(x: number, y: number, strength: number): void;
  tap(x: number, y: number): void;
  frame(state: SceneState, dt: number): void;
  dispose(): void;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.fetchPriority = 'high';
  image.src = src;
  return image.decode().then(() => image);
}

/** Returns null when WebGL2 is not available; the loader then shows a still background instead. */
export function createLoaderScene(canvas: HTMLCanvasElement, templesUrl: string, wheelUrl: string, lite: boolean): LoaderScene | null {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!context) return null;
  const gl = context;

  function program(vertex: string, fragment: string, attribute: string) {
    const result = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(result, shader);
    }
    gl.bindAttribLocation(result, 0, attribute);
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) {
      console.warn('Intro scene unavailable:', gl.getProgramInfoLog(result));
      return null;
    }
    const cache = new Map<string, WebGLUniformLocation | null>();
    return {
      use: () => gl.useProgram(result),
      at: (name: string) => {
        if (!cache.has(name)) cache.set(name, gl.getUniformLocation(result, name));
        return cache.get(name) ?? null;
      },
    };
  }

  const sceneProgram = program(SCENE_VERTEX, SCENE_FRAGMENT, 'aPosition');
  const sparkProgram = program(SPARK_VERTEX, SPARK_FRAGMENT, 'aSeed');
  if (!sceneProgram || !sparkProgram) return null;
  const scene = sceneProgram;
  const sparks = sparkProgram;

  function geometry(data: Float32Array, size: number) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
    return vao;
  }
  const sparkCount = lite ? 150 : 300;
  const triangle = geometry(new Float32Array([-1, -1, 3, -1, -1, 3]), 2);
  const seeds = geometry(Float32Array.from({ length: sparkCount * 4 }, () => Math.random()), 4);

  let loaded = false;
  let disposed = false;
  const ready = Promise.all([loadImage(templesUrl), loadImage(wheelUrl)]).then((images) => {
    if (disposed) return;
    images.forEach((image, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    loaded = true;
  });

  // Lowers the canvas resolution when the device is too slow, but only keeps the change if it helped:
  // a phone capped at 30 fps to save battery would otherwise lose sharpness for nothing.
  let quality = Math.min(window.devicePixelRatio || 1, lite ? 1.75 : 2);
  let averageFrame = 1 / 60;
  let sampled = 0;
  let trial: { quality: number; frame: number } | null = null;
  let settled = false;
  let width = 1;
  let height = 1;
  let center = { x: 0, y: 0 };
  let land = [0, 0, 1, 1];
  const rings = Array.from({ length: 8 }, () => ({ x: 0, y: 0, age: 0, strength: 0 }));
  const ringData = new Float32Array(32);
  let nextRing = 0;
  const tapState = { x: 0, y: 0, age: -1 };

  function applySize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    canvas.width = Math.round(width * quality);
    canvas.height = Math.round(height * quality);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // The cut-out is 1672 × 641 and always sits on the bottom edge, wider than the screen.
    const landWidth = Math.max(width * 1.06, height * (width > height ? 1.55 : 0.92));
    const landHeight = (landWidth * 641) / 1672;
    land = [width / 2 - landWidth * 0.489, height - landHeight * 0.93, landWidth, landHeight];
  }

  function adapt(dt: number) {
    if (settled || dt > 0.09) return; // a single hitch says nothing about drawing speed
    averageFrame += (dt - averageFrame) * 0.08;
    if (++sampled < 45) return;
    sampled = 0;
    if (trial && averageFrame > trial.frame * 0.85) {
      quality = trial.quality;
      settled = true;
      applySize();
    } else if (averageFrame > 0.022 && quality > 0.8) {
      trial = { quality, frame: averageFrame };
      quality = Math.max(0.8, quality * 0.75);
      applySize();
    } else {
      trial = null;
    }
  }

  function shared(p: typeof scene, s: SceneState) {
    p.use();
    gl.uniform2f(p.at('uSize'), width, height);
    gl.uniform1f(p.at('uScale'), canvas.width / width);
    gl.uniform2f(p.at('uCenter'), center.x, center.y);
    gl.uniform2f(p.at('uPointer'), s.pointerX, s.pointerY);
    gl.uniform1f(p.at('uTime'), s.time);
    gl.uniform1f(p.at('uBeat'), s.beat);
    gl.uniform1f(p.at('uCharge'), s.charge);
    gl.uniform1f(p.at('uRadius'), s.radius);
    gl.uniform1f(p.at('uIris'), s.iris);
    gl.uniform1f(p.at('uFade'), s.fade);
  }

  return {
    ready,
    resize(next) {
      center = next;
      applySize();
    },
    ring(x, y, strength) {
      Object.assign(rings[nextRing], { x, y, age: 0, strength });
      nextRing = (nextRing + 1) % rings.length;
    },
    tap(x, y) {
      Object.assign(tapState, { x, y, age: 0 });
    },
    frame(s, dt) {
      if (!loaded || disposed || gl.isContextLost()) return;
      adapt(dt);

      rings.forEach((ring, i) => {
        ring.age += dt;
        if (ring.age > 2.4) ring.strength = 0;
        ringData.set([ring.x, ring.y, ring.age, ring.strength], i * 4);
      });
      if (tapState.age >= 0) tapState.age += dt;

      gl.disable(gl.BLEND);
      shared(scene, s);
      gl.uniform1f(scene.at('uDawn'), s.dawn);
      gl.uniform1f(scene.at('uAngle'), s.angle);
      gl.uniform1f(scene.at('uWheel'), s.wheel);
      gl.uniform1f(scene.at('uSpread'), s.spread * (width > height ? 1.75 : 0.6));
      gl.uniform3f(scene.at('uCursor'), (s.pointerX * 0.5 + 0.5) * width, (s.pointerY * 0.5 + 0.5) * height, s.cursor);
      gl.uniform4f(scene.at('uLand'), land[0], land[1], land[2], land[3]);
      gl.uniform4fv(scene.at('uRing[0]'), ringData);
      gl.uniform1i(scene.at('uTemples'), 0);
      gl.uniform1i(scene.at('uWheelMap'), 1);
      gl.bindVertexArray(triangle);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      shared(sparks, s);
      gl.uniform1f(sparks.at('uSinceDrop'), s.sinceDrop);
      gl.uniform3f(sparks.at('uTap'), tapState.x, tapState.y, tapState.age);
      gl.bindVertexArray(seeds);
      gl.drawArrays(gl.POINTS, 0, sparkCount);
    },
    dispose() {
      disposed = true;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

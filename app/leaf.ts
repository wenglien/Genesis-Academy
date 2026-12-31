import { bendPage, EYE, PAGE_RATIO, POINT, type Bend } from "./page-bend";
import { picturePage } from "./page-picture";

/** 正在翻的那一張紙。用 WebGL 把書頁的圖貼在彎曲的紙面上，連同光影一起畫。 */

const COLUMNS = 36, ROWS = 20;
/** 畫布蓋住的範圍，以一頁的寬度為 1，書脊在 x = 0。eye 是眼睛正對的位置。 */
export type View = { left: number; right: number; top: number; bottom: number; eye: number; width: number };
/** 紙的一面。page 是空的代表空白的背面。 */
export type Face = { page: HTMLElement | null; ink: HTMLCanvasElement | null };

const project = `
uniform vec4 area; uniform float eye;
vec4 project(vec3 p) {
  float w = (${EYE.toFixed(2)} - p.z) / ${EYE.toFixed(2)};
  vec2 middle = vec2(eye, ${(PAGE_RATIO / 2).toFixed(4)});
  vec2 seen = middle * w + (p.xy - middle);
  vec2 clip = (seen - area.xy * w) / (area.zw - area.xy) * 2.0 - w;
  return vec4(clip.x, -clip.y, -p.z * 0.5 * w, w);
}`;

const paperVertex = `#version 300 es
in vec3 spot; in vec3 normal; in vec2 place;
${project}
out vec3 facing; out vec2 at; out float height;
void main() { facing = normal; at = place; height = spot.z; gl_Position = project(spot); }`;

/** 光從左上方來。平放的時候剛好是原本的顏色，和底下真正的書頁接得起來。 */
const paperFragment = `#version 300 es
precision highp float;
in vec3 facing; in vec2 at; in float height;
uniform sampler2D front, back, frontInk, backInk;
uniform vec3 blank;
uniform bool hasBack;
out vec4 color;
void main() {
  bool recto = gl_FrontFacing;
  vec2 uv = recto ? at : vec2(1.0 - at.x, at.y);
  vec3 paper = recto ? texture(front, uv, -0.6).rgb : hasBack ? texture(back, uv, -0.6).rgb : blank;
  vec4 ink = recto ? texture(frontInk, uv, -0.6) : texture(backInk, uv, -0.6);
  paper *= 1.0 - ink.a + ink.rgb;
  vec3 light = normalize(vec3(-0.42, -0.24, 0.9));
  float lit = dot(normalize(facing) * (recto ? 1.0 : -1.0), light) / light.z;
  float shade = lit < 1.0 ? mix(1.0, max(lit, -0.2), recto ? 0.46 : 0.31) : 1.0 + (lit - 1.0) * 0.3;
  // 抬起來的紙，靠書脊的凹處比較暗，紙邊透出一點厚度。
  float raised = smoothstep(0.0, 0.25, height);
  shade *= 1.0 - 0.10 * raised * smoothstep(0.985, 1.0, at.x);
  vec3 dusk = vec3(0.42, 0.34, 0.25);
  color = vec4(min(vec3(1.0), paper * mix(dusk, vec3(1.0), shade)), 1.0);
}`;

/** 紙投在桌面上的影子：先畫在一張小圖上，越高的地方越淡，再把它暈開。 */
const shadowVertex = `#version 300 es
in vec3 spot;
${project}
out float height;
void main() { height = spot.z; gl_Position = project(vec3(spot.xy + spot.z * vec2(0.10, 0.09), 0.0)); }`;
const shadowFragment = `#version 300 es
precision highp float;
in float height; out vec4 color;
void main() { color = vec4(smoothstep(0.0, 0.10, height) * (0.62 - 0.42 * min(1.0, height))); }`;
const screenVertex = `#version 300 es
in vec2 corner; out vec2 at;
void main() { at = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;
const blurFragment = `#version 300 es
precision highp float;
in vec2 at; uniform sampler2D source; uniform vec2 way; uniform vec4 tint; out vec4 color;
void main() {
  float sum = texture(source, at).r * 0.2;
  sum += (texture(source, at + way).r + texture(source, at - way).r) * 0.17;
  sum += (texture(source, at + way * 2.0).r + texture(source, at - way * 2.0).r) * 0.12;
  sum += (texture(source, at + way * 3.0).r + texture(source, at - way * 3.0).r) * 0.07;
  sum += (texture(source, at + way * 4.0).r + texture(source, at - way * 4.0).r) * 0.04;
  color = tint.a > 0.0 ? vec4(tint.rgb * sum * tint.a, sum * tint.a) : vec4(sum);
}`;

function build(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  for (const [index, name] of ["spot", "normal", "place", "corner"].entries()) gl.bindAttribLocation(program, index, name);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "shader failed");
  return { program, at: (name: string) => gl.getUniformLocation(program, name) };
}

type Picture = { texture: WebGLTexture; ratio: number };

function setUp(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const paper = build(gl, paperVertex, paperFragment);
  const shadow = build(gl, shadowVertex, shadowFragment);
  const blur = build(gl, screenVertex, blurFragment);
  const points = new Float32Array((COLUMNS + 1) * (ROWS + 1) * POINT);
  const places = new Float32Array((COLUMNS + 1) * (ROWS + 1) * 2);
  const corners = new Uint16Array(COLUMNS * ROWS * 6);
  for (let row = 0; row <= ROWS; row++) for (let column = 0; column <= COLUMNS; column++) places.set([column / COLUMNS, row / ROWS], (row * (COLUMNS + 1) + column) * 2);
  for (let row = 0, next = 0; row < ROWS; row++) for (let column = 0; column < COLUMNS; column++, next += 6) {
    const a = row * (COLUMNS + 1) + column, c = a + COLUMNS + 1;
    corners.set([a, c, a + 1, a + 1, c, c + 1], next);
  }
  const buffer = (target: number, data: ArrayBufferView<ArrayBuffer>, usage: number) => { const made = gl.createBuffer(); gl.bindBuffer(target, made); gl.bufferData(target, data, usage); return made; };
  const sheet = gl.createVertexArray();
  gl.bindVertexArray(sheet);
  const moving = buffer(gl.ARRAY_BUFFER, points, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, POINT * 4, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, POINT * 4, 12);
  buffer(gl.ARRAY_BUFFER, places, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
  buffer(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  const screen = gl.createVertexArray();
  gl.bindVertexArray(screen);
  buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);

  const texture = (mips: boolean) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return made;
  };
  const crisp = gl.getExtension("EXT_texture_filter_anisotropic");
  const sharpen = () => { if (crisp) gl.texParameterf(gl.TEXTURE_2D, crisp.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
  const none = texture(false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const inks = [texture(true), texture(true)];
  const soft = [0, 1].map(() => ({ texture: texture(false), frame: gl.createFramebuffer() }));
  return { gl, paper, shadow, blur, points, sheet, moving, screen, texture, sharpen, none, inks, soft };
}

/** onGone：翻到一半畫不下去了，要馬上換回原本的翻法。 */
export function createLeaf(canvas: HTMLCanvasElement, onGone: () => void) {
  let kit: ReturnType<typeof setUp> = null;
  const pictures = new Map<HTMLElement, Picture>();
  let sketch: HTMLCanvasElement | undefined;
  let faces: [WebGLTexture | null, WebGLTexture | null] = [null, null];
  let inked = [false, false];
  let view: View | null = null;
  let small = [0, 0];
  // 最多用兩倍解析度。翻動的時候看不出更細的差別，記憶體卻差很多。
  let finest = 2;
  const sharpness = () => Math.min(finest, window.devicePixelRatio || 1);

  const start = () => { pictures.clear(); small = [0, 0]; try { kit = setUp(canvas); } catch (error) { kit = null; console.warn("page bending is off", error); } };
  // 平板切到別的 App 太久，系統會收回繪圖資源；回來之後重新準備，這段期間先用原本的翻頁。
  const onLost = (event: Event) => { event.preventDefault(); kit = null; onGone(); };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", start);
  start();

  /** 先把書頁畫好放著，手指一拖就能直接用。書頁上的字不會變，所以畫一次就好；筆跡另外疊上去。 */
  function prepare(page: HTMLElement, ratio: number): WebGLTexture | null {
    if (!kit) return null;
    const { gl } = kit;
    const known = pictures.get(page);
    if (known?.ratio === ratio) return known.texture;
    for (const [old, { texture }] of pictures) if (old === page || !old.isConnected) { gl.deleteTexture(texture); pictures.delete(old); }
    try {
      sketch = picturePage(page, ratio, sketch);
    } catch (error) {
      // 舊的瀏覽器少了某個繪圖功能：以後都用原本的翻法。
      console.warn("page bending is off", error);
      kit = null;
      return null;
    }
    const texture = kit.texture(true);
    kit.sharpen();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sketch);
    gl.generateMipmap(gl.TEXTURE_2D);
    pictures.set(page, { texture, ratio });
    return texture;
  }

  return {
    get ready() { return Boolean(kit); },
    sharpness,
    /** 這台裝置跟不上：先降低解析度，還是不行就不彎了。 */
    slower() { if (sharpness() > 1) finest = 1; else kit = null; },
    has: (page: HTMLElement, ratio: number) => pictures.get(page)?.ratio === ratio,
    prepare,
    /** 字型換好之後，之前畫的都不算數。 */
    forget() { if (kit) for (const { texture } of pictures.values()) kit.gl.deleteTexture(texture); pictures.clear(); },
    /** 開始翻：決定兩面的內容與畫布大小。 */
    hold(front: Face, back: Face, ratio: number, next: View) {
      if (!kit || !front.page) return false;
      const { gl, inks } = kit;
      faces = [prepare(front.page, ratio), back.page && prepare(back.page, ratio)];
      if (!faces[0] || (back.page && !faces[1])) return false;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      inked = [front, back].map(({ ink }, side) => {
        if (!ink) return false;
        gl.bindTexture(gl.TEXTURE_2D, inks[side]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ink);
        gl.generateMipmap(gl.TEXTURE_2D);
        return true;
      });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      view = next;
      const dots = next.width * sharpness();
      const width = Math.round((next.right - next.left) * dots), height = Math.round((next.bottom - next.top) * dots);
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const size = [Math.max(1, Math.round(width / sharpness() / 7)), Math.max(1, Math.round(height / sharpness() / 7))];
      if (small[0] !== size[0] || small[1] !== size[1]) {
        small = size;
        for (const { texture, frame } of kit.soft) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      return !gl.isContextLost();
    },
    /** 畫出這一刻的樣子，回傳書頁最右邊到哪裡：一次一頁時，用來知道是不是已經整張離開畫面。 */
    draw(bend: Bend): number {
      if (!kit || !view) return -Infinity;
      const { gl, paper, shadow, blur, points, sheet, moving, screen, none, inks, soft } = kit;
      bendPage(bend, COLUMNS, ROWS, points);
      gl.bindVertexArray(sheet);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, points);
      const look = ({ at }: typeof paper) => { gl.uniform4f(at("area"), view!.left, view!.top, view!.right, view!.bottom); gl.uniform1f(at("eye"), view!.eye); };
      const count = COLUMNS * ROWS * 6;

      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.viewport(0, 0, small[0], small[1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, soft[0].frame);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(shadow.program);
      look(shadow);
      gl.blendEquation(gl.MAX);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      gl.blendEquation(gl.FUNC_ADD);

      gl.useProgram(blur.program);
      gl.bindVertexArray(screen);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(blur.at("source"), 0);
      gl.disable(gl.BLEND);
      const smear = (from: number, to: WebGLFramebuffer | null, x: number, y: number, strength: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to);
        gl.bindTexture(gl.TEXTURE_2D, soft[from].texture);
        gl.uniform2f(blur.at("way"), x / small[0], y / small[1]);
        gl.uniform4f(blur.at("tint"), 0.16, 0.11, 0.05, strength);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      smear(0, soft[1].frame, 1, 0, 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      smear(1, null, 0, 1, 1);

      gl.useProgram(paper.program);
      look(paper);
      gl.enable(gl.DEPTH_TEST);
      for (const [unit, [name, texture]] of ([["front", faces[0]], ["back", faces[1]], ["frontInk", inked[0] ? inks[0] : none], ["backInk", inked[1] ? inks[1] : none]] as const).entries()) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture ?? none);
        gl.uniform1i(paper.at(name), unit);
      }
      gl.uniform1i(paper.at("hasBack"), faces[1] ? 1 : 0);
      gl.uniform3f(paper.at("blank"), 0.992, 0.98, 0.949);
      gl.bindVertexArray(sheet);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      gl.activeTexture(gl.TEXTURE0);
      let farthest = -Infinity;
      for (let index = 0; index < points.length; index += POINT) farthest = Math.max(farthest, view.eye + (points[index] - view.eye) * EYE / (EYE - points[index + 2]));
      return farthest;
    },
    dispose() {
      if (kit) for (const { texture } of pictures.values()) kit.gl.deleteTexture(texture);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", start);
      kit = null;
      pictures.clear();
    },
  };
}
export type Leaf = ReturnType<typeof createLeaf>;

/* Draws a frame, or the moment between two frames, on the graphics chip.
   For the moment in between, both frames are pulled along the measured movement to where things would be at that instant, then blended.
   Returns null where that is not possible; the player then shows whole frames on a plain canvas. */
const VERTEX = `#version 300 es
out vec2 v; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); v = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0, 1); }`;
const PICTURE = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D a, b, m; uniform vec4 r; uniform vec2 q; uniform float t, k, s;
vec3 tap(sampler2D i, vec2 p) { return (texture(i, p + q).rgb + texture(i, p - q).rgb + texture(i, p + vec2(q.x, -q.y)).rgb + texture(i, p + vec2(-q.x, q.y)).rgb) * .25; }
void main() {
  vec2 p = v * r.xy + r.zw; if (t <= 0.) { o = vec4(tap(a, p), k); return; }
  vec2 f = texture(m, p).rg * s; vec3 A = tap(a, p - f * t), B = tap(b, p + f * (1. - t));
  float w = mix(t, smoothstep(.3, .7, t), smoothstep(.12, .4, length(A - B))); // where the two disagree, lean to the nearer one instead of showing both
  o = vec4(mix(A, B, w), k);
}`;
const POOL = 6; // frames kept on the chip

export function painter(canvas, changed) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true, powerPreference: "high-performance" }); if (!gl) return null;
  let u, flowTex, flowNow, pool = new Map(), clock = 0;
  function start() {
    const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PICTURE]]) { const h = gl.createShader(type); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn("film shader:", gl.getProgramInfoLog(p)); return; }
    gl.useProgram(p); u = Object.fromEntries(["a", "b", "m", "r", "q", "t", "k", "s"].map((n) => [n, gl.getUniformLocation(p, n)])); gl.uniform1i(u.a, 0); gl.uniform1i(u.b, 1); gl.uniform1i(u.m, 2);
    gl.bindVertexArray(gl.createVertexArray()); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); pool = new Map(); flowTex = tex(); flowNow = null;
  }
  const tex = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [n, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, val); return x; };
  const room = (w, h) => { const x = tex(); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); return { x, w, h }; };
  function frame(i, bits) { // on the chip already, or sent there now in place of the one unused for longest
    let e = pool.get(i); if (!e) { const img = bits(i); if (!img) return null; let old = null; if (pool.size >= POOL) for (const [k, x] of pool) if (!old || x.used < old[1].used) old = [k, x];
      if (old) pool.delete(old[0]); if (old && (old[1].w !== img.width || old[1].h !== img.height)) { gl.deleteTexture(old[1].x); old = null; }
      e = old ? old[1] : room(img.width, img.height); gl.bindTexture(gl.TEXTURE_2D, e.x); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); pool.set(i, e); }
    e.used = ++clock; return e;
  }
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); u = null; }); canvas.addEventListener("webglcontextrestored", () => { start(); changed(); });
  start(); if (!u) return { draw() {}, ahead() {}, clear() {} };
  return {
    clear() { pool.forEach((e) => gl.deleteTexture(e.x)); pool.clear(); flowNow = null; },
    ahead(list, bits) { const i = u ? list.find((k) => !pool.has(k) && bits(k)) : undefined; if (i !== undefined) { gl.activeTexture(gl.TEXTURE0); frame(i, bits); } }, // one at a time, so no single screen refresh has to wait for several
    draw(i, t, alpha, bits, flow, focus) {
      if (!u) return; gl.activeTexture(gl.TEXTURE0); const A = frame(i, bits), B = t ? frame(i + 1, bits) : A; if (!A || !B) return;
      const W = canvas.width, H = canvas.height, z = Math.max(W / A.w, H / A.h), w = A.w * z, h = A.h * z, x = Math.min(0, Math.max(W - w, W / 2 - w * focus[0])), y = Math.min(0, Math.max(H - h, H / 2 - h * focus[1])), soft = Math.min(0.5, Math.max(0, (1 / z - 1) * 0.3));
      if (t && flowNow !== flow.id + i) { flowNow = flow.id + i; gl.bindTexture(gl.TEXTURE_2D, flowTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8_SNORM, flow.w, flow.h, 0, gl.RG, gl.BYTE, flow.pair(i)); }
      gl.bindTexture(gl.TEXTURE_2D, A.x); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.x); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, flowTex);
      gl.viewport(0, 0, W, H); gl.uniform4f(u.r, W / w, H / h, -x / w, -y / h); gl.uniform2f(u.q, soft / w, soft / h); gl.uniform1f(u.t, t); gl.uniform1f(u.k, alpha); gl.uniform1f(u.s, t ? flow.scale[i] : 0);
      alpha < 1 ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/* <shape>.flow, written by blender/film/flow.mjs: pairs, grid, a scale per pair, then one signed byte per value stored as steps along each row */
let made = 0;
export async function flowFile(dir) {
  if (typeof DecompressionStream === "undefined") return null; const r = await fetch(dir.replace(/\/([LSP])-[^/]+$/, "/$1.flow")); if (!r.ok) return null;
  const raw = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(), d = new DataView(raw), pairs = d.getUint16(0, true), w = d.getUint16(2, true), h = d.getUint16(4, true), N = w * h, scale = Float32Array.from({ length: pairs }, (_, i) => d.getFloat32(8 + 4 * i, true)), bytes = new Int8Array(raw, 8 + 4 * pairs);
  const move = Float32Array.from({ length: pairs }, (_, i) => { let s = 0; for (let c = 0; c < 2; c++) for (let y = 0, k = 2 * N * i + c * N; y < h; y++) for (let x = 0, v = 0; x < w; x++, k++) { v = ((v + bytes[k]) << 24) >> 24; s += Math.abs(v); } return s * scale[i]; });
  return { move, id: `${++made}/`, pairs, w, h, scale, pair(i) { const out = new Int8Array(2 * N), at = 2 * N * i; for (let c = 0; c < 2; c++) for (let y = 0, k = 0; y < h; y++) for (let x = 0, v = 0; x < w; x++, k++) { v = ((v + bytes[at + c * N + k]) << 24) >> 24; out[2 * k + c] = v; } return out; } };
}

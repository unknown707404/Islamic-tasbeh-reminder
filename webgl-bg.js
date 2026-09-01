// Suppress benign ResizeObserver loop warnings (known Chromium issue, not a real error)
window.addEventListener('error', function(e) {
  if (e.message && e.message.includes('ResizeObserver loop')) {
    e.stopImmediatePropagation();
    e.preventDefault();
  }
});

/* ============================================
   FLOATING LINES – Pure WebGL Background
   Adapted from Three.js FloatingLines shader
   Blue-themed animated wave lines
   ============================================ */

(function () {
  const canvas = document.getElementById('bgCanvas');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return;

  // ─── Shader Sources ────────────────────────

  const VERT = `
    attribute vec2 a_position;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision mediump float;

    uniform float u_time;
    uniform vec2  u_resolution;
    uniform float u_dark;

    #define PI 3.14159265359
    #define LINE_COUNT_TOP    8.0
    #define LINE_COUNT_MID    6.0
    #define LINE_COUNT_BOT    7.0
    #define LINE_THICKNESS    0.002
    #define GLOW_SPREAD       0.012

    // ── Color palette ──
    // Light mode: celestial blue
    vec3 colBgLight   = vec3(0.933, 0.961, 0.980);   // #eef5fa
    vec3 colLineAL    = vec3(0.286, 0.592, 0.816);   // #4997d0 celestial blue
    vec3 colLineBL    = vec3(0.228, 0.498, 0.722);   // #3a7fb8 deeper blue
    vec3 colGlowLight = vec3(0.286, 0.592, 0.816);   // celestial glow
    // Dark mode: deep neon blue
    vec3 colBgDark    = vec3(0.012, 0.027, 0.063);   // #030710
    vec3 colLineAD    = vec3(0.0, 0.85, 1.0);        // #00d9ff bright neon
    vec3 colLineBD    = vec3(0.0, 0.95, 1.0);        // #00f2ff electric neon
    vec3 colGlowDark  = vec3(0.0, 0.88, 1.0);        // brighter neon glow

    // ── Wave function for a single line ──
    float wave(float x, float seed, float time, float amp, float freq) {
      return amp * sin(x * freq + time * 0.6 + seed * 6.283)
           + amp * 0.5 * sin(x * freq * 1.7 + time * 0.35 + seed * 3.1)
           + amp * 0.25 * cos(x * freq * 2.9 + time * 0.8 + seed * 1.7);
    }

    // ── Draw one line with glow ──
    float lineSDF(vec2 uv, float y, float seed, float time, float amp, float freq) {
      float w = wave(uv.x, seed, time, amp, freq);
      float d = abs(uv.y - (y + w));
      // Sharp core + soft glow
      float core = smoothstep(LINE_THICKNESS, 0.0, d);
      float glow = smoothstep(GLOW_SPREAD, 0.0, d) * 0.7;
      return core + glow;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / u_resolution;
      float t = u_time;

      // Background color
      vec3 bg = mix(colBgLight, colBgDark, u_dark);

      // Pick line colors based on mode
      vec3 colLineA = mix(colLineAL, colLineAD, u_dark);
      vec3 colLineB = mix(colLineBL, colLineBD, u_dark);

      // Accumulate line contributions
      float lineAlpha = 0.0;
      vec3  lineColor = vec3(0.0);

      // Light mode lines are softer
      float modeAlpha = mix(0.45, 1.0, u_dark);

      vec3 glowCol = mix(colGlowLight, colGlowDark, u_dark);

      // ── Top wave group ──
      for (float i = 0.0; i < LINE_COUNT_TOP; i++) {
        float seed = i / LINE_COUNT_TOP;
        float y = 0.75 + seed * 0.15;
        float amp = 0.03 + seed * 0.015;
        float freq = 4.0 + i * 0.8;
        float a = lineSDF(uv, y, seed, t, amp, freq);
        float grad = mix(0.3, 1.0, seed);
        vec3 c = mix(colLineA, colLineB, grad);
        lineAlpha += a * (0.35 + 0.2 * seed) * modeAlpha;
        lineColor += c * a * (0.35 + 0.2 * seed) * modeAlpha;
      }

      // ── Middle wave group ──
      for (float i = 0.0; i < LINE_COUNT_MID; i++) {
        float seed = i / LINE_COUNT_MID;
        float y = 0.42 + seed * 0.16;
        float amp = 0.04 + seed * 0.02;
        float freq = 3.0 + i * 1.0;
        float a = lineSDF(uv, y, seed, t + 2.0, amp, freq);
        float grad = mix(0.0, 0.7, seed);
        vec3 c = mix(colLineB, colLineA, grad);
        lineAlpha += a * (0.3 + 0.18 * seed) * modeAlpha;
        lineColor += c * a * (0.3 + 0.18 * seed) * modeAlpha;
      }

      // ── Bottom wave group ──
      for (float i = 0.0; i < LINE_COUNT_BOT; i++) {
        float seed = i / LINE_COUNT_BOT;
        float y = 0.08 + seed * 0.2;
        float amp = 0.025 + seed * 0.018;
        float freq = 5.0 + i * 0.6;
        float a = lineSDF(uv, y, seed, t + 4.5, amp, freq);
        float grad = mix(0.5, 1.0, seed);
        vec3 c = mix(colLineA, colLineB, grad);
        lineAlpha += a * (0.28 + 0.15 * seed) * modeAlpha;
        lineColor += c * a * (0.28 + 0.15 * seed) * modeAlpha;
      }

      // Clamp accumulation
      lineAlpha = clamp(lineAlpha, 0.0, 1.0);

      // Composite
      vec3 col = mix(bg, lineColor / max(lineAlpha, 0.001), lineAlpha * 0.9);

      // Subtle vignette
      float vig = 1.0 - 0.25 * length((uv - 0.5) * vec2(1.4, 1.0));
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ─── Compile Helpers ───────────────────────

  function compileShader(src, type) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function createProgram(vSrc, fSrc) {
    const v = compileShader(vSrc, gl.VERTEX_SHADER);
    const f = compileShader(fSrc, gl.FRAGMENT_SHADER);
    if (!v || !f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  // ─── Setup ─────────────────────────────────

  const program = createProgram(VERT, FRAG);
  if (!program) return;

  gl.useProgram(program);

  // Full-screen quad
  const quad = new Float32Array([-1,-1, 1,-1, -1,1, 1,1]);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, 'a_position');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  // Uniforms
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uRes  = gl.getUniformLocation(program, 'u_resolution');
  const uDark = gl.getUniformLocation(program, 'u_dark');

  // ─── Resize ────────────────────────────────

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width  = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  window.addEventListener('resize', resize);
  resize();

  // ─── Dark Mode Tracking ────────────────────

  let darkVal = document.body.classList.contains('dark') ? 1.0 : 0.0;

  // Observe body class changes for dark mode toggle
  const mo = new MutationObserver(() => {
    darkVal = document.body.classList.contains('dark') ? 1.0 : 0.0;
  });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // ─── Render Loop ───────────────────────────

  const startTime = performance.now();

  function render() {
    const t = (performance.now() - startTime) * 0.001; // seconds

    gl.uniform1f(uTime, t);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uDark, darkVal);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  }

  render();
})();

/* SoSimTech 3D glass logo — raw WebGL, no dependencies.
   Geometry is the official pinwheel + sosimtech wordmark extruded offline (logo-mesh.bin).
   Falls back to the flat SVG lockup when WebGL or the mesh is unavailable. */
(function () {
  'use strict';

  var script = document.currentScript;
  var baseUrl = script && script.src ? new URL('.', script.src) : new URL('./', location.href);
  var meshUrl = new URL('assets/orbit/logo-mesh.bin', baseUrl).href;
  var meshUrlGz = new URL('assets/orbit/logo-mesh.bin.gz', baseUrl).href;
  var canvases = Array.prototype.slice.call(document.querySelectorAll('canvas.logo-canvas'));
  if (!canvases.length) return;

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var THEMES = {
    light: { deep: [0.025, 0.07, 0.58], light: [0.14, 0.54, 1.0], cool: [0.36, 0.92, 1.0], warm: [1.0, 0.38, 0.08] },
    dark: { deep: [0.50, 0.60, 0.82], light: [1.0, 0.99, 0.96], cool: [0.68, 0.93, 1.0], warm: [1.0, 0.86, 0.64] }
  };

  var VERT = [
    'attribute vec3 aPos;',
    'attribute vec3 aNrm;',
    'uniform mat3 uRot;',
    'uniform float uScale;',
    'uniform float uDist;',
    'uniform mat4 uProj;',
    'varying vec3 vPos;',
    'varying vec3 vNrm;',
    'void main(){',
    '  vec3 p = uRot * (aPos * uScale);',
    '  p.z -= uDist;',
    '  vPos = p;',
    '  vNrm = uRot * aNrm;',
    '  gl_Position = uProj * vec4(p, 1.0);',
    '}'
  ].join('\n');

  var FRAG = [
    'precision highp float;',
    'varying vec3 vPos;',
    'varying vec3 vNrm;',
    'uniform vec3 uDeep;',
    'uniform vec3 uLight;',
    'uniform vec3 uCool;',
    'uniform vec3 uWarm;',
    'uniform float uBack;',
    'uniform float uOpacity;',
    'void main(){',
    '  vec3 N = normalize(vNrm);',
    '  if (uBack > 0.5) N = -N;',
    '  vec3 V = normalize(-vPos);',
    '  float ndv = clamp(dot(N, V), 0.0, 1.0);',
    '  float fres = pow(1.0 - ndv, 2.3);',
    '  vec3 R = reflect(-V, N);',
    '  float sky = smoothstep(-0.35, 0.85, R.y);',
    '  float strip1 = smoothstep(0.50, 0.96, sin(R.x * 3.1 + R.y * 2.4 + 0.55));',
    '  float strip2 = smoothstep(0.70, 0.99, sin(R.x * 5.3 - R.y * 3.2 + 2.1));',
    '  float env = clamp(0.28 + 0.44 * sky + 0.36 * strip1 + 0.14 * strip2, 0.0, 1.0);',
    '  vec3 base = mix(uDeep, uLight, clamp(0.10 + env * 0.72 + R.y * 0.14, 0.0, 1.0));',
    '  base = mix(base, uDeep * 0.60, fres * 0.72);',
    '  float df = pow(1.0 - ndv, 1.65);',
    '  float warmMix = smoothstep(0.10, 0.90, R.x * 0.5 + 0.5);',
    '  vec3 edge = mix(uCool, uWarm, warmMix);',
    '  base = mix(base, edge, clamp(df * 0.62, 0.0, 0.62));',
    '  vec3 L1 = normalize(vec3(-0.45, 0.85, 0.75));',
    '  vec3 L2 = normalize(vec3(0.62, -0.30, 0.75));',
    '  vec3 H1 = normalize(L1 + V);',
    '  vec3 H2 = normalize(L2 + V);',
    '  float s1 = pow(max(dot(N, H1), 0.0), 92.0);',
    '  float s2 = pow(max(dot(N, H2), 0.0), 34.0);',
    '  float sw = pow(max(dot(N, normalize(vec3(0.05, 0.92, 0.38) + V)), 0.0), 11.0);',
    '  vec3 col;',
    '  float alpha;',
    '  if (uBack > 0.5) {',
    '    col = mix(uDeep * 0.46, uLight * 0.58, 0.18 + 0.44 * sky);',
    '    col = mix(col, edge, clamp(df * 0.55, 0.0, 0.55));',
    '    col += uLight * (sw * 0.10);',
    '    alpha = mix(0.36, 0.68, fres);',
    '  } else {',
    '    col = base + vec3(1.0) * (s1 * 1.85 + s2 * 0.70) + uLight * (sw * 0.30) + vec3(1.0) * pow(1.0 - ndv, 4.2) * 0.52;',
    '    alpha = mix(0.62, 0.96, fres);',
    '    alpha = clamp(alpha + s1 * 0.30 + s2 * 0.12, 0.0, 0.98);',
    '  }',
    '  alpha *= uOpacity;',
    '  gl_FragColor = vec4(col * alpha, alpha);',
    '}'
  ].join('\n');

  var meshPromise = null;
  function fetchMesh(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('logo mesh ' + r.status);
      return r.arrayBuffer();
    });
  }
  function gunzipBuffer(buf) {
    if (typeof DecompressionStream !== 'function' || typeof Blob !== 'function') {
      return Promise.reject(new Error('gzip decode unavailable'));
    }
    var stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }
  function loadMesh() {
    if (!meshPromise) {
      // Prefer the ~106 KB gzipped mesh; fall back to the raw mesh on old engines
      // or if a host already served the .gz pre-decompressed.
      meshPromise = fetch(meshUrlGz).then(function (r) {
        if (!r.ok) throw new Error('logo mesh ' + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        var dv = new DataView(buf);
        var isGzip = buf.byteLength > 2 && dv.getUint8(0) === 0x1f && dv.getUint8(1) === 0x8b;
        return isGzip ? gunzipBuffer(buf) : buf;
      }).catch(function () {
        return fetchMesh(meshUrl);
      }).then(parseMesh);
    }
    return meshPromise;
  }

  function parseMesh(buf) {
    var dv = new DataView(buf);
    if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x534c4731) throw new Error('logo mesh signature');
    var count = dv.getUint32(4, true);
    if (!count || count > 200000 || dv.byteLength < 20 + count * 9) throw new Error('logo mesh bounds');
    var aspect = dv.getFloat32(8, true);
    var height = dv.getFloat32(12, true);
    var depth = dv.getFloat32(16, true);
    var pos = new Float32Array(count * 3);
    var nrm = new Float32Array(count * 3);
    var o = 20;
    for (var i = 0; i < count; i++) {
      var k = i * 3;
      pos[k] = dv.getInt16(o, true) / 32767;
      pos[k + 1] = dv.getInt16(o + 2, true) / 32767;
      pos[k + 2] = dv.getInt16(o + 4, true) / 32767;
      nrm[k] = dv.getInt8(o + 6) / 127;
      nrm[k + 1] = dv.getInt8(o + 7) / 127;
      nrm[k + 2] = dv.getInt8(o + 8) / 127;
      o += 9;
    }
    return { count: count, aspect: aspect, height: height, depth: depth, pos: pos, nrm: nrm };
  }

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var err = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('logo shader: ' + err);
    }
    return sh;
  }

  function program(gl) {
    var vs = compile(gl, gl.VERTEX_SHADER, VERT);
    var fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('logo link');
    return prog;
  }

  function perspective(fovY, aspect, near, far) {
    var f = 1 / Math.tan(fovY / 2);
    var nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  var M3_X = new Float32Array(9), M3_Y = new Float32Array(9), M3_OUT = new Float32Array(9);
  function mul3(a, b, out) {
    for (var c = 0; c < 3; c++) {
      for (var r = 0; r < 3; r++) {
        out[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
      }
    }
    return out;
  }

  function rotation(rx, ry) {
    var cx = Math.cos(rx), sx = Math.sin(rx);
    var cy = Math.cos(ry), sy = Math.sin(ry);
    var X = M3_X, Y = M3_Y;
    X[0] = 1; X[1] = 0; X[2] = 0; X[3] = 0; X[4] = cx; X[5] = sx; X[6] = 0; X[7] = -sx; X[8] = cx;
    Y[0] = cy; Y[1] = 0; Y[2] = -sy; Y[3] = 0; Y[4] = 1; Y[5] = 0; Y[6] = sy; Y[7] = 0; Y[8] = cy;
    return mul3(Y, X, M3_OUT);
  }

  /* ---------- pointer tracking (shared across all logo instances) ---------- */
  var pointer = { x: 0, y: 0, active: false };
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    pointer.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    pointer.active = true;
  }, { passive: true });
  document.addEventListener('pointerleave', function () { pointer.active = false; });
  window.addEventListener('blur', function () { pointer.active = false; });

  var CAM_DIST = 6.0;
  var instances = [];
  var running = false;
  var lastTime = 0;
  var staticDrawn = false;
  var rafId = 0;
  function schedule() {
    if (!running || rafId || document.hidden) return;
    rafId = window.requestAnimationFrame(frame);
  }
  function invalidateStatic() {
    staticDrawn = false;
    schedule();
  }
  window.__sosimLogoIntro = function () {
    var t = performance.now();
    for (var i = 0; i < instances.length; i++) instances[i].introStart = t;
    invalidateStatic();
  };
  window.addEventListener('resize', invalidateStatic, { passive: true });
  document.addEventListener('visibilitychange', invalidateStatic);
  window.addEventListener('pageshow', invalidateStatic);
  window.addEventListener('focus', invalidateStatic);
  if (reduceMotion && reduceMotion.addEventListener) reduceMotion.addEventListener('change', invalidateStatic);
  else if (reduceMotion && reduceMotion.addListener) reduceMotion.addListener(invalidateStatic);

  function frame(now) {
    rafId = 0;
    if (document.hidden) { lastTime = now; return; }
    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000 || 0.016));
    lastTime = now;
    var reduced = reduceMotion && reduceMotion.matches;
    if (reduced) {
      if (!staticDrawn) {
        for (var j = 0; j < instances.length; j++) instances[j].update(now, 0);
        staticDrawn = true;
      }
      return;
    }
    for (var i = 0; i < instances.length; i++) instances[i].update(now, dt);
    schedule();
  }

  function LogoInstance(canvas, mesh) {
    this.canvas = canvas;
    this.mesh = mesh;
    this.theme = THEMES[canvas.dataset.logoTheme === 'dark' ? 'dark' : 'light'];
    this.anchor = canvas.closest('.logo-home');
    this.gl = null;
    this.prog = null;
    this.u = {};
    this.attrs = {};
    this.w = 0; this.h = 0;
    this.rotX = 0.06; this.rotY = 0.14;
    this.targetX = 0.06; this.targetY = 0.14;
    this.introStart = 0;
    this.ready = false;
    this.count = mesh.count;
    this.init();
  }

  LogoInstance.prototype.init = function () {
    var gl = null;
    try {
      var opts = { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, preserveDrawingBuffer: false, powerPreference: 'low-power' };
      gl = this.canvas.getContext('webgl', opts) || this.canvas.getContext('experimental-webgl', opts);
    } catch (err) { gl = null; }
    if (!gl) return;
    try {
      this.prog = program(gl);
      this.gl = gl;
      var u = this.u;
      ['uRot', 'uScale', 'uDist', 'uProj', 'uDeep', 'uLight', 'uCool', 'uWarm', 'uBack', 'uOpacity'].forEach(function (name) {
        u[name] = gl.getUniformLocation(this.prog, name);
      }, this);
      this.attrs.aPos = gl.getAttribLocation(this.prog, 'aPos');
      this.attrs.aNrm = gl.getAttribLocation(this.prog, 'aNrm');
      this.posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.mesh.pos, gl.STATIC_DRAW);
      this.nrmBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.nrmBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.mesh.nrm, gl.STATIC_DRAW);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
      this.visible = true;
      this.resize();
      if (!this.introStart || this.introStart < performance.now() - 60000) this.introStart = performance.now();
      this.ready = true;
      var self = this;
      if (!this.ro && window.ResizeObserver) {
        this.ro = new ResizeObserver(function () { self.resize(); invalidateStatic(); });
        this.ro.observe(this.canvas);
      }
      if (!this.io && 'IntersectionObserver' in window) {
        this.io = new IntersectionObserver(function (entries) { if (entries[0].isIntersecting) invalidateStatic(); self.visible = entries[0].isIntersecting; }, { threshold: 0.01 });
        this.io.observe(this.canvas);
      }
      if (!this.boundContext) {
        this.boundContext = true;
        this.canvas.addEventListener('webglcontextlost', function (e) {
          e.preventDefault();
          self.gl = null;
          self.ready = false;
          if (self.anchor) self.anchor.classList.remove('is-gl');
        }, false);
        this.canvas.addEventListener('webglcontextrestored', function () {
          self.gl = null;
          self.introStart = performance.now() - 2000;
          self.init();
          invalidateStatic();
        }, false);
      }
      this.update(performance.now(), 0.016);
      if (this.anchor && this.w > 0 && this.h > 0) this.anchor.classList.add('is-gl');
    } catch (err) {
      this.gl = null;
      if (window.console && console.warn) console.warn('SoSimTech logo fallback:', err && err.message ? err.message : err);
    }
  };

  LogoInstance.prototype.resize = function () {
    var gl = this.gl;
    if (!gl) return;
    var rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var w = Math.max(2, Math.round(rect.width * dpr));
    var h = Math.max(2, Math.round(rect.height * dpr));
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.canvas.width = w; this.canvas.height = h;
    // Long lens at a distance: keeps perspective depth while guaranteeing the rotating logo never leaves the frame.
    var aspect = w / h;
    var fitWidth = 1.22;
    var fov = 2 * Math.atan((fitWidth / aspect) / (2 * CAM_DIST));
    this.proj = perspective(fov, aspect, 2.0, 12.0);
  };

  LogoInstance.prototype.update = function (now, dt) {
    var gl = this.gl;
    if (!gl || !this.visible) return;
    if (!this.w || !this.h) return;
    var reduced = reduceMotion && reduceMotion.matches;
    var t = now / 1000;
    var tx = 0.05, ty = 0.16;
    if (!reduced) {
      if (pointer.active) { ty = pointer.x * 0.25; tx = pointer.y * 0.13; }
      tx += Math.sin(t * 0.48 + 1.1) * 0.014;
      ty += Math.sin(t * 0.62) * 0.030;
    }
    var ease = 1 - Math.exp(-dt * 5.2);
    if (dt > 0.1) ease = 1;
    this.rotX += (tx - this.rotX) * ease;
    this.rotY += (ty - this.rotY) * ease;

    var k = 1;
    if (!reduced) {
      k = Math.max(0, Math.min(1, (now - this.introStart) / 2000));
    }
    // smootherstep: zero velocity and zero acceleration at both ends
    var e = k * k * k * (k * (k * 6 - 15) + 10);
    var eOut = 1 - Math.pow(1 - k, 3);
    var spin = reduced ? 0 : (1 - e) * -Math.PI * 0.70;
    var tilt = reduced ? 0 : (1 - e) * 0.15;
    var scale = 0.95 + 0.05 * eOut;
    var mat = rotation(this.rotX + tilt + Math.PI, this.rotY + spin);
    var th = this.theme;

    gl.viewport(0, 0, this.w, this.h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(this.u.uProj, false, this.proj);
    gl.uniformMatrix3fv(this.u.uRot, false, mat);
    gl.uniform1f(this.u.uScale, scale);
    gl.uniform1f(this.u.uDist, CAM_DIST);
    gl.uniform3fv(this.u.uDeep, th.deep);
    gl.uniform3fv(this.u.uLight, th.light);
    gl.uniform3fv(this.u.uCool, th.cool);
    gl.uniform3fv(this.u.uWarm, th.warm);
    gl.uniform1f(this.u.uOpacity, Math.min(1, 0.30 + 0.85 * eOut));

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf);
    gl.enableVertexAttribArray(this.attrs.aPos);
    gl.vertexAttribPointer(this.attrs.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.nrmBuf);
    gl.enableVertexAttribArray(this.attrs.aNrm);
    gl.vertexAttribPointer(this.attrs.aNrm, 3, gl.FLOAT, false, 0, 0);

    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    // inner (back) walls first, then the outer glass surface
    gl.cullFace(gl.FRONT);
    gl.uniform1f(this.u.uBack, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
    gl.cullFace(gl.BACK);
    gl.uniform1f(this.u.uBack, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, this.count);
    gl.disable(gl.CULL_FACE);
  };

  loadMesh().then(function (mesh) {
    instances = canvases.map(function (c) { return new LogoInstance(c, mesh); }).filter(function (inst) { return inst.ready; });
    if (!instances.length) return;
    if (!running) { running = true; lastTime = performance.now(); schedule(); }
  }).catch(function (err) {
    if (window.console && console.warn) console.warn('SoSimTech logo mesh unavailable, using flat fallback.', err && err.message ? err.message : err);
  });
})();

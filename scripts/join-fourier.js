(function () {
  var canvas = document.querySelector(".join-fourier");
  if (!canvas) return;

  var host = canvas.parentElement;
  var ctx = canvas.getContext("2d");
  var stamps = document.createElement("canvas");
  var sctx = stamps.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var running = false;
  var start = null;
  var raf = null;
  var lastProgress = 0;
  var stampedLaps = 0;

  /*
    Contact visual: hypotrochoid (Spirograph).
    x(θ) = (R − r) cos(θ) + d cos(((R − r) / r) θ)
    y(θ) = (R − r) sin(θ) − d sin(((R − r) / r) θ)
    R = fixed circle, r = rolling circle, d = pen offset.
    Each closed lap rotates a bit and stays. Runs until you leave.
    Coral only. Sized to the empty contact slot.
  */
  var R = 7;
  var r = 2;
  var d = 2.1;
  var ROT_STEP = (Math.PI * 2) / 60;

  var CORAL = "rgba(232, 90, 74, 0.22)";
  var SAMPLES = 2400;
  var SPEED = 0.000144;

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    return b === 0 ? a : gcd(b, a % b);
  }

  var thetaMax = Math.PI * 2 * (r / gcd(R, r));
  var extent = Math.abs(R - r) + Math.abs(d);

  function sizeCanvas(target, dpr, w, h) {
    target.width = Math.floor(w * dpr);
    target.height = Math.floor(h * dpr);
    target.style.width = w + "px";
    target.style.height = h + "px";
    var c = target.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function slotSize() {
    var box = (host || canvas).getBoundingClientRect();
    return {
      w: Math.max(1, Math.floor(box.width)),
      h: Math.max(1, Math.floor(box.height)),
    };
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var size = slotSize();
    var keep = null;
    if (stamps.width && stamps.height) {
      keep = document.createElement("canvas");
      keep.width = stamps.width;
      keep.height = stamps.height;
      keep.getContext("2d").drawImage(stamps, 0, 0);
    }
    sizeCanvas(canvas, dpr, size.w, size.h);
    sizeCanvas(stamps, dpr, size.w, size.h);
    if (keep) {
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.drawImage(keep, 0, 0, stamps.width, stamps.height);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function pointAt(theta, scale) {
    var k = (R - r) / r;
    return {
      x: scale * ((R - r) * Math.cos(theta) + d * Math.cos(k * theta)),
      y: scale * ((R - r) * Math.sin(theta) - d * Math.sin(k * theta)),
    };
  }

  function spun(p, rot) {
    var c = Math.cos(rot);
    var s = Math.sin(rot);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
  }

  function layout() {
    var size = slotSize();
    var originX = size.w * 0.5;
    var originY = size.h * 0.5;
    var cornerDist = Math.hypot(originX, originY);
    var angle = (50.3 * Math.PI) / 180;
    var shift = cornerDist * 0.66;
    return {
      w: size.w,
      h: size.h,
      cx: originX - shift * Math.sin(angle),
      cy: originY + shift * Math.cos(angle),
      scale: (Math.min(size.w, size.h) * 0.82) / extent,
    };
  }

  function drawPath(target, cx, cy, scale, rot, from, until, color, width) {
    var i;
    var startI = Math.floor(SAMPLES * from);
    var n = Math.max(startI + 1, Math.floor(SAMPLES * until));
    var p;
    var q;
    var first = true;
    target.beginPath();
    for (i = startI; i <= n; i++) {
      p = spun(pointAt((i / SAMPLES) * thetaMax, scale), rot);
      q = { x: cx + p.x, y: cy + p.y };
      if (first) {
        target.moveTo(q.x, q.y);
        first = false;
      } else target.lineTo(q.x, q.y);
    }
    target.strokeStyle = color;
    target.lineWidth = width;
    target.lineCap = "round";
    target.lineJoin = "round";
    target.stroke();
  }

  function paint(progress) {
    var L = layout();
    var laps = Math.floor(progress);
    var frac = reduced ? 1 : progress - laps;
    var rot;

    if (reduced) {
      laps = 1;
      frac = 1;
    }

    while (stampedLaps < laps) {
      drawPath(
        sctx,
        L.cx,
        L.cy,
        L.scale,
        stampedLaps * ROT_STEP,
        0,
        1,
        CORAL,
        0.9
      );
      stampedLaps += 1;
    }

    lastProgress = progress;
    rot = laps * ROT_STEP;

    ctx.clearRect(0, 0, L.w, L.h);
    ctx.drawImage(stamps, 0, 0, L.w, L.h);
    drawPath(ctx, L.cx, L.cy, L.scale, rot, 0, frac, CORAL, 0.9);
  }

  function frame(ts) {
    if (!running) return;
    if (!start) start = ts;
    paint((ts - start) * SPEED);
    raf = requestAnimationFrame(frame);
  }

  function startDraw() {
    if (running) return;
    running = true;
    if (reduced) {
      paint(1);
      running = false;
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  function stopDraw() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  resize();
  window.addEventListener("resize", function () {
    resize();
    paint(reduced ? 1 : lastProgress);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopDraw();
    else startDraw();
  });

  startDraw();
})();

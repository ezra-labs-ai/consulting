(function () {
  var canvas = document.querySelector(".consult-lissajous");
  if (!canvas) return;

  var host = canvas.closest(".consult-hero");
  if (!host) return;

  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var running = false;
  var start = null;
  var raf = null;

  /* x = sin(a·t + δ), y = sin(b·t) — same family as ezralabsai.dev hero */
  var curves = [
    {
      a: 5,
      b: 4,
      d: Math.PI / 2,
      scaleX: 0.38,
      scaleY: 0.28,
      color: "rgba(38, 38, 38, 0.09)",
      width: 1.25,
    },
  ];

  function gcd(x, y) {
    return y === 0 ? x : gcd(y, x % y);
  }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = host.clientWidth;
    var h = host.clientHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawCurve(c, phase, w, h) {
    var g = gcd(c.a, c.b);
    var tMax = (2 * Math.PI * c.b) / g;
    var cx = w * 0.62;
    var cy = h * 0.42;
    var scaleX = w * c.scaleX;
    var scaleY = h * c.scaleY;
    var samples = 1000;
    var i;
    var t;
    var x;
    var y;

    ctx.beginPath();
    for (i = 0; i <= samples; i++) {
      t = (i / samples) * tMax;
      x = cx + scaleX * Math.sin(c.a * t + c.d + phase);
      y = cy + scaleY * Math.sin(c.b * t + phase * 0.5);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = c.color;
    ctx.lineWidth = c.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  function paint(phase) {
    var w = host.clientWidth;
    var h = host.clientHeight;
    ctx.clearRect(0, 0, w, h);
    curves.forEach(function (c) {
      drawCurve(c, phase, w, h);
    });
  }

  function frame(ts) {
    if (!running) return;
    if (!start) start = ts;
    paint((ts - start) * 0.00008);
    raf = requestAnimationFrame(frame);
  }

  function startDraw() {
    if (running) return;
    running = true;
    resize();
    paint(0);
    if (!reduced) raf = requestAnimationFrame(frame);
  }

  function stopDraw() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    start = null;
  }

  resize();
  paint(0);
  startDraw();

  window.addEventListener("resize", function () {
    resize();
    if (!running) paint(0);
  });

  reduced &&
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", function (e) {
      if (e.matches) stopDraw();
      else startDraw();
    });
})();
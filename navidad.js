/* Capa festiva de Navidad / Año Nuevo / Reyes. No toca datos ni layout. */
(function () {
  var Q = new URLSearchParams(location.search);
  var DEMO = Q.get("navidad") === "demo";
  var REDUCIR = false;
  try {
    REDUCIR = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {}

  var capa = null;
  var canvas = null;
  var ctx = null;
  var raf = 0;
  var fuegos = [];
  var firma = "";
  var activo = false;
  var cicloTimer = 0;

  function partesMx(d) {
    var fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Mexico_City",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hourCycle: "h23",
    });
    var p = {};
    fmt.formatToParts(d).forEach(function (x) {
      p[x.type] = x.value;
    });
    return {
      y: +p.year,
      m: +p.month,
      d: +p.day,
      h: +p.hour,
      min: +p.minute,
      s: +p.second,
    };
  }

  function ahora() {
    var n = partesMx(new Date());
    var f = Q.get("fecha");
    if (f) {
      var fp = f.split("-").map(Number);
      if (fp.length === 3 && fp[0] && fp[1] && fp[2]) {
        n.y = fp[0];
        n.m = fp[1];
        n.d = fp[2];
      }
    }
    var h = Q.get("hora");
    if (h) {
      var hp = h.split(":").map(Number);
      n.h = hp[0] || 0;
      n.min = hp[1] || 0;
    }
    return n;
  }

  function enTemporada(n) {
    if (DEMO) return true;
    return (n.m === 12 && n.d >= 24) || (n.m === 1 && n.d <= 6);
  }

  function esFeliz(n) {
    if (DEMO) return true;
    if (n.m === 12 && n.d === 31 && n.h >= 18) return true;
    if (n.m === 1 && n.d === 1) return true;
    return false;
  }

  function esReyes(n) {
    if (DEMO) return true;
    return n.m === 1 && (n.d === 5 || n.d === 6);
  }

  function textoFeliz(n) {
    var anio = n.m === 1 ? n.y : n.y + 1;
    return "¡Feliz " + anio + "!";
  }

  /* 1 min encendido, 1 min apagado, alineado al reloj. */
  function rafagaOn(n) {
    return n.min % 2 === 0;
  }

  function estrellaSvg() {
    return (
      '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<polygon fill="#ffe082" stroke="#ffb300" stroke-width="1.5" points="32,2 39,24 62,24 43,38 50,60 32,46 14,60 21,38 2,24 25,24"/>' +
      '<polygon fill="#fff8e1" points="32,12 36,24 48,24 38,32 42,46 32,38 22,46 26,32 16,24 28,24"/>' +
      "</svg>"
    );
  }

  function asegurarCapa() {
    if (capa) return capa;
    capa = document.createElement("div");
    capa.id = "navidad";
    capa.setAttribute("aria-hidden", "true");
    capa.hidden = true;
    document.body.appendChild(capa);
    return capa;
  }

  function colocarEstrella() {
    var star = capa && capa.querySelector(".estrella");
    if (!star) return;
    var ancla = document.getElementById("fecha") || document.querySelector(".clk") || document.querySelector(".top");
    if (!ancla) {
      star.style.top = "10px";
      star.style.left = "12px";
      return;
    }
    var r = ancla.getBoundingClientRect();
    var size = star.offsetWidth || 42;
    var left = Math.min(window.innerWidth - size - 8, Math.max(8, r.right + 6));
    var top = Math.max(10, r.top + (r.height - size) / 2);
    if (window.innerWidth <= 700) {
      left = Math.min(window.innerWidth - size - 56, Math.max(8, r.right + 6));
      top = Math.max(20, r.top + (r.height - size) / 2);
    }
    star.style.left = left + "px";
    star.style.top = top + "px";
  }

  function htmlCopos() {
    var html = '<div class="nieve">';
    var n = window.innerWidth <= 700 ? 8 : 10;
    for (var i = 0; i < n; i++) {
      var cls = i % 3 === 0 ? " g" : i % 3 === 1 ? " s" : "";
      var left = 4 + ((i * 9.7) % 92);
      var dur = 11 + (i % 5) * 1.6;
      var delay = -(i * 1.3);
      html +=
        '<span class="copo' +
        cls +
        '" style="left:' +
        left +
        "%;animation-duration:" +
        dur +
        "s;animation-delay:" +
        delay +
        's">❄</span>';
    }
    return html + "</div>";
  }

  function htmlLuces() {
    var n = window.innerWidth <= 700 ? 14 : 22;
    var html = '<div class="cable"></div><div class="luces">';
    for (var i = 0; i < n; i++) html += '<span class="luz"></span>';
    return html + "</div>";
  }

  function pintar(n, on) {
    asegurarCapa();
    if (!on) {
      detener();
      capa.hidden = true;
      capa.innerHTML = "";
      capa.className = "";
      activo = false;
      return;
    }
    var feliz = esFeliz(n);
    var reyes = esReyes(n);
    capa.hidden = false;
    capa.className = (REDUCIR ? "estatico" : "") + (feliz ? " con-banner" : "");
    var html = htmlLuces() + htmlCopos();
    html += '<div class="estrella">' + estrellaSvg() + "</div>";
    if (feliz) {
      html += '<div class="banner">' + textoFeliz(n) + "</div>";
      if (!REDUCIR) html += '<canvas class="fuegos"></canvas>';
    }
    if (reyes) {
      html += '<div class="reyes"><div class="caravana">🐪 👑 &nbsp; 🐪 👑 &nbsp; 🐪 👑</div></div>';
    }
    capa.innerHTML = html;
    colocarEstrella();
    activo = true;
    if (feliz && !REDUCIR) arrancarFuegos();
    else detenerFuegos();
  }

  function detenerFuegos() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    fuegos = [];
    canvas = null;
    ctx = null;
  }

  function detener() {
    detenerFuegos();
  }

  function arrancarFuegos() {
    detenerFuegos();
    canvas = capa.querySelector("canvas.fuegos");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    ajustarCanvas();
    lanzarRafaga();
    raf = requestAnimationFrame(pasoFuegos);
  }

  function ajustarCanvas() {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function lanzarRafaga() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var cx = w * (0.25 + Math.random() * 0.5);
    var cy = h * (0.12 + Math.random() * 0.18);
    var color = ["#ffd54f", "#ef5350", "#66bb6a", "#42a5f5", "#ff8a65"][(Math.random() * 5) | 0];
    var n = 18;
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n;
      var v = 1.2 + Math.random() * 1.6;
      fuegos.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        vida: 1,
        color: color,
      });
    }
  }

  var ultimoLanzamiento = 0;
  function pasoFuegos(ts) {
    if (!ctx || !canvas || capa.hidden) {
      raf = 0;
      return;
    }
    if (!ultimoLanzamiento) ultimoLanzamiento = ts;
    if (ts - ultimoLanzamiento > 900) {
      lanzarRafaga();
      ultimoLanzamiento = ts;
    }
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = fuegos.length - 1; i >= 0; i--) {
      var p = fuegos[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.02;
      p.vida -= 0.016;
      if (p.vida <= 0) {
        fuegos.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.vida);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(pasoFuegos);
  }

  function aplicar() {
    var n = ahora();
    var on = enTemporada(n) && rafagaOn(n);
    var next = on ? [n.y, n.m, n.d, n.h >= 18 ? 1 : 0, esFeliz(n) ? 1 : 0, esReyes(n) ? 1 : 0, n.min].join("-") : "off";
    if (next !== firma) {
      pintar(n, on);
      firma = next;
    } else if (on) {
      colocarEstrella();
    }
  }

  function programar() {
    aplicar();
    if (cicloTimer) clearInterval(cicloTimer);
    cicloTimer = setInterval(aplicar, 1000);
  }

  function iniciar() {
    asegurarCapa();
    window.addEventListener("resize", function () {
      if (activo) {
        colocarEstrella();
        if (canvas) ajustarCanvas();
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") detenerFuegos();
      else if (activo && capa && capa.querySelector("canvas.fuegos")) arrancarFuegos();
    });
    programar();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();

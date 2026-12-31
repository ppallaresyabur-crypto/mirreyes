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
  var efectoPuesto = "";
  var activo = false;
  var cicloTimer = 0;
  var fadeTimer = 0;
  var FADE_MS = 700;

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

  function efectosDelDia(n) {
    var lista = ["nieve", "luces", "estrella"];
    if (esFeliz(n)) lista.push("feliz");
    if (esReyes(n)) lista.push("reyes");
    return lista;
  }

  function efectoActual(n) {
    var lista = efectosDelDia(n);
    var mins = n.h * 60 + n.min;
    return lista[mins % lista.length];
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
    var size = star.offsetWidth || 72;
    var left = Math.min(window.innerWidth - size - 8, Math.max(8, r.right + 8));
    var top = Math.max(10, r.top + (r.height - size) / 2);
    var reloj = document.getElementById("reloj");
    if (reloj) {
      var rr = reloj.getBoundingClientRect();
      left = Math.min(left, rr.left - size - 8);
      left = Math.max(r.right + 4, left);
      if (left + size > rr.left - 4) left = Math.max(8, rr.left - size - 6);
    }
    if (window.innerWidth <= 700) {
      left = Math.min(window.innerWidth - size - 56, Math.max(8, r.right + 6));
      top = Math.max(18, r.top + (r.height - size) / 2);
    }
    star.style.left = left + "px";
    star.style.top = top + "px";
  }

  function htmlCopos() {
    var html = '<div class="nieve">';
    var n = window.innerWidth <= 700 ? 6 : 8;
    for (var i = 0; i < n; i++) {
      var cls = i % 3 === 0 ? " g" : i % 3 === 1 ? " s" : "";
      var left = 6 + ((i * 11.3) % 88);
      var dur = 12 + (i % 4) * 1.8;
      var delay = -(i * 1.5);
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
    var n = window.innerWidth <= 700 ? 12 : 18;
    var html = '<div class="cable"></div><div class="luces">';
    for (var i = 0; i < n; i++) html += '<span class="luz"></span>';
    return html + "</div>";
  }

  function htmlEfecto(n, efecto) {
    if (efecto === "nieve") return htmlCopos();
    if (efecto === "luces") return htmlLuces();
    if (efecto === "estrella") return '<div class="estrella">' + estrellaSvg() + "</div>";
    if (efecto === "feliz") {
      return (
        '<div class="banner">' +
        textoFeliz(n) +
        "</div>" +
        (REDUCIR ? "" : '<canvas class="fuegos"></canvas>')
      );
    }
    if (efecto === "reyes") {
      return '<div class="reyes"><div class="caravana">🐪 👑 &nbsp; 🐪 👑 &nbsp; 🐪 👑</div></div>';
    }
    return "";
  }

  function pintarAhora(n, efecto) {
    asegurarCapa();
    detenerFuegos();
    if (!efecto) {
      capa.hidden = true;
      capa.innerHTML = "";
      capa.className = "";
      activo = false;
      efectoPuesto = "";
      return;
    }
    capa.hidden = false;
    capa.className = (REDUCIR ? "estatico" : "") + (efecto === "feliz" ? " con-banner" : "");
    capa.innerHTML = htmlEfecto(n, efecto);
    if (efecto === "estrella") colocarEstrella();
    activo = true;
    efectoPuesto = efecto;
    if (efecto === "feliz" && !REDUCIR) arrancarFuegos();
  }

  function transicion(n, efecto) {
    asegurarCapa();
    if (fadeTimer) {
      clearTimeout(fadeTimer);
      fadeTimer = 0;
    }
    if (!efectoPuesto || REDUCIR || !activo) {
      pintarAhora(n, efecto);
      if (capa) capa.classList.remove("cambio");
      return;
    }
    capa.classList.add("cambio");
    fadeTimer = setTimeout(function () {
      fadeTimer = 0;
      pintarAhora(n, efecto);
      void capa.offsetWidth;
      capa.classList.remove("cambio");
    }, FADE_MS);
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
    var dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function lanzarRafaga() {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var cx = w * (0.28 + Math.random() * 0.44);
    var cy = h * (0.1 + Math.random() * 0.16);
    var color = ["#ffd54f", "#ef5350", "#66bb6a", "#42a5f5", "#ff8a65"][(Math.random() * 5) | 0];
    var n = 14;
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n;
      var v = 1.9 + Math.random() * 2.2;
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
    if (ts - ultimoLanzamiento > 1100) {
      lanzarRafaga();
      ultimoLanzamiento = ts;
    }
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = fuegos.length - 1; i >= 0; i--) {
      var p = fuegos[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.02;
      p.vida -= 0.018;
      if (p.vida <= 0) {
        fuegos.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.vida);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(pasoFuegos);
  }

  function aplicar() {
    var n = ahora();
    if (!enTemporada(n)) {
      if (firma !== "off") {
        if (fadeTimer) {
          clearTimeout(fadeTimer);
          fadeTimer = 0;
        }
        pintarAhora(n, "");
        firma = "off";
      }
      return;
    }
    var efecto = efectoActual(n);
    var next = [n.y, n.m, n.d, efecto, n.min].join("-");
    if (next !== firma) {
      transicion(n, efecto);
      firma = next;
    } else if (efecto === "estrella") {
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
        if (efectoPuesto === "estrella") colocarEstrella();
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

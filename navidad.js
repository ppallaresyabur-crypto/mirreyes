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
    var lista = ["nieve", "luces", "estrella", "santa", "belen"];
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

  function santaSvg() {
    return (
      '<svg viewBox="0 0 900 240" aria-hidden="true">' +
      '<g fill="none" stroke="#f6d98a" stroke-width="4" stroke-linecap="round">' +
      '<path d="M168 132 C230 118 290 122 348 136"/>' +
      '<path d="M168 146 C236 138 296 142 352 152"/>' +
      "</g>" +
      '<g transform="translate(8 62)">' +
      '<path d="M18 118 H150" stroke="#5d4037" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M28 118 Q22 132 40 132 H138 Q154 132 148 118" fill="none" stroke="#6d4c41" stroke-width="5"/>' +
      '<path d="M22 78 Q28 46 78 42 H132 Q156 48 150 86 L142 112 H30 Z" fill="#c62828"/>' +
      '<path d="M30 86 H142" stroke="#ffd54f" stroke-width="4"/>' +
      '<circle cx="96" cy="58" r="20" fill="#f6d2b0"/>' +
      '<path d="M74 54 Q78 28 104 30 Q124 34 118 56" fill="#c62828"/>' +
      '<rect x="74" y="50" width="46" height="8" rx="3" fill="#fff"/>' +
      '<circle cx="76" cy="36" r="7" fill="#fff"/>' +
      '<path d="M80 64 Q96 86 114 64 Q108 78 96 80 Q84 78 80 64" fill="#fff"/>' +
      '<circle cx="104" cy="56" r="2.2" fill="#3e2723"/>' +
      '<path d="M78 78 Q96 70 118 80 L122 104 H74 Z" fill="#b71c1c"/>' +
      "</g>" +
      reno(250, 78, false) +
      reno(430, 70, false) +
      reno(610, 78, true) +
      "</svg>"
    );
  }

  function reno(x, y, guia) {
    return (
      '<g transform="translate(' +
      x +
      " " +
      y +
      ')">' +
      '<ellipse cx="52" cy="62" rx="42" ry="24" fill="#8d6e63"/>' +
      '<path d="M78 52 Q96 36 108 48" fill="#a1887f"/>' +
      '<circle cx="112" cy="46" r="16" fill="#a1887f"/>' +
      '<ellipse cx="126" cy="50" rx="8" ry="6" fill="#bcaaa4"/>' +
      (guia ? '<circle cx="132" cy="50" r="4" fill="#e53935"/>' : "") +
      '<path d="M104 32 L96 8 M112 30 L118 6 M122 34 L138 16" stroke="#5d4037" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
      '<circle cx="118" cy="44" r="2.4" fill="#3e2723"/>' +
      '<rect x="28" y="80" width="8" height="28" rx="3" fill="#6d4c41"/>' +
      '<rect x="48" y="82" width="8" height="26" rx="3" fill="#6d4c41"/>' +
      '<rect x="66" y="80" width="8" height="28" rx="3" fill="#6d4c41"/>' +
      "</g>"
    );
  }

  function belenSvg() {
    return (
      '<svg viewBox="0 0 420 340" aria-hidden="true">' +
      '<polygon fill="#ffe082" points="210,8 222,40 256,40 228,60 238,92 210,72 182,92 192,60 164,40 198,40"/>' +
      '<path d="M40 168 L210 48 L380 168 Z" fill="#6d4c41"/>' +
      '<path d="M62 168 L210 68 L358 168 Z" fill="#8d6e63"/>' +
      '<rect x="78" y="168" width="264" height="132" fill="#d7ccc8"/>' +
      '<rect x="78" y="168" width="18" height="132" fill="#5d4037"/>' +
      '<rect x="324" y="168" width="18" height="132" fill="#5d4037"/>' +
      '<ellipse cx="210" cy="292" rx="150" ry="16" fill="#0002"/>' +
      '<g transform="translate(118 176)">' +
      '<circle cx="36" cy="28" r="18" fill="#f3c7a6"/>' +
      '<path d="M16 28 Q36 4 56 28" fill="#5d4037"/>' +
      '<path d="M14 50 Q36 42 58 50 L64 112 L8 112 Z" fill="#1565c0"/>' +
      "</g>" +
      '<g transform="translate(250 176)">' +
      '<circle cx="36" cy="28" r="18" fill="#f3c7a6"/>' +
      '<path d="M14 30 Q36 2 58 30 L62 52 L10 52 Z" fill="#6a1b9a"/>' +
      '<path d="M12 54 Q36 46 60 54 L66 112 L6 112 Z" fill="#7b1fa2"/>' +
      "</g>" +
      '<g transform="translate(168 248)">' +
      '<rect x="8" y="18" width="68" height="28" rx="6" fill="#efebe9" stroke="#8d6e63"/>' +
      '<circle cx="42" cy="16" r="12" fill="#f3c7a6"/>' +
      '<path d="M28 16 Q42 4 56 16" fill="#fff8e1"/>' +
      "</g>" +
      "</svg>"
    );
  }

  function magosSvg() {
    return (
      '<svg viewBox="0 0 560 180" aria-hidden="true">' +
      mago(20, "#c62828", "#ffd54f") +
      mago(200, "#1565c0", "#ffe082") +
      mago(380, "#2e7d32", "#fff8e1") +
      "</svg>"
    );
  }

  function mago(x, manto, corona) {
    return (
      '<g transform="translate(' +
      x +
      ' 8)">' +
      '<ellipse cx="78" cy="128" rx="62" ry="28" fill="#8d6e63"/>' +
      '<circle cx="128" cy="108" r="16" fill="#a1887f"/>' +
      '<path d="M118 96 L112 78 M130 94 L138 76" stroke="#5d4037" stroke-width="3" fill="none"/>' +
      '<rect x="48" y="136" width="10" height="28" rx="3" fill="#6d4c41"/>' +
      '<rect x="92" y="136" width="10" height="28" rx="3" fill="#6d4c41"/>' +
      '<circle cx="70" cy="58" r="18" fill="#f3c7a6"/>' +
      '<path d="M50 52 L58 28 L70 46 L82 28 L90 52 Z" fill="' +
      corona +
      '"/>' +
      '<path d="M46 78 Q70 68 94 78 L102 128 L38 128 Z" fill="' +
      manto +
      '"/>' +
      '<rect x="96" y="86" width="16" height="12" rx="2" fill="#ffd54f"/>' +
      "</g>"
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

  function htmlCopos() {
    var html = '<div class="nieve">';
    var n = window.innerWidth <= 700 ? 5 : 6;
    for (var i = 0; i < n; i++) {
      var cls = i % 3 === 0 ? " g" : i % 3 === 1 ? " s" : "";
      var left = 4 + ((i * 15.7) % 86);
      var dur = 13 + (i % 4) * 1.8;
      var delay = -(i * 1.7);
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
    var n = window.innerWidth <= 700 ? 10 : 14;
    var html = '<div class="cable"></div><div class="luces">';
    for (var i = 0; i < n; i++) html += '<span class="luz"></span>';
    return html + "</div>";
  }

  function htmlSanta() {
    return (
      '<div class="santa"><div class="santa-rumbo">' +
      santaSvg() +
      '<span class="destello"></span><span class="destello"></span><span class="destello"></span><span class="destello"></span><span class="destello"></span>' +
      "</div></div>"
    );
  }

  function htmlBelen() {
    return (
      '<div class="belen">' +
      '<div class="portal">' +
      belenSvg() +
      "</div>" +
      '<div class="magos">' +
      magosSvg() +
      "</div>" +
      "</div>"
    );
  }

  function htmlEfecto(n, efecto) {
    if (efecto === "nieve") return htmlCopos();
    if (efecto === "luces") return htmlLuces();
    if (efecto === "estrella") return '<div class="estrella">' + estrellaSvg() + "</div>";
    if (efecto === "santa") return htmlSanta();
    if (efecto === "belen") return htmlBelen();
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
    var cy = h * (0.12 + Math.random() * 0.18);
    var color = ["#ffd54f", "#ef5350", "#66bb6a", "#42a5f5", "#ff8a65"][(Math.random() * 5) | 0];
    var n = 16;
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n;
      var v = 3.2 + Math.random() * 3.4;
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
    if (ts - ultimoLanzamiento > 1000) {
      lanzarRafaga();
      ultimoLanzamiento = ts;
    }
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = fuegos.length - 1; i >= 0; i--) {
      var p = fuegos[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.03;
      p.vida -= 0.014;
      if (p.vida <= 0) {
        fuegos.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.vida);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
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
      if (canvas) ajustarCanvas();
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

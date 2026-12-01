/**
 * iphone.html must read Misa, Turnos, Avisos, Visitantes and Cumpleaños live
 * from the Pantalla Naciones Unidas sheet, and keep the embedded snapshot if
 * the network fails. Run: node test/iphone-vivo.mjs
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".webmanifest": "application/manifest+json" };

function serve(root) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      const rel = decodeURIComponent(url.pathname);
      const file = join(root, rel === "/" ? "iphone.html" : rel.replace(/^\/+/, ""));
      if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
      try {
        const body = readFileSync(file);
        res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
        res.end(body);
      } catch {
        res.writeHead(404); res.end("missing");
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function chrome(userDir) {
  return spawn("google-chrome", [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--remote-debugging-port=0", `--user-data-dir=${userDir}`,
    "--no-first-run", "--disable-extensions", "--hide-scrollbars",
    "about:blank",
  ], { env: { ...process.env, TZ: "America/Mexico_City" }, stdio: "ignore" });
}

async function waitPort(userDir) {
  const file = join(userDir, "DevToolsActivePort");
  for (let i = 0; i < 50; i++) {
    try { return readFileSync(file, "utf8").split("\n")[0]; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error("Chrome no abrió el puerto de depuración");
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
    const cdp = new Cdp(ws);
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && cdp.pending.has(msg.id)) {
        const { res, rej } = cdp.pending.get(msg.id);
        cdp.pending.delete(msg.id);
        msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
      } else if (msg.method) cdp.events.push(msg);
    });
    return cdp;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

async function openPage(browser, url) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const list = await (await fetch(`http://127.0.0.1:${browser.port}/json/list`)).json();
  const t = list.find((x) => x.id === targetId);
  const page = await Cdp.connect(t.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Log.enable");
  await page.send("Network.enable");
  await page.send("Emulation.setTimezoneOverride", { timezoneId: "America/Mexico_City" });
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  page.events.length = 0;
  await page.send("Page.navigate", { url });
  await page.send("Page.loadEventFired").catch(() => {});
  return page;
}

async function pollText(page, pred, ms = 12000) {
  const t0 = Date.now();
  let last = "";
  while (Date.now() - t0 < ms) {
    const r = await page.send("Runtime.evaluate", { expression: "document.body.innerText", returnByValue: true });
    last = r.result.value || "";
    if (pred(last)) return last;
    await new Promise((res) => setTimeout(res, 250));
  }
  return last;
}

function problems(page) {
  const consoleErrors = page.events.filter((e) => e.method === "Runtime.consoleAPICalled" && e.params.type === "error")
    .map((e) => e.params.args.map((a) => a.value || a.description || "").join(" "));
  const exceptions = page.events.filter((e) => e.method === "Runtime.exceptionThrown")
    .map((e) => e.params.exceptionDetails.exception?.description || e.params.exceptionDetails.text);
  const failed = page.events.filter((e) => e.method === "Network.loadingFailed")
    .map((e) => `${e.params.type} ${e.params.errorText}`);
  const http = page.events.filter((e) => e.method === "Network.responseReceived" && e.params.response.status >= 400)
    .map((e) => `${e.params.response.status} ${e.params.response.url}`);
  return { consoleErrors, exceptions, failed, http };
}

async function metrics(page) {
  const r = await page.send("Runtime.evaluate", {
    expression: `(() => {
      const box = (id) => { const el = document.getElementById(id); if (!el) return null; const s = getComputedStyle(el); const r = el.getBoundingClientRect();
        return { text: el.innerText, display: s.display, top: r.top, bottom: r.bottom, left: r.left, right: r.right, sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }; };
      return {
        doc: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight },
        body: { sw: document.body.scrollWidth, cw: document.body.clientWidth },
        fecha: box("fecha"), misa: box("mHay"), ep: box("mEp"), turno: box("tHoy"), man: box("tMan"), des: box("cD"), avisos: box("listaAvisos"),
        btn: document.querySelector('a[href*="forms"]')?.innerText || "",
        cuentas: document.getElementById("btnCta")?.innerText || "",
      };
    })()`,
    returnByValue: true,
  });
  return r.result.value;
}

async function shot(page, file) {
  const { data } = await page.send("Page.captureScreenshot", { format: "png" });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(data, "base64"));
}

const server = await serve(ROOT);
const port = server.address().port;
const userDir = mkdtempSync(join(tmpdir(), "iphone-chrome-"));
const proc = chrome(userDir);
const debugPort = await waitPort(userDir);
const version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json();
const browser = await Cdp.connect(version.webSocketDebuggerUrl);
browser.port = debugPort;

const failures = [];
function check(name, fn) { return fn().then(() => console.log("ok", name), (e) => { console.error("FAIL", name, e.message); failures.push(name + ": " + e.message); }); }

try {
  await check("hoy 30 nov / mañana 1 dic en vivo", async () => {
    const page = await openPage(browser, `http://127.0.0.1:${port}/iphone.html`);
    const text = await pollText(page, (t) => /7:45/.test(t) && /P\.\s*Bernardo/.test(t) && /Tito/.test(t));
    const m = await metrics(page);
    await shot(page, "/tmp/iphone-vivo-30nov.png");
    console.log("--- texto ---\n" + text);
    console.log("--- metricas ---", JSON.stringify(m));
    const p = problems(page);
    console.log("--- problemas ---", JSON.stringify(p));
    assert(/1 dic/.test(m.fecha.text), "la fecha debe ser mañana 1 dic, fue: " + m.fecha.text);
    assert(/7:45/.test(m.misa.text), "la misa del 1 dic debe decir 7:45, fue: " + m.misa.text);
    assert(!/por confirmar/.test(m.misa.text), "la misa no debe quedarse en por confirmar");
    assert(m.turno.text.trim() === "P. Bernardo", "turno de hoy debe ser P. Bernardo, fue: " + m.turno.text);
    assert(/Mañana:\s*Tito/.test(m.man.text), "mañana debe ser Tito, fue: " + m.man.text);
    assert(!/\bJHV\b/.test(text), "no deben verse las iniciales JHV");
    assert(m.doc.sw <= m.doc.cw + 1, `desborde horizontal ${m.doc.sw} > ${m.doc.cw}`);
    assert(m.body.sw <= m.body.cw + 1, `desborde del body ${m.body.sw} > ${m.body.cw}`);
    assert(m.misa.sw <= m.misa.cw + 1, `la línea de misa se corta ${m.misa.sw} > ${m.misa.cw}`);
    assert(m.btn.includes("incidencia"), "falta el botón de incidencias");
    assert(m.cuentas.includes("Cuentas"), "falta el botón de Cuentas");
    assert(m.btn && m.fecha.bottom > 0 && m.cuentas, "faltan bloques");
    const sheetFails = [...p.failed, ...p.http, ...p.consoleErrors, ...p.exceptions].filter((s) => /spreadsheets|gviz|Misa|Turnos|Comidas|Visitantes|Avisos|Cumplea|no CSV|Error/i.test(s));
    assert(sheetFails.length === 0, "errores de consola o red: " + sheetFails.join(" | "));
  });

  await check("JHV se muestra como P. Josefo", async () => {
    const page = await openPage(browser, `http://127.0.0.1:${port}/iphone.html?fecha=2026-12-04&hora=21:00`);
    const text = await pollText(page, (t) => /Josefo/.test(t) && /8:00/.test(t));
    const m = await metrics(page);
    console.log("--- 5 dic ---\n" + text);
    assert(/8:00/.test(m.misa.text), "la misa del 5 dic debe decir 8:00, fue: " + m.misa.text);
    assert(/P\.\s*Josefo/.test(m.misa.text), "JHV debe mostrarse como P. Josefo, fue: " + m.misa.text);
    assert(!/\bJHV\b/.test(text), "no deben quedar las iniciales JHV en pantalla");
    assert(m.misa.sw <= m.misa.cw + 1, `la línea de misa se corta ${m.misa.sw} > ${m.misa.cw}`);
  });

  await check("cumpleaños sin año ni edad", async () => {
    const page = await openPage(browser, `http://127.0.0.1:${port}/iphone.html?fecha=2026-12-23&hora=12:00`);
    const text = await pollText(page, (t) => /Pedro/.test(t) && /24 dic/.test(t));
    console.log("--- cumple Pedro ---\n" + text);
    assert(/Pedro · 24 dic/.test(text), "el cumpleaños debe ser nombre y día, fue: " + text);
    assert(!/Pedro[^\n]*\b(?:19|20)\d{2}\b/.test(text), "el cumpleaños no debe llevar año");
    assert(!/años/.test(text), "el cumpleaños no debe llevar edad");
    assert(!/confiden/i.test(text), "no deben verse confidencias");
  });

  await check("sufragios del día", async () => {
    const page = await openPage(browser, `http://127.0.0.1:${port}/iphone.html?fecha=2026-11-02&hora=12:00`);
    const text = await pollText(page, (t) => /Sufragios de hoy/.test(t) && /7:45/.test(t));
    console.log("--- sufragio 2 nov ---\n" + text);
    assert(/Sufragios de hoy: Todos los difuntos/.test(text), "el 2 nov debe mostrar el sufragio del día, fue: " + text);
  });

  await check("sin red se queda el respaldo embebido", async () => {
    const page = await openPage(browser, "about:blank");
    await page.send("Network.setBlockedURLs", { urls: ["*docs.google.com/*", "*open-meteo.com/*"] });
    await page.send("Page.navigate", { url: `http://127.0.0.1:${port}/iphone.html?fecha=2026-11-30&hora=21:00` });
    const text = await pollText(page, (t) => /Misa/.test(t), 4000);
    const m = await metrics(page);
    const ex = problems(page).exceptions;
    console.log("--- respaldo ---\n" + text);
    assert(/por confirmar/.test(m.misa.text), "sin red, la misa del 1 dic sigue en el respaldo: " + m.misa.text);
    assert(m.turno.text.trim() === "—", "sin red, el turno de hoy no está en el respaldo y debe ser —, fue: " + m.turno.text);
    assert(ex.length === 0, "excepciones con la red bloqueada: " + ex.join(" | "));
  });
} finally {
  proc.kill("SIGKILL");
  server.close();
}

if (failures.length) {
  console.error("\n" + failures.length + " pruebas fallaron");
  process.exit(1);
}
console.log("\ntodas las pruebas pasaron");

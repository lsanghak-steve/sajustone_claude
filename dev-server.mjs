/**
 * dev-server.mjs
 * 로컬 개발 서버
 *
 * 라우트:
 *   GET  /            → saju-five-elements/index.html
 *   GET  /api/saju    → saju-engine 계산 결과 JSON
 *   GET  /api/lunar   → 한국천문연구원 음양력 API 프록시
 *   GET  *            → saju-five-elements/ 정적 파일
 */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, normalize } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root    = normalize(dirname(fileURLToPath(import.meta.url)));
const appDir  = root; // 정적 파일을 루트에서 서빙
const port    = 8000;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".js":   "text/javascript; charset=utf-8",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg":  "image/svg+xml",
};

const env = await loadEnv(join(root, ".env"));
const engine = require("./saju-engine/index.js");

const LUNAR_FIELDS = [
  "lunYear","lunMonth","lunDay","lunLeapmonth","lunNday",
  "solYear","solMonth","solDay","solLeapyear","solWeek",
  "lunSecha","lunWolgeon","lunIljin","solJd",
];

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);

  if (url.pathname === "/api/saju") {
    await handleSajuApi(url, res);
    return;
  }

  if (url.pathname === "/api/lunar") {
    await handleLunarApi(url, res);
    return;
  }

  // 정적 파일 — 허용된 확장자만 서빙
  const ALLOWED_EXTS = new Set([".html",".css",".js",".png",".jpg",".jpeg",".webp",".svg"]);
  const relPath = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  const target  = normalize(join(appDir, relPath));
  const ext     = extname(target);

  if (!target.startsWith(appDir + (process.platform === "win32" ? "\\" : "/"))
      && target !== appDir) {
    res.writeHead(403); res.end("Forbidden"); return;
  }
  if (!ALLOWED_EXTS.has(ext)) {
    res.writeHead(403); res.end("Forbidden"); return;
  }

  try {
    const file = await readFile(target);
    res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream" });
    res.end(file);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Saju app  →  http://127.0.0.1:${port}/`);
});

// ── /api/saju ──────────────────────────────────────────────────────────────
async function handleSajuApi(url, res) {
  const birthISO   = url.searchParams.get("birthISO");
  const gender     = url.searchParams.get("gender");        // "남" | "여"
  const unknownTime = url.searchParams.get("unknownTime") === "true";

  if (!birthISO || !gender) {
    sendJson(res, 400, { ok: false, message: "birthISO, gender 파라미터가 필요합니다." });
    return;
  }

  try {
    const result = engine.calculate({ birthISO, gender, unknownTime });
    sendJson(res, 200, { ok: true, result });
  } catch (err) {
    sendJson(res, 500, { ok: false, message: err.message });
  }
}

// ── /api/lunar ─────────────────────────────────────────────────────────────
async function handleLunarApi(url, res) {
  const calendarType = url.searchParams.get("calendar") === "lunar" ? "lunar" : "solar";
  const leap = url.searchParams.get("leap") === "true";
  const date = url.searchParams.get("date") || "";
  const parts = date.split("-").map(Number);
  const requestDate = buildRequestDate(url, parts, calendarType);

  if (!requestDate) {
    sendJson(res, 400, { ok: false, message: "날짜 형식이 올바르지 않습니다." });
    return;
  }

  const rawKey = process.env.KASI_SERVICE_KEY || env.KASI_SERVICE_KEY;
  const serviceKey = normalizeKey(rawKey);
  if (!serviceKey) {
    sendJson(res, 500, { ok: false, message: "KASI_SERVICE_KEY 환경변수가 설정되지 않았습니다." });
    return;
  }

  try {
    const endpoint  = process.env.KASI_LUNAR_API_ENDPOINT || env.KASI_LUNAR_API_ENDPOINT
      || "https://apis.data.go.kr/B090041/openapi/service/LrsrCldInfoService";
    const operation = calendarType === "lunar" ? "getSolCalInfo" : "getLunCalInfo";
    const params    = new URLSearchParams(requestDate);
    const apiUrl    = `${endpoint}/${operation}?${params}&ServiceKey=${serviceKey}`;

    const apiRes = await fetch(apiUrl);
    const xml    = await apiRes.text();
    const code   = pickXml(xml, "resultCode");
    const msg    = pickXml(xml, "resultMsg") || pickXml(xml, "resultMag");

    if (!apiRes.ok || code !== "00") {
      sendJson(res, 502, { ok: false, resultCode: code, resultMsg: msg, message: "음양력 API 호출 실패" });
      return;
    }

    const items = parseItems(xml);
    const item  = selectItem(items, calendarType, leap);
    if (!item) {
      sendJson(res, 404, { ok: false, message: "변환 가능한 음양력 정보를 찾지 못했습니다." });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      source: `KASI_LrsrCldInfoService.${operation}`,
      calendar: calendarType,
      requestedLeap: calendarType === "lunar" ? (leap ? "윤" : "평") : "",
      item,
    });
  } catch {
    sendJson(res, 500, { ok: false, message: "음양력 API 처리 중 오류 발생" });
  }
}

// ── 유틸 ───────────────────────────────────────────────────────────────────
function buildRequestDate(url, parts, type) {
  if (type === "lunar") {
    const y = url.searchParams.get("lunYear")  || String(parts[0] || "");
    const m = url.searchParams.get("lunMonth") || pad2(parts[1]);
    const d = url.searchParams.get("lunDay")   || pad2(parts[2]);
    return validParts(y, m, d) ? { lunYear: y, lunMonth: m, lunDay: d } : null;
  }
  const y = url.searchParams.get("solYear")  || String(parts[0] || "");
  const m = url.searchParams.get("solMonth") || pad2(parts[1]);
  const d = url.searchParams.get("solDay")   || pad2(parts[2]);
  return validParts(y, m, d) ? { solYear: y, solMonth: m, solDay: d } : null;
}

function validParts(y, m, d) {
  return /^\d{4}$/.test(y) && /^\d{2}$/.test(m) && /^\d{2}$/.test(d);
}

function parseItems(xml) {
  const blocks = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  const targets = blocks.length ? blocks : [xml];
  return targets.map((block) =>
    LUNAR_FIELDS.reduce((acc, f) => { acc[f] = pickXml(block, f); return acc; }, {})
  );
}

function selectItem(items, type, leap) {
  if (!items.length) return null;
  if (type !== "lunar") return items[0];
  return items.find((i) => i.lunLeapmonth === (leap ? "윤" : "평")) || items[0];
}

function pickXml(xml, tag) {
  const m = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return m ? m[1].replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&") : "";
}

function normalizeKey(v) {
  if (!v) return "";
  return v.includes("%") ? v : encodeURIComponent(v);
}

function pad2(v) {
  return Number.isFinite(v) ? String(v).padStart(2, "0") : "";
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify(data));
}

async function loadEnv(path) {
  if (!existsSync(path)) return {};
  const text = await readFile(path, "utf8");
  return text.split(/\r?\n/).reduce((acc, line) => {
    const t = line.trim();
    if (!t || t.startsWith("#")) return acc;
    const i = t.indexOf("=");
    if (i === -1) return acc;
    acc[t.slice(0, i)] = t.slice(i + 1);
    return acc;
  }, {});
}

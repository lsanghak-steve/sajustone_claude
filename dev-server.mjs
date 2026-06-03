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
import { readFile, writeFile } from "node:fs/promises";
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

const env    = await loadEnv(join(root, ".env"));
const engine = require("./saju-engine/index.js");

// PlayMCP 토큰 저장소
const TOKEN_FILE = join(root, ".fortune-tokens.json");
let fortuneTokens = await loadFortuneTokens();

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

  if (url.pathname === "/api/fortune") {
    await handleFortuneApi(url, res);
    return;
  }

  if (url.pathname === "/api/fortune/setup") {
    await handleFortuneSetup(url, res);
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

// ── /api/fortune ───────────────────────────────────────────────────────────
async function handleFortuneApi(url, res) {
  const birth_date = url.searchParams.get("birth_date");
  const gender_raw = url.searchParams.get("gender");   // "남" | "여"
  const birth_time = url.searchParams.get("birth_time") || null;
  const calendar   = url.searchParams.get("calendar") || "solar";
  const type       = url.searchParams.get("type") || "analyze";

  if (!birth_date || !gender_raw) {
    sendJson(res, 400, { ok: false, message: "birth_date, gender 파라미터가 필요합니다." });
    return;
  }

  const gender = gender_raw === "남" ? "male" : "female";
  const toolMap = {
    analyze: "1fate-analyze_saju",
    daily:   "1fate-get_daily_fortune",
    year:    "1fate-get_year_fortune",
  };
  const toolName = toolMap[type] || toolMap.analyze;
  const args = { birth_date, gender, calendar };
  if (birth_time) args.birth_time = birth_time;

  try {
    let text;
    try {
      text = await callPlayMcp(toolName, args);
    } catch (e) {
      if (e.message.startsWith("1fate 서버 오류")) {
        // 생시 제외 후 재시도
        if (args.birth_time) delete args.birth_time;
        try {
          text = await callPlayMcp(toolName, args);
        } catch {
          sendJson(res, 200, {
            ok: false,
            userError: true,
            message: "입력하신 생년월일로 AI 해설을 불러오지 못했습니다. 날짜나 성별을 확인하거나 다른 날짜로 시도해 주세요.",
          });
          return;
        }
      } else {
        throw e;
      }
    }
    sendJson(res, 200, { ok: true, text });
  } catch (err) {
    if (err.needSetup) {
      sendJson(res, 200, { ok: false, needSetup: true, message: err.message });
    } else {
      sendJson(res, 500, { ok: false, message: err.message });
    }
  }
}

// ── /api/fortune/setup (OTT 교환) ─────────────────────────────────────────
async function handleFortuneSetup(url, res) {
  const ott = url.searchParams.get("ott");
  if (!ott) {
    sendJson(res, 400, { ok: false, message: "ott 파라미터가 필요합니다." });
    return;
  }

  try {
    const r = await fetch("https://playmcp.kakao.com/api/v1/auths/otts:exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tokenValue: ott }),
    });

    if (!r.ok) {
      const body = await r.text().catch(() => "");
      sendJson(res, 400, { ok: false, message: `OTT 교환 실패 (${r.status}). 새 OTT를 발급받아 주세요.` });
      return;
    }

    const data = await r.json();
    await saveFortuneTokens({
      access_token:      data.accessToken.tokenValue,
      access_expires_at: data.accessToken.expiresAt,
      refresh_token:     data.refreshToken.tokenValue,
      refresh_expires_at: data.refreshToken.expiresAt,
    });

    sendJson(res, 200, { ok: true, message: "인증 완료! AI 해설을 사용할 수 있습니다." });
  } catch (err) {
    sendJson(res, 500, { ok: false, message: err.message });
  }
}

// ── PlayMCP 토큰 관리 ──────────────────────────────────────────────────────
const PLAYMCP_URL   = "https://playmcp.kakao.com/mcp";
const PLAYMCP_CLIENT_ID = "HElMUWdVoroTsrXxezeTSemg8gXzzCKWARb5MJux8gY";

async function loadFortuneTokens() {
  try {
    if (existsSync(TOKEN_FILE)) return JSON.parse(await readFile(TOKEN_FILE, "utf8"));
  } catch {}
  return {};
}

async function saveFortuneTokens(tokens) {
  await writeFile(TOKEN_FILE, JSON.stringify(tokens, null, 2));
  fortuneTokens = tokens;
}

async function getAccessToken() {
  if (!fortuneTokens.access_token) return null;
  const expiresAt = fortuneTokens.access_expires_at;
  if (expiresAt && new Date(expiresAt) <= new Date(Date.now() + 60_000)) {
    return refreshAccessToken();
  }
  return fortuneTokens.access_token;
}

async function refreshAccessToken() {
  if (!fortuneTokens.refresh_token) return null;
  try {
    const r = await fetch("https://playauth.kakao.com/playmcp/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type:    "refresh_token",
        refresh_token: fortuneTokens.refresh_token,
        client_id:     PLAYMCP_CLIENT_ID,
      }),
    });
    if (!r.ok) { await saveFortuneTokens({}); return null; }
    const data = await r.json();
    await saveFortuneTokens({
      ...fortuneTokens,
      access_token:      data.access_token,
      access_expires_at: new Date(Date.now() + data.expires_in * 1000).toISOString(),
    });
    return data.access_token;
  } catch { return null; }
}

// ── PlayMCP MCP 호출 ───────────────────────────────────────────────────────
async function callPlayMcp(toolName, args) {
  const token = await getAccessToken();
  if (!token) {
    throw Object.assign(
      new Error("PlayMCP 인증이 필요합니다. 아래에서 OTT를 입력해 주세요."),
      { needSetup: true }
    );
  }

  const authHeaders = {
    "Content-Type": "application/json",
    "Accept": "application/json, text/event-stream",
    "Authorization": `Bearer ${token}`,
  };

  // Step 1: initialize
  const initRes = await fetch(PLAYMCP_URL, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "init",
      method: "initialize",
      params: {
        protocolVersion: "2024-11-05",
        capabilities: {},
        clientInfo: { name: "sajustone", version: "1.1.0" },
      },
    }),
  });

  if (initRes.status === 401) {
    // 강제 갱신 후 재시도
    fortuneTokens.access_expires_at = new Date(0).toISOString();
    const newToken = await refreshAccessToken();
    if (!newToken) {
      throw Object.assign(
        new Error("PlayMCP 인증이 만료되었습니다. 새 OTT를 입력해 주세요."),
        { needSetup: true }
      );
    }
    authHeaders["Authorization"] = `Bearer ${newToken}`;
    // initRes는 재사용 불가하므로 새로 요청하지 않고 바로 tools/call 진행
  }

  const sessionId = initRes.headers.get("mcp-session-id");
  await parseMcpResponse(initRes);

  const sessionHeaders = {
    ...authHeaders,
    ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
  };

  // Step 2: initialized 알림
  await fetch(PLAYMCP_URL, {
    method: "POST",
    headers: sessionHeaders,
    body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
  }).catch(() => {});

  // Step 3: tools/call
  const toolRes = await fetch(PLAYMCP_URL, {
    method: "POST",
    headers: sessionHeaders,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "tool",
      method: "tools/call",
      params: { name: toolName, arguments: args },
    }),
  });

  const data = await parseMcpResponse(toolRes);
  if (data?.error) throw new Error(data.error.message || "MCP 오류");

  const content = data?.result?.content;
  if (!Array.isArray(content)) throw new Error("MCP 응답 형식 오류");

  const rawText = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");

  // MCP 결과가 JSON이면 한국어 narrative 추출 또는 에러 처리
  try {
    const parsed = JSON.parse(rawText);
    if (parsed?.error) throw new Error(`1fate 서버 오류: ${parsed.error}`);
    const narrative = parsed?.result?.suggested_narrative_ko
      || parsed?.suggested_narrative_ko
      || parsed?.result?.narrative_ko;
    if (narrative) return narrative;
  } catch (e) {
    if (e.message.startsWith("1fate 서버 오류")) throw e;
  }

  return rawText;
}

async function parseMcpResponse(res) {
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("text/event-stream")) {
    const text = await res.text();
    const matches = [...text.matchAll(/^data:\s*(.+)$/gm)];
    for (let i = matches.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(matches[i][1]);
        if (parsed.result !== undefined || parsed.error !== undefined) return parsed;
      } catch {}
    }
    return null;
  }
  return res.json().catch(() => null);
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

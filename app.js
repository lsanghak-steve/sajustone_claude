"use strict";

/* stones-data.js 는 같은 페이지에서 <script> 로 먼저 로드됩니다.
   STONE_CATALOG, CATALOG_BY_ELEMENT, DEFAULT_STORE_URL 변수를 전역으로 사용합니다. */

/* ── DOM refs ─────────────────────────────────────────── */
const form            = document.querySelector("#saju-form");
const birthDateInput  = document.querySelector("#birth-date");
const birthTimeInput  = document.querySelector("#birth-time");
const unknownTimeChk  = document.querySelector("#unknown-time");
const calendarInputs  = Array.from(document.querySelectorAll("input[name=calendar-type]"));
const lunarLeapRow    = document.querySelector("#lunar-leap-row");
const lunarLeapChk    = document.querySelector("#lunar-leap");
const submitBtn       = document.querySelector("#submit-btn");
const sampleBtn       = document.querySelector("#sample-btn");
const resultTitle     = document.querySelector("#result-title");
const emptyState      = document.querySelector("#empty-state");
const resultContent   = document.querySelector("#result-content");
const pillarsEl       = document.querySelector("#pillars");
const barsEl          = document.querySelector("#element-bars");
const deficientTitle  = document.querySelector("#deficient-title");
const deficientCopy   = document.querySelector("#deficient-copy");
const yearLuckTitle   = document.querySelector("#year-luck-title");
const yearLuckCards   = document.querySelector("#year-luck-cards");
const advancedReport  = document.querySelector("#advanced-report");
const detailedReading = document.querySelector("#detailed-reading");
const stoneCards      = document.querySelector("#stone-cards");
const calendarGrid    = document.querySelector("#calendar-grid");
const calendarNote    = document.querySelector("#calendar-note");
const aiLoading       = document.querySelector("#ai-loading");
const aiContent       = document.querySelector("#ai-content");
const aiTabs          = document.querySelector("#ai-tabs");

/* ── AI Fortune state ─────────────────────────────────── */
let currentBirthData = null;

/* ── Static data ──────────────────────────────────────── */
const ELEMENT_KO = { wood:"목(木)", fire:"화(火)", earth:"토(土)", metal:"금(金)", water:"수(水)" };
const ELEMENT_ORDER = ["wood","fire","earth","metal","water"];
const ELEMENT_MSG = {
  wood:  "성장, 기획, 시작의 에너지를 보완하는 방향이 어울립니다.",
  fire:  "표현력, 활력, 확산의 에너지를 보완하는 방향이 어울립니다.",
  earth: "안정감, 균형, 신뢰의 에너지를 보완하는 방향이 어울립니다.",
  metal: "결단력, 정리, 집중의 에너지를 보완하는 방향이 어울립니다.",
  water: "지혜, 유연함, 회복의 에너지를 보완하는 방향이 어울립니다.",
};

const STEM_ELEMENT = ["wood","wood","fire","fire","earth","earth","metal","metal","water","water"];
const BRANCH_ELEMENT = ["water","earth","wood","wood","earth","fire","fire","earth","metal","metal","earth","water"];

/* STONES 데이터는 stones-data.js 의 STONE_CATALOG / CATALOG_BY_ELEMENT 로 대체됩니다. */

/* ── Init ─────────────────────────────────────────────── */
const versionEl = document.querySelector("#app-version");
if (versionEl && typeof APP_VERSION !== "undefined") {
  versionEl.textContent = `v${APP_VERSION}`;
}

unknownTimeChk.addEventListener("change", () => {
  birthTimeInput.disabled = unknownTimeChk.checked;
});
calendarInputs.forEach((el) => el.addEventListener("change", toggleLeapField));
toggleLeapField();

sampleBtn.addEventListener("click", () => {
  document.querySelector("#name").value = "샘플";
  document.querySelector("input[name=gender][value=여]").checked = true;
  document.querySelector("input[name=calendar-type][value=solar]").checked = true;
  toggleLeapField();
  birthDateInput.value = "1990-01-01";
  birthTimeInput.value = "10:00";
  unknownTimeChk.checked = false;
  birthTimeInput.disabled = false;
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!birthDateInput.value) { birthDateInput.focus(); return; }

  const parts = birthDateInput.value.split("-").map(Number);
  const timeParts = birthTimeInput.value.split(":").map(Number);
  const calType = getCalType();
  const unknownTime = unknownTimeChk.checked;
  const gender = document.querySelector("input[name=gender]:checked")?.value || "남";

  submitBtn.disabled = true;
  submitBtn.textContent = "조회 중…";

  try {
    // 1. 음양력 API
    const lunarInfo = await fetchLunar(birthDateInput.value, calType, lunarLeapChk.checked);
    const calcDate  = getCalcDate({ year: parts[0], month: parts[1], day: parts[2], calType }, lunarInfo);
    if (!calcDate) {
      alert(lunarInfo?.message || "음력 날짜를 양력으로 변환하지 못했습니다. 날짜와 윤달 여부를 확인해 주세요.");
      return;
    }

    // 2. saju-engine API
    const hour   = unknownTime ? 12 : (timeParts[0] ?? 12);
    const minute = unknownTime ? 0  : (timeParts[1] ?? 0);
    // KST → UTC: 9시간 빼기
    const birthUTC = new Date(Date.UTC(calcDate.year, calcDate.month - 1, calcDate.day, hour - 9, minute));
    const birthISO = birthUTC.toISOString();

    const sajuRes = await fetchSaju(birthISO, gender, unknownTime);
    if (!sajuRes?.ok) { alert(sajuRes?.message || "사주 계산에 실패했습니다."); return; }

    renderResult(sajuRes.result, lunarInfo, {
      name: document.querySelector("#name").value.trim(),
      calType,
      enteredDate: parts,
      unknownTime,
    });

    // AI 해설: 입력 데이터 저장 후 기본 탭(사주 분석) 호출
    currentBirthData = {
      birth_date: birthDateInput.value,
      gender,
      birth_time: unknownTime ? null : birthTimeInput.value,
      calendar: calType,
    };
    setActiveFortuneTab("analyze");
    fetchFortune("analyze");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "사주 조회";
  }
});

/* ── API calls ────────────────────────────────────────── */
async function fetchLunar(dateValue, calType, isLeap) {
  try {
    const params = new URLSearchParams({ date: dateValue, calendar: calType, leap: isLeap });
    const res  = await fetch(`/api/lunar?${params}`);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) return { ok: false, calendar: calType, message: data?.message };
    return data;
  } catch {
    return { ok: false, calendar: calType, message: "음양력 API에 연결할 수 없습니다." };
  }
}

async function fetchSaju(birthISO, gender, unknownTime) {
  try {
    const params = new URLSearchParams({ birthISO, gender, unknownTime });
    const res  = await fetch(`/api/saju?${params}`);
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

/* ── Helpers ──────────────────────────────────────────── */
function getCalType() {
  return document.querySelector("input[name=calendar-type]:checked")?.value || "solar";
}
function toggleLeapField() {
  const isLunar = getCalType() === "lunar";
  lunarLeapRow.classList.toggle("hidden", !isLunar);
  if (!isLunar) lunarLeapChk.checked = false;
}
function getCalcDate({ year, month, day, calType }, lunarInfo) {
  if (calType !== "lunar") return { year, month, day };
  if (!lunarInfo?.ok || !lunarInfo.item?.solYear) return null;
  return { year: +lunarInfo.item.solYear, month: +lunarInfo.item.solMonth, day: +lunarInfo.item.solDay };
}

/* ── Render ───────────────────────────────────────────── */
function renderResult(r, lunarInfo, meta) {
  emptyState.classList.add("hidden");
  resultContent.classList.remove("hidden");

  const name = meta.name || "조회 결과";
  resultTitle.textContent = `${name}님의 사주`;

  renderPillars(r);
  renderCalendar(lunarInfo, meta, r);
  renderBars(r.elementScore);
  renderDeficient(r.elementScore);
  renderYearLuck(r);
  renderAdvancedReport(r);
  renderDetailedReading(r);
  renderStones(r.elementScore);

  resultContent.scrollIntoView({ behavior: "smooth", block: "start" });
}

/* 사주 4주 */
function renderPillars(r) {
  const pillars = [
    { label: "년주", ...r.year  },
    { label: "월주", ...r.month },
    { label: "일주", ...r.day   },
    r.hour
      ? { label: "시주", ...r.hour }
      : { label: "시주", stem: "?", branch: "?", stemIdx: null, branchIdx: null, unknown: true },
  ];

  pillarsEl.innerHTML = pillars.map((p) => {
    const el = p.stemIdx !== null ? STEM_ELEMENT[p.stemIdx] : null;
    const elKo = el ? ELEMENT_KO[el].slice(0,1) + "(" + ELEMENT_KO[el].slice(1,2) + ")" : "";
    return `<div class="pillar-card${p.unknown ? " unknown" : ""}">
      <div class="label">${p.label}</div>
      <div class="kanji">${p.stem}${p.branch}</div>
      <div class="reading">${p.stem ?? ""}${p.branch ?? ""}</div>
      ${el ? `<span class="element-tag el el-${el}">${ELEMENT_KO[el]}</span>` : ""}
    </div>`;
  }).join("");
}

/* 음양력 정보 */
function renderCalendar(lunarInfo, meta, r) {
  if (!lunarInfo?.ok || !lunarInfo.item) {
    calendarGrid.innerHTML = "";
    calendarNote.textContent = "음양력 정보를 불러오지 못했습니다.";
    return;
  }
  const it = lunarInfo.item;

  // 입력 달력 라벨
  const calLabel = meta.calType === "lunar"
    ? `음력 ${lunarInfo.requestedLeap === "윤" ? "윤달" : "평달"}`
    : "양력";

  // 양력 기준: YYYY-MM-DD (요일)
  const weekStr = it.solWeek ? ` (${it.solWeek})` : "";
  const solDate = `${it.solYear}-${it.solMonth}-${it.solDay}${weekStr}`;

  // 음력 날짜: YYYY년 M월 D일
  const lunDate = `${it.lunYear}년 ${Number(it.lunMonth)}월 ${Number(it.lunDay)}일`;

  // 평달/윤달·일수
  const leapStr  = it.lunLeapmonth === "윤" ? "윤달" : "평달";
  const ndayStr  = it.lunNday ? `·음력 ${it.lunNday}일 달` : "";
  const leapLabel = leapStr + ndayStr;

  // 양력 윤년
  const solLeap = it.solLeapyear === "윤" ? "윤년" : "평년";

  // 계산 보정 여부
  const correctionLabel = it.lunIljin
    ? "공식 일진을 일주에 반영"
    : "공식 날짜 정보 확인";

  const items = [
    ["입력 달력",     calLabel],
    ["양력 기준",     solDate],
    ["음력 날짜",     lunDate],
    ["평달/윤달",     leapLabel],
    ["양력 윤년",     solLeap],
    ["세차",          it.lunSecha   || "-"],
    ["월건",          it.lunWolgeon || "-"],
    ["일진",          it.lunIljin   || "-"],
    ["율리우스 적일", it.solJd      || "-"],
    ["계산 보정",     correctionLabel],
  ];

  calendarGrid.innerHTML = items.map(([label, value]) =>
    `<div class="calendar-item"><div class="ci-label">${label}</div><div class="ci-value">${value}</div></div>`
  ).join("");

  calendarNote.textContent = meta.calType === "lunar"
    ? "입력한 음력 날짜를 한국천문연구원 음양력 정보제공 서비스로 양력 변환한 뒤 사주 계산에 반영했습니다."
    : "입력한 양력 날짜의 음력 정보를 한국천문연구원 음양력 정보제공 서비스로 조회했습니다.";
}

/* 오행 분포 */
function renderBars(scores) {
  const max = Math.max(...Object.values(scores), 1);
  barsEl.innerHTML = ELEMENT_ORDER.map((el) => {
    const pct = Math.round((scores[el] / max) * 100);
    return `<div class="bar-row">
      <span class="el el-${el}">${ELEMENT_KO[el].slice(0,1)}</span>
      <div class="bar-bg"><div class="bar-fill ${el}" style="width:${pct}%"></div></div>
      <span>${scores[el]}</span>
    </div>`;
  }).join("");
}

/* 부족 오행 */
function renderDeficient(scores) {
  const min = Math.min(...Object.values(scores));
  const deficient = ELEMENT_ORDER.filter((el) => scores[el] === min);
  deficientTitle.textContent = deficient.map((el) => ELEMENT_KO[el]).join(", ");
  deficientCopy.textContent  = deficient.map((el) => ELEMENT_MSG[el]).join(" ");
}

/* 올해 운세 */
function renderYearLuck(r) {
  const now = new Date();
  const thisYear = now.getFullYear();
  // 올해 세운: 현재 년도 간지
  const yearStemIdx   = ((thisYear - 4) % 10 + 10) % 10;
  const yearBranchIdx = ((thisYear - 4) % 12 + 12) % 12;
  const STEMS   = ["갑","을","병","정","무","기","경","신","임","계"];
  const BRANCHES= ["자","축","인","묘","진","사","오","미","신","유","술","해"];

  yearLuckTitle.textContent = `${thisYear}년 (${STEMS[yearStemIdx]}${BRANCHES[yearBranchIdx]}년) 세운`;

  // 현재 대운 찾기
  const currentDaewoon = r.daewoon.cycles.filter((c) => {
    const birthYear = new Date(r.input?.birthISO ?? "").getFullYear() || thisYear - 30;
    return (birthYear + c.startAge) <= thisYear;
  }).at(-1);

  const cards = [
    { title: "현재 대운",
      body:  currentDaewoon
        ? `${currentDaewoon.stem}${currentDaewoon.branch} (${currentDaewoon.startAge}세~)`
        : "대운 진입 전" },
    { title: "올해 세운",    body: `${STEMS[yearStemIdx]}${BRANCHES[yearBranchIdx]}년 운세` },
    { title: "일주 특성",    body: `${r.day.stem}${r.day.branch} — ${ELEMENT_KO[STEM_ELEMENT[r.day.stemIdx]] ?? ""}` },
    { title: "대운 시작 나이", body: `${r.daewoon.startAge.years}세 ${r.daewoon.startAge.months}개월 (${r.daewoon.forward ? "순행" : "역행"})` },
  ];

  yearLuckCards.innerHTML = cards.map((c) =>
    `<div class="luck-card"><div class="luck-title">${c.title}</div><div class="luck-body">${c.body}</div></div>`
  ).join("");
}

/* ── 상세 만세력 리포트 ─────────────────────────────────── */
function renderAdvancedReport(r) {
  const STEMS   = ["갑","을","병","정","무","기","경","신","임","계"];
  const BRANCHES= ["자","축","인","묘","진","사","오","미","신","유","술","해"];

  const sections = [];

  // (1) 사주 4주
  sections.push(reportSection("사주 4주", buildPillarTable(r, STEMS, BRANCHES)));

  // (2) 오행 분포
  sections.push(reportSection("오행 분포", buildElementTable(r)));

  // (3) 십성 & 12운성
  sections.push(reportSection("십성 & 12운성", buildTenGodTable(r)));

  // (4) 지장간
  sections.push(reportSection("지장간", buildJijangganTable(r)));

  // (5) 대운
  sections.push(reportSection("대운", buildDaewoonTable(r)));

  // (6) 신살
  sections.push(reportSection("신살", buildShinsalTable(r, BRANCHES)));

  advancedReport.innerHTML = sections.join("");
}

function reportSection(title, tableHtml) {
  return `<div class="report-section">
    <div class="report-section-head"><h3>${title}</h3></div>
    <div class="table-wrap">${tableHtml}</div>
  </div>`;
}

function buildPillarTable(r, STEMS, BRANCHES) {
  const pillars = [r.year, r.month, r.day, r.hour].filter(Boolean);
  const labels  = ["년주","월주","일주","시주"];
  const rows = [
    ["천간", pillars.map((p) => p.stem).join("</td><td>")],
    ["지지", pillars.map((p) => p.branch).join("</td><td>")],
    ["천간 오행", pillars.map((p) => elBadge(STEM_ELEMENT[p.stemIdx])).join("</td><td>")],
    ["지지 오행", pillars.map((p) => elBadge(BRANCH_ELEMENT[p.branchIdx])).join("</td><td>")],
  ];
  const head = `<tr><th></th>${pillars.map((_,i)=>`<th>${labels[i]}</th>`).join("")}</tr>`;
  const body = rows.map(([label, cells]) =>
    `<tr><td>${label}</td><td>${cells}</td></tr>`
  ).join("");
  return `<table class="report-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function buildElementTable(r) {
  const ELEMENT_KO_SHORT = { wood:"목(木)", fire:"화(火)", earth:"토(土)", metal:"금(金)", water:"수(水)" };
  const total = Object.values(r.elementScore).reduce((a,b) => a+b, 0) || 1;
  const rows = ELEMENT_ORDER.map((el) => {
    const score = r.elementScore[el];
    const pct   = Math.round(score / total * 100);
    return `<tr><td>${elBadge(el)}</td><td>${score}</td><td>${pct}%</td></tr>`;
  }).join("");
  return `<table class="report-table">
    <thead><tr><th>오행</th><th>점수</th><th>비율</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function buildTenGodTable(r) {
  const labels = ["년주","월주","일주","시주"];
  const head   = `<tr><th>구분</th>${r.tenGods.map((_,i)=>`<th>${labels[i]}</th>`).join("")}</tr>`;
  const rows   = [
    ["십성(천간)", r.tenGods.map((t) => t.stemTenGod).join("</td><td>")],
    ["십성(지지)", r.tenGods.map((t) => t.branchTenGod).join("</td><td>")],
    ["12운성",    r.twelvePhases.filter((_,i)=>i<r.tenGods.length).map((p) => p.phase).join("</td><td>")],
  ].map(([l, cells]) => `<tr><td>${l}</td><td>${cells}</td></tr>`).join("");
  return `<table class="report-table"><thead>${head}</thead><tbody>${rows}</tbody></table>`;
}

function buildJijangganTable(r) {
  const labels = ["년주","월주","일주","시주"];
  const head   = `<tr><th>구분</th>${r.jijanggan.map((_,i)=>`<th>${labels[i]}(${r.jijanggan[i].branch})</th>`).join("")}</tr>`;
  const rows   = [["여기","중기","정기"].map((label, li) => {
    const cells = r.jijanggan.map((j) => {
      const item = j.contents.find((c) => c.label === label);
      return item ? item.stem : "-";
    }).join("</td><td>");
    return `<tr><td>${label}</td><td>${cells}</td></tr>`;
  }).join("")].join("");
  return `<table class="report-table"><thead>${head}</thead><tbody>${rows}</tbody></table>`;
}

function buildDaewoonTable(r) {
  const birthYear = r.input?.birthISO ? new Date(r.input.birthISO).getFullYear() : 0;
  const thisYear  = new Date().getFullYear();
  const head = `<tr><th>순번</th><th>간지</th><th>시작 나이</th><th>시작 년도</th></tr>`;
  const body = r.daewoon.cycles.map((c) => {
    const startYear = birthYear + c.startAge;
    const isCurrent = birthYear && startYear <= thisYear && thisYear < startYear + 10;
    return `<tr class="${isCurrent ? "daewoon-current" : ""}">
      <td>${c.no}</td>
      <td>${c.stem}${c.branch}</td>
      <td>${c.startAge}세</td>
      <td>${startYear}</td>
    </tr>`;
  }).join("");
  return `<table class="report-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
}

function buildShinsalTable(r, BRANCHES) {
  const s = r.shinsals;
  const rows = [
    ["역마살", `${s.yeokma.branch} — 사주 내 ${s.yeokma.presentCount}개`],
    ["도화살", `${s.dohwa.branch} — 사주 내 ${s.dohwa.presentCount}개`],
    ["공망",   `${s.gongmang.branches.join("·")} ${s.gongmang.presentPositions.length ? "→ " + s.gongmang.presentPositions.map(p=>p.pos).join(", ") + " 공망" : "(사주 내 없음)"}`],
    ["삼재 년지", s.samjae.branches.join("·") || "없음"],
    ["원진",   s.wonjin.pairs.length ? s.wonjin.pairs.map(p=>p.join(" - ")).join(", ") : "없음"],
  ].map(([label, val]) => `<tr><td>${label}</td><td>${val}</td></tr>`).join("");
  return `<table class="report-table" style="min-width:280px">
    <thead><tr><th>신살</th><th>내용</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

/* 사주 상세 해설 */
function renderDetailedReading(r) {
  const STEMS   = ["갑","을","병","정","무","기","경","신","임","계"];
  const dayStem = r.day.stem;
  const stemEl  = STEM_ELEMENT[r.day.stemIdx];
  const min = Math.min(...Object.values(r.elementScore));
  const deficient = ELEMENT_ORDER.filter((el) => r.elementScore[el] === min);

  detailedReading.innerHTML = `
    <p>일간은 <strong>${dayStem}</strong>(${ELEMENT_KO[stemEl]})입니다.
    ${dayStem}일간은 ${stemIntro(dayStem)} 성향을 지닙니다.</p>
    <p>사주에서 부족한 오행은 <strong>${deficient.map(el=>ELEMENT_KO[el]).join(", ")}</strong>으로,
    ${deficient.map(el => ELEMENT_MSG[el]).join(" ")} 이와 관련된 활동이나 환경을 의도적으로 보완하는 것이 도움이 됩니다.</p>
    <p>대운은 ${r.daewoon.startAge.years}세부터 시작하여 ${r.daewoon.forward ? "순행" : "역행"}합니다.
    현재 기준으로 1대운은 ${r.daewoon.cycles[0]?.stem}${r.daewoon.cycles[0]?.branch}운입니다.</p>
  `;
}

function stemIntro(stem) {
  const intros = {
    갑:"독립적이고 선구자적인", 을:"유연하고 적응력 있는",
    병:"밝고 표현력 풍부한",   정:"세심하고 사려 깊은",
    무:"중후하고 안정적인",     기:"부지런하고 실용적인",
    경:"강직하고 결단력 있는",  신:"예민하고 완벽주의적인",
    임:"지혜롭고 통찰력 있는",  계:"감수성 풍부하고 신중한",
  };
  return intros[stem] ?? "독특한";
}

/* 천연석 추천 — 실제 이미지 + 원석별 구매 링크 */
function renderStones(scores) {
  const min = Math.min(...Object.values(scores));
  const deficient = ELEMENT_ORDER.filter((el) => scores[el] === min);

  // 부족 오행이 없는 경우 (모든 오행 동점)
  if (!deficient.length) {
    stoneCards.innerHTML = "<p>오행이 골고루 분포되어 있어 특별한 보완 추천석이 없습니다.</p>";
    return;
  }

  const sections = deficient.map((el) => {
    const cat = CATALOG_BY_ELEMENT?.[el];
    if (!cat) return "";

    const stoneItems = cat.stones.map((s) => {
      const buyUrl     = s.purchaseUrl || DEFAULT_STORE_URL;
      const bracetUrl  = s.braceletUrl || buyUrl;

      return `<div class="stone-item">
        <div class="stone-media-pair">
          <a class="stone-buy-link"
             href="${esc(buyUrl)}"
             target="_blank" rel="noopener noreferrer"
             title="${esc(s.name)} 원석 구매">
            <img class="stone-thumb"
                 src="${esc(s.stoneImg)}"
                 alt="${esc(s.name)} 원석"
                 loading="lazy"
                 onerror="this.style.display='none'">
          </a>
          <a class="stone-buy-link"
             href="${esc(bracetUrl)}"
             target="_blank" rel="noopener noreferrer"
             title="${esc(s.name)} 팔찌 구매">
            <img class="bracelet-thumb"
                 src="${esc(s.braceletImg)}"
                 alt="${esc(s.name)} 팔찌"
                 loading="lazy"
                 onerror="this.style.display='none'">
          </a>
        </div>
        <div class="stone-info">
          <div class="stone-name">${esc(s.name)}</div>
          <div class="stone-meaning">${esc(s.meaning)}</div>
          <a class="stone-buy-btn"
             href="${esc(buyUrl)}"
             target="_blank" rel="noopener noreferrer">
            구매하기 →
          </a>
        </div>
      </div>`;
    }).join("");

    return `<div class="stone-element-section">
      <div class="stone-section-head">
        <span class="el el-${el}">${ELEMENT_KO[el]}</span>
        <span class="stone-tone">${esc(cat.tone)}</span>
        <p class="stone-summary">${esc(cat.summary)}</p>
      </div>
      <div class="stone-list">${stoneItems}</div>
    </div>`;
  }).join("");

  stoneCards.innerHTML = sections;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

/* 오행 뱃지 */
function elBadge(el) {
  if (!el) return "-";
  const ko = ELEMENT_KO[el]?.slice(0,1) ?? el;
  return `<span class="el el-${el}">${ko}</span>`;
}

/* ── AI Fortune ───────────────────────────────────────── */
aiTabs?.addEventListener("click", (e) => {
  const btn = e.target.closest(".ai-tab");
  if (!btn || !currentBirthData) return;
  const type = btn.dataset.type;
  setActiveFortuneTab(type);
  fetchFortune(type);
});

function setActiveFortuneTab(type) {
  aiTabs?.querySelectorAll(".ai-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.type === type);
  });
}

let currentFortuneType = "analyze";

async function fetchFortune(type = "analyze") {
  if (!currentBirthData) return;
  currentFortuneType = type;
  const { birth_date, gender, birth_time, calendar } = currentBirthData;

  aiLoading.classList.remove("hidden");
  aiContent.innerHTML = "";
  aiTabs?.querySelectorAll(".ai-tab").forEach((b) => { b.disabled = true; });

  try {
    const params = new URLSearchParams({ birth_date, gender, calendar, type });
    if (birth_time) params.set("birth_time", birth_time);
    const res  = await fetch(`/api/fortune?${params}`);
    const data = await res.json().catch(() => null);
    if (data?.needSetup) { renderFortuneSetup(); return; }
    if (data?.userError) { aiContent.innerHTML = `<p class="ai-muted">${esc(data.message)}</p>`; return; }
    if (!data?.ok) throw new Error(data?.message || "AI 해설을 불러오지 못했습니다.");
    renderAiFortune(data.text);
  } catch (err) {
    aiContent.innerHTML = `<p class="ai-error">${esc(err.message)}</p>`;
  } finally {
    aiLoading.classList.add("hidden");
    aiTabs?.querySelectorAll(".ai-tab").forEach((b) => { b.disabled = false; });
  }
}

function renderAiFortune(text) {
  const paragraphs = text.split(/\n{2,}/).filter(Boolean);
  aiContent.innerHTML = paragraphs
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function renderFortuneSetup() {
  aiContent.innerHTML = `
    <div class="ai-setup">
      <p><strong>AI 해설을 사용하려면 PlayMCP 인증이 필요합니다.</strong></p>
      <ol>
        <li><a href="https://playmcp.kakao.com/toolbox" target="_blank" rel="noopener noreferrer">PlayMCP 도구함</a>에 로그인 후 <strong>"OpenClaw와 연결"</strong> 버튼을 클릭합니다.</li>
        <li>생성된 연결 프롬프트에서 <code>oneTimeToken</code> 값을 복사합니다.</li>
        <li>아래 입력창에 붙여넣기 후 <strong>인증</strong>을 클릭합니다.</li>
      </ol>
      <div class="ai-setup-row">
        <input class="ai-ott-input" id="ott-input" type="text" placeholder="OTT 값을 붙여넣기 하세요">
        <button class="primary-button ai-ott-btn" onclick="window._submitOtt()">인증</button>
      </div>
      <p class="ai-ott-result" id="ott-result"></p>
    </div>`;
}

window._submitOtt = async function submitOtt() {
  const input = document.querySelector("#ott-input");
  const result = document.querySelector("#ott-result");
  const ott = input?.value?.trim();
  if (!ott) { if (result) result.textContent = "OTT 값을 입력해 주세요."; return; }

  if (result) result.textContent = "인증 중…";

  try {
    const r    = await fetch(`/api/fortune/setup?ott=${encodeURIComponent(ott)}`);
    const data = await r.json();
    if (data.ok) {
      if (result) result.textContent = data.message;
      setTimeout(() => fetchFortune(currentFortuneType), 800);
    } else {
      if (result) result.textContent = `오류: ${data.message}`;
    }
  } catch (err) {
    if (result) result.textContent = `오류: ${err.message}`;
  }
};

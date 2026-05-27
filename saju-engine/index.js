/**
 * saju-engine/index.js
 *
 * 사주 계산 엔진 통합 진입점.
 * 출생 정보를 받아 4주, 월주 절기 보정, 대운, 십성, 신살을 한 번에 반환합니다.
 *
 * 사용 예:
 *   const engine = require('./saju-engine');
 *   const result = engine.calculate({ birthISO: '1979-08-15T00:00:00Z', gender: '남' });
 */

"use strict";

const {
  getSolarTerms,
  getMonthBranchByTerms,
  getYearPillarByIpchun,
  getMonthStemIdx,
} = require("./solar-terms");

const {
  calcDaewoon,
  STEMS,
  BRANCHES,
} = require("./daewoon");

const {
  getJijanggan,
  getTenGod,
  getAllTenGods,
  getTwelvePhase,
  analyzeShinsals,
  STEM_ELEMENT,
  BRANCH_ELEMENT,
} = require("./jijanggan");

// 일주 계산: 갑자일(甲子日) 기준 JDE
// 갑자일 기준점: 1900-01-31 (JDE 2415050.5) → 갑자(0, 0)
const GAPJA_BASE_JDE = 2415050.5;

/**
 * 율리우스일(JDE)에서 일주 간지 인덱스를 계산합니다.
 * @param {number} jde
 * @returns {{ stemIdx: number, branchIdx: number }}
 */
function getDayPillarFromJde(jde) {
  const days = Math.floor(jde - GAPJA_BASE_JDE);
  const stemIdx   = ((days % 10) + 10) % 10;
  const branchIdx = ((days % 12) + 12) % 12;
  return { stemIdx, branchIdx };
}

/**
 * UTC Date를 율리우스일로 변환
 * @param {Date} date
 * @returns {number}
 */
function dateToJde(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

/**
 * 시주(時柱) 지지 인덱스: 자시(0)부터 2시간 단위
 * @param {number} hourUTC  - 시간 (KST = UTC+9 이므로 변환 필요)
 * @param {number} minuteUTC
 * @returns {number} branchIdx (0=자~11=해)
 */
function getHourBranchIdx(kstHour) {
  // 자시: 23~01, 축시: 01~03, ...
  // (hour + 1) / 2 % 12
  return Math.floor(((kstHour + 1) % 24) / 2) % 12;
}

/**
 * 시주 천간 인덱스: 일간(日干)에 따른 시두법(時頭法)
 * @param {number} dayStemIdx
 * @param {number} hourBranchIdx
 * @returns {number}
 */
function getHourStemIdx(dayStemIdx, hourBranchIdx) {
  // 일간 오행 2개마다 자시 천간 결정
  // 갑/기 → 자시=갑(0), 을/경 → 자시=병(2), 병/신 → 자시=무(4)
  // 정/임 → 자시=경(6), 무/계 → 자시=임(8)
  const startStem = [0, 2, 4, 6, 8, 0, 2, 4, 6, 8][dayStemIdx];
  return (startStem + hourBranchIdx) % 10;
}

/**
 * 오행 점수 계산 (천간+지지 각 1점씩)
 * @param {Array<{stemIdx:number, branchIdx:number}>} pillars
 * @returns {object} { wood, fire, earth, metal, water }
 */
function calcElementScore(pillars) {
  const score = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const p of pillars) {
    if (p.stemIdx   !== null) score[STEM_ELEMENT[p.stemIdx]]   += 1;
    if (p.branchIdx !== null) score[BRANCH_ELEMENT[p.branchIdx]] += 1;
  }
  return score;
}

/**
 * 메인 계산 함수
 *
 * @param {object} params
 * @param {string} params.birthISO  - 출생 시각 ISO 8601 (UTC 기준), 예: '1979-08-15T00:00:00Z'
 *                                    시간을 모르는 경우 'T00:00:00Z' 등으로 처리하고 unknownTime=true
 * @param {'남'|'여'} params.gender
 * @param {boolean} [params.unknownTime=false] - 출생시간 불명 여부
 * @returns {object} 사주 전체 계산 결과
 */
function calculate({ birthISO, gender, unknownTime = false }) {
  const birthDate = new Date(birthISO);
  if (isNaN(birthDate.getTime())) {
    throw new Error(`유효하지 않은 날짜: ${birthISO}`);
  }

  // KST (UTC+9) 기준 시간 추출 (시주 계산용)
  const kstHour = (birthDate.getUTCHours() + 9) % 24;

  // ── 년주 (입춘 기준 보정) ──────────────────────────────
  const yearResult = getYearPillarByIpchun(birthDate);
  const yearPillar = {
    stemIdx:   yearResult.yearStemIdx,
    branchIdx: yearResult.yearBranchIdx,
    stem:      STEMS[yearResult.yearStemIdx],
    branch:    BRANCHES[yearResult.yearBranchIdx],
    corrected: yearResult.beforeIpchun,
  };

  // ── 월주 (절기 시각 기반 보정) ───────────────────────────
  const monthTermResult = getMonthBranchByTerms(birthDate);
  const monthBranchIdx  = monthTermResult.branchIdx;
  const monthStemIdx    = getMonthStemIdx(yearResult.yearStemIdx, monthBranchIdx);
  const monthPillar = {
    stemIdx:   monthStemIdx,
    branchIdx: monthBranchIdx,
    stem:      STEMS[monthStemIdx],
    branch:    BRANCHES[monthBranchIdx],
    termName:  monthTermResult.termName,
    termDate:  monthTermResult.termDate,
  };

  // ── 일주 ────────────────────────────────────────────────
  const jde = dateToJde(birthDate);
  const dayRaw = getDayPillarFromJde(jde);
  const dayPillar = {
    stemIdx:   dayRaw.stemIdx,
    branchIdx: dayRaw.branchIdx,
    stem:      STEMS[dayRaw.stemIdx],
    branch:    BRANCHES[dayRaw.branchIdx],
  };

  // ── 시주 ────────────────────────────────────────────────
  let hourPillar = null;
  if (!unknownTime) {
    const hourBranchIdx = getHourBranchIdx(kstHour);
    const hourStemIdx   = getHourStemIdx(dayRaw.stemIdx, hourBranchIdx);
    hourPillar = {
      stemIdx:   hourStemIdx,
      branchIdx: hourBranchIdx,
      stem:      STEMS[hourStemIdx],
      branch:    BRANCHES[hourBranchIdx],
    };
  }

  const pillars = [yearPillar, monthPillar, dayPillar, ...(hourPillar ? [hourPillar] : [])];

  // ── 오행 점수 ────────────────────────────────────────────
  const elementScore = calcElementScore(pillars);

  // ── 십성 ────────────────────────────────────────────────
  const tenGods = getAllTenGods(
    dayRaw.stemIdx,
    [yearPillar, monthPillar, dayPillar, ...(hourPillar ? [hourPillar] : [])]
  );

  // ── 12운성 ──────────────────────────────────────────────
  const twelvePhases = pillars.map((p) => ({
    position: p,
    phase:    getTwelvePhase(dayRaw.stemIdx, p.branchIdx),
  }));

  // ── 지장간 ──────────────────────────────────────────────
  const jijanggan = pillars.map((p) => ({
    branch:   p.branch,
    contents: getJijanggan(p.branchIdx).filter(Boolean),
  }));

  // ── 대운 ────────────────────────────────────────────────
  const daewoon = calcDaewoon({
    birthDate,
    gender,
    yearStemIdx:    yearResult.yearStemIdx,
    monthStemIdx,
    monthBranchIdx,
    count: 10,
  });

  // ── 신살 ────────────────────────────────────────────────
  const allBranchIdxs = pillars.map((p) => p.branchIdx);
  const shinsals = analyzeShinsals({
    yearStemIdx:    yearResult.yearStemIdx,
    yearBranchIdx:  yearResult.yearBranchIdx,
    dayStemIdx:     dayRaw.stemIdx,
    dayBranchIdx:   dayRaw.branchIdx,
    allBranchIdxs,
  });

  return {
    input: { birthISO, gender, unknownTime },
    year:  yearPillar,
    month: monthPillar,
    day:   dayPillar,
    hour:  hourPillar,
    elementScore,
    tenGods,
    twelvePhases,
    jijanggan,
    daewoon,
    shinsals,
  };
}

module.exports = {
  calculate,
  getDayPillarFromJde,
  getHourBranchIdx,
  getHourStemIdx,
  calcElementScore,
};

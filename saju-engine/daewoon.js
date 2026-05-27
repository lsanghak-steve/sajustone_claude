/**
 * daewoon.js
 *
 * 대운(大運) 시작 나이와 간지를 정밀 계산합니다.
 *
 * 원리:
 *  - 양남/음녀 → 출생일 이후 가장 가까운 절기(節)까지의 거리 (순행)
 *  - 음남/양녀 → 출생일 이전 가장 가까운 절기(節)까지의 거리 (역행)
 *  - 거리(일) / 3 = 대운 시작 나이 (소수 포함, 소수점 이하는 월·일로 변환)
 *  - 이후 10년 단위로 대운이 교체됨
 *
 * 사용:
 *  const { calcDaewoon } = require('./daewoon');
 *  const result = calcDaewoon({ birthDate, gender, yearStemIdx, monthPillar });
 */

"use strict";

const { getSolarTerms, MONTH_TERMS } = require("./solar-terms");

// 천간
const STEMS = ["갑","을","병","정","무","기","경","신","임","계"];
// 지지
const BRANCHES = ["자","축","인","묘","진","사","오","미","신","유","술","해"];

/**
 * 출생일 기준으로 대운 순행/역행 방향과 기준 절기를 결정합니다.
 *
 * @param {object} params
 * @param {Date}   params.birthDate     - 출생 시각 (UTC)
 * @param {'남'|'여'} params.gender
 * @param {number} params.yearStemIdx   - 년주 천간 인덱스 (0=갑, 9=계)
 * @returns {{ forward: boolean, refTermDate: Date, refTermName: string, daysDiff: number }}
 */
function getDaewoonDirection({ birthDate, gender, yearStemIdx }) {
  // 년간이 양간(갑·병·무·경·임: 짝수 인덱스) 이면 양년, 홀수면 음년
  const isYangYear = yearStemIdx % 2 === 0;

  // 양남·음녀: 순행(출생 이후 첫 절기로)
  // 음남·양녀: 역행(출생 이전 첫 절기로)
  const forward =
    (gender === "남" && isYangYear) || (gender === "여" && !isYangYear);

  // 해당 연도 ±1 범위의 12절 목록(시간순)
  const year = birthDate.getUTCFullYear();
  const terms = [
    ...getSolarTerms(year - 1, { monthTermsOnly: true }),
    ...getSolarTerms(year,     { monthTermsOnly: true }),
    ...getSolarTerms(year + 1, { monthTermsOnly: true }),
  ].sort((a, b) => a.date - b.date);

  let refTerm;
  if (forward) {
    // 출생일 이후 첫 번째 절기
    refTerm = terms.find((t) => t.date > birthDate);
  } else {
    // 출생일 이전 마지막 절기
    const prev = terms.filter((t) => t.date <= birthDate);
    refTerm = prev[prev.length - 1];
  }

  if (!refTerm) {
    throw new Error("기준 절기를 찾을 수 없습니다.");
  }

  const msPerDay = 86400000;
  const daysDiff = Math.abs(refTerm.date - birthDate) / msPerDay;

  return { forward, refTermDate: refTerm.date, refTermName: refTerm.name, daysDiff };
}

/**
 * 소수 나이를 { years, months, days } 로 변환합니다.
 * 대운 시작 나이 표현에 사용합니다.
 *
 * @param {number} decimalAge - 소수 나이 (일/3 결과)
 * @returns {{ years: number, months: number, days: number }}
 */
function decimalAgeToYMD(decimalAge) {
  const totalDays = decimalAge * 365.25; // 근사
  const years = Math.floor(decimalAge);
  const remainDays = totalDays - years * 365.25;
  const months = Math.floor(remainDays / 30.4375);
  const days = Math.round(remainDays - months * 30.4375);
  return { years, months, days };
}

/**
 * 대운 간지(천간+지지)를 순행/역행으로 계산합니다.
 *
 * @param {number} monthStemIdx   - 월주 천간 인덱스
 * @param {number} monthBranchIdx - 월주 지지 인덱스
 * @param {boolean} forward       - 순행 여부
 * @param {number} count          - 대운 개수 (기본 10)
 * @returns {Array<{ stemIdx: number, branchIdx: number, stem: string, branch: string }>}
 */
function buildDaewoonPillars(monthStemIdx, monthBranchIdx, forward, count = 10) {
  const pillars = [];
  for (let i = 1; i <= count; i++) {
    const step = forward ? i : -i;
    const stemIdx   = ((monthStemIdx   + step) % 10 + 10) % 10;
    const branchIdx = ((monthBranchIdx + step) % 12 + 12) % 12;
    pillars.push({
      stemIdx,
      branchIdx,
      stem:   STEMS[stemIdx],
      branch: BRANCHES[branchIdx],
    });
  }
  return pillars;
}

/**
 * 대운 전체를 계산합니다.
 *
 * @param {object} params
 * @param {Date}   params.birthDate       - 출생 시각 (UTC)
 * @param {'남'|'여'} params.gender
 * @param {number} params.yearStemIdx     - 년주 천간 인덱스
 * @param {number} params.monthStemIdx    - 월주 천간 인덱스
 * @param {number} params.monthBranchIdx  - 월주 지지 인덱스
 * @param {number} [params.count=10]      - 대운 개수
 * @returns {{
 *   forward: boolean,
 *   startDecimalAge: number,
 *   startAge: { years: number, months: number, days: number },
 *   refTermName: string,
 *   refTermDate: Date,
 *   daysDiff: number,
 *   cycles: Array<{
 *     no: number,
 *     stem: string, branch: string,
 *     stemIdx: number, branchIdx: number,
 *     startAge: number   // 대운 시작 나이 (정수 years)
 *   }>
 * }}
 */
function calcDaewoon({
  birthDate,
  gender,
  yearStemIdx,
  monthStemIdx,
  monthBranchIdx,
  count = 10,
}) {
  const { forward, refTermDate, refTermName, daysDiff } =
    getDaewoonDirection({ birthDate, gender, yearStemIdx });

  // 대운 시작 나이: 거리(일) / 3
  const startDecimalAge = daysDiff / 3;
  const startAge = decimalAgeToYMD(startDecimalAge);

  // 대운 간지 목록
  const pillars = buildDaewoonPillars(monthStemIdx, monthBranchIdx, forward, count);

  const cycles = pillars.map((p, i) => ({
    no: i + 1,
    stem:      p.stem,
    branch:    p.branch,
    stemIdx:   p.stemIdx,
    branchIdx: p.branchIdx,
    startAge:  Math.round(startAge.years) + i * 10,
  }));

  return {
    forward,
    startDecimalAge,
    startAge,
    refTermName,
    refTermDate,
    daysDiff,
    cycles,
  };
}

module.exports = {
  calcDaewoon,
  getDaewoonDirection,
  buildDaewoonPillars,
  decimalAgeToYMD,
  STEMS,
  BRANCHES,
};

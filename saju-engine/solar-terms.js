/**
 * solar-terms.js
 *
 * 24절기의 정확한 시각을 천문 알고리즘으로 계산합니다.
 * 사주 월주·년주 결정에 사용됩니다.
 *
 * 참고: Jean Meeus, "Astronomical Algorithms" 2nd ed.
 * 태양 황경이 특정 각도(15° 단위)를 통과하는 순간이 절기입니다.
 *
 * 사주 월주 결정에 쓰이는 12절기(절):
 *   소한(285°), 입춘(315°), 경칩(345°), 청명(15°), 입하(45°), 망종(75°),
 *   소서(105°), 입추(135°), 백로(165°), 한로(195°), 입동(225°), 대설(255°)
 *
 * 년주 경계: 입춘(315°) 기준
 */

"use strict";

// 절기 이름 및 태양 황경(°), 월주 순서(1=인월~12=축월)
const SOLAR_TERM_DEFS = [
  { name: "소한",   lon: 285, monthBranch: 12, branchIdx: 1  }, // 축월 시작
  { name: "대한",   lon: 300, monthBranch: null               },
  { name: "입춘",   lon: 315, monthBranch: 1,  branchIdx: 2  }, // 인월 시작, 년주 경계
  { name: "우수",   lon: 330, monthBranch: null               },
  { name: "경칩",   lon: 345, monthBranch: 2,  branchIdx: 3  }, // 묘월 시작
  { name: "춘분",   lon: 0,   monthBranch: null               },
  { name: "청명",   lon: 15,  monthBranch: 3,  branchIdx: 4  }, // 진월 시작
  { name: "곡우",   lon: 30,  monthBranch: null               },
  { name: "입하",   lon: 45,  monthBranch: 4,  branchIdx: 5  }, // 사월 시작
  { name: "소만",   lon: 60,  monthBranch: null               },
  { name: "망종",   lon: 75,  monthBranch: 5,  branchIdx: 6  }, // 오월 시작
  { name: "하지",   lon: 90,  monthBranch: null               },
  { name: "소서",   lon: 105, monthBranch: 6,  branchIdx: 7  }, // 미월 시작
  { name: "대서",   lon: 120, monthBranch: null               },
  { name: "입추",   lon: 135, monthBranch: 7,  branchIdx: 8  }, // 신월 시작
  { name: "처서",   lon: 150, monthBranch: null               },
  { name: "백로",   lon: 165, monthBranch: 8,  branchIdx: 9  }, // 유월 시작
  { name: "추분",   lon: 180, monthBranch: null               },
  { name: "한로",   lon: 195, monthBranch: 9,  branchIdx: 10 }, // 술월 시작
  { name: "상강",   lon: 210, monthBranch: null               },
  { name: "입동",   lon: 225, monthBranch: 10, branchIdx: 11 }, // 해월 시작
  { name: "소설",   lon: 240, monthBranch: null               },
  { name: "대설",   lon: 255, monthBranch: 11, branchIdx: 0  }, // 자월 시작
  { name: "동지",   lon: 270, monthBranch: null               },
];

// 사주 월주 결정에 쓰이는 12절(節)만 추출
const MONTH_TERMS = SOLAR_TERM_DEFS.filter((t) => t.monthBranch !== null);

/**
 * 율리우스일(JDE)을 JS Date로 변환 (UTC 기준)
 * @param {number} jde
 * @returns {Date}
 */
function jdeToDate(jde) {
  // JDE 2440587.5 = 1970-01-01T00:00:00Z
  const msFromEpoch = (jde - 2440587.5) * 86400000;
  return new Date(msFromEpoch);
}

/**
 * JS Date를 율리우스일(JDE)로 변환
 * @param {Date} date
 * @returns {number}
 */
function dateToJde(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

/**
 * 도(degree)를 라디안으로 변환
 */
const D2R = Math.PI / 180;

/**
 * 태양 황경(apparent solar longitude)을 계산합니다.
 * Meeus Ch.25 저정밀도 공식 (±0.01° 수준).
 *
 * @param {number} jde - 율리우스 임시 역일
 * @returns {number} 태양 황경 0~360°
 */
function solarLongitude(jde) {
  const T = (jde - 2451545.0) / 36525; // Julian centuries from J2000.0

  // 기하학적 평균 황경 (degree)
  const L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360;

  // 태양 평균 이심 이각 (degree)
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) % 360;
  const Mrad = M * D2R;

  // 황도 이심률 보정
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(Mrad) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * Mrad) +
    0.000289 * Math.sin(3 * Mrad);

  // 태양의 진황경
  const sunLon = L0 + C;

  // 승교점 경도
  const omega = 125.04 - 1934.136 * T;
  // 겉보기 황경 (nutation 보정)
  let apparent = sunLon - 0.00569 - 0.00478 * Math.sin(omega * D2R);
  apparent = ((apparent % 360) + 360) % 360;

  return apparent;
}

/**
 * 특정 태양 황경(targetLon)을 태양이 통과하는 시각(JDE)을 이분법으로 구합니다.
 *
 * @param {number} targetLon - 목표 황경 (0~360°)
 * @param {number} year - 연도 (근사 초기값 계산용)
 * @returns {number} JDE
 */
function findSolarTermJde(targetLon, year) {
  // 태양이 targetLon을 통과하는 날의 대략적인 JDE를 추정
  // 춘분(0°) ≈ 연초로부터 79일 → doy ≈ (79 + L * 365.25/360) % 365.25
  const approxDoy = (79 + targetLon * (365.25 / 360)) % 365.25;
  // 해당 연도 1월 1.5일(정오)의 JDE
  const jan1Jde = 2451545.0 + (year - 2000) * 365.25;
  let jde = jan1Jde + approxDoy;

  // 황경 차이를 360° 범위로 정규화
  const normDiff = (lon) => {
    let d = lon - targetLon;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return d;
  };

  // 뉴턴법으로 수렴 (태양은 하루 약 1° 이동)
  for (let i = 0; i < 50; i++) {
    const lon = solarLongitude(jde);
    const diff = normDiff(lon);
    if (Math.abs(diff) < 0.0000001) break;
    jde -= diff / 360 * 365.25;
  }

  return jde;
}

/**
 * 주어진 연도의 24절기 전부 또는 월주 결정용 12절 시각을 계산합니다.
 *
 * @param {number} year - 양력 연도
 * @param {object} [options]
 * @param {boolean} [options.monthTermsOnly=false] - true이면 12절만 반환
 * @param {string} [options.timezone='Asia/Seoul'] - 반환 시각 기준 타임존 (표시용)
 * @returns {Array<{name:string, lon:number, date:Date, monthBranch:number|null, branchIdx:number|null}>}
 */
function getSolarTerms(year, { monthTermsOnly = false } = {}) {
  const terms = monthTermsOnly ? MONTH_TERMS : SOLAR_TERM_DEFS;

  return terms.map((def) => {
    const jde = findSolarTermJde(def.lon, year);
    const date = jdeToDate(jde);
    return {
      name: def.name,
      lon: def.lon,
      date,
      monthBranch: def.monthBranch ?? null,
      branchIdx: def.branchIdx ?? null,
    };
  });
}

/**
 * 생년월일시(Date, UTC)가 속하는 월주 지지 인덱스(0=자~11=해)를 반환합니다.
 * 절기 시각을 기준으로 정밀하게 판단합니다.
 *
 * @param {Date} birthDate - 출생 시각 (UTC Date)
 * @returns {{ branchIdx: number, termName: string, termDate: Date }}
 */
function getMonthBranchByTerms(birthDate) {
  const year = birthDate.getUTCFullYear();

  // 해당 연도와 전년도 절기를 모두 구해서 비교
  const terms = [
    ...getSolarTerms(year - 1, { monthTermsOnly: true }),
    ...getSolarTerms(year,     { monthTermsOnly: true }),
    ...getSolarTerms(year + 1, { monthTermsOnly: true }),
  ].sort((a, b) => a.date - b.date);

  // birthDate 이전에 시작된 마지막 절기를 찾는다
  let current = terms[0];
  for (const t of terms) {
    if (t.date <= birthDate) {
      current = t;
    } else {
      break;
    }
  }

  return {
    branchIdx: current.branchIdx,
    termName: current.name,
    termDate: current.date,
  };
}

/**
 * 출생 연도의 년주 간지 인덱스를 입춘 기준으로 보정합니다.
 * 입춘 이전 출생이면 전년도 년주를 사용합니다.
 *
 * @param {Date} birthDate - 출생 시각 (UTC Date)
 * @returns {{ yearStemIdx: number, yearBranchIdx: number, ipchunDate: Date, beforeIpchun: boolean }}
 */
function getYearPillarByIpchun(birthDate) {
  const year = birthDate.getUTCFullYear();
  const terms = getSolarTerms(year, { monthTermsOnly: true });
  const ipchun = terms.find((t) => t.name === "입춘");

  const beforeIpchun = birthDate < ipchun.date;
  const sajuYear = beforeIpchun ? year - 1 : year;

  // 년주: 갑자(甲子) = 1984년 기준 (1984 → stem 0, branch 0)
  // stem: (year - 4) % 10, branch: (year - 4) % 12
  const yearStemIdx   = ((sajuYear - 4) % 10 + 10) % 10;
  const yearBranchIdx = ((sajuYear - 4) % 12 + 12) % 12;

  return {
    yearStemIdx,
    yearBranchIdx,
    ipchunDate: ipchun.date,
    beforeIpchun,
    sajuYear,
  };
}

/**
 * 출생 시각이 속하는 월주 천간 인덱스를 계산합니다.
 * 년주 천간에 따라 월두법(月頭法)으로 결정됩니다.
 *
 * @param {number} yearStemIdx - 년주 천간 인덱스 (0=갑~9=계)
 * @param {number} monthBranchIdx - 월주 지지 인덱스 (0=자~11=해)
 *   단, 사주 월주 순서는 인(2)부터 시작. 인=1, 묘=2 ... 축=12
 * @returns {number} 월주 천간 인덱스 (0=갑~9=계)
 */
function getMonthStemIdx(yearStemIdx, monthBranchIdx) {
  // 월두법: 년간 오행에 따라 인월(寅月) 천간 결정
  // 갑/기년 → 인월=병(2), 을/경년 → 인월=무(4), 병/신년 → 인월=경(6)
  // 정/임년 → 인월=임(8), 무/계년 → 인월=갑(0)
  const startStemByYearStem = [2, 4, 6, 8, 0, 2, 4, 6, 8, 0]; // 갑~계 순

  // 인월(寅, branchIdx=2)부터 시작하는 월 순서 (0=인월)
  // branchIdx 2(인)→0, 3(묘)→1, 4(진)→2 ... 1(축)→11
  const monthOrder = ((monthBranchIdx - 2 + 12) % 12);

  const startStem = startStemByYearStem[yearStemIdx];
  return (startStem + monthOrder) % 10;
}

module.exports = {
  SOLAR_TERM_DEFS,
  MONTH_TERMS,
  getSolarTerms,
  getMonthBranchByTerms,
  getYearPillarByIpchun,
  getMonthStemIdx,
  solarLongitude,
  findSolarTermJde,
  jdeToDate,
  dateToJde,
};

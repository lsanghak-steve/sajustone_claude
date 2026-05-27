/**
 * jijanggan.js
 *
 * 지장간(支藏干), 십성(十星), 신살(神殺) 계산 모듈
 *
 * - 지장간: 각 지지에 내장된 천간(여기·중기·정기)
 * - 십성: 일간(日干)과 다른 천간의 음양오행 관계
 * - 주요 신살: 역마살·도화살·원진살·공망·삼재 등
 */

"use strict";

// ── 기초 데이터 ──────────────────────────────────────────

const STEMS = ["갑","을","병","정","무","기","경","신","임","계"];
const BRANCHES = ["자","축","인","묘","진","사","오","미","신","유","술","해"];

const STEM_ELEMENT = ["wood","wood","fire","fire","earth","earth","metal","metal","water","water"];
const STEM_YINYANG = ["양","음","양","음","양","음","양","음","양","음"];
const BRANCH_ELEMENT = ["water","earth","wood","wood","earth","fire","fire","earth","metal","metal","earth","water"];

// ── 지장간 ───────────────────────────────────────────────
// 각 지지의 [여기(餘氣), 중기(中氣), 정기(正氣)] (없으면 null)
// 인덱스: 0=자, 1=축, 2=인, ..., 11=해
const JIJANGGAN = [
  // 자(水)
  [null,   null,   9  ], // 임(null 여기 없음), 계(정기)
  // 축(土)
  [9,      7,      5  ], // 계, 신, 기
  // 인(木)
  [4,      2,      0  ], // 무, 병, 갑
  // 묘(木)
  [null,   null,   1  ], // 을(정기)
  // 진(土)
  [1,      9,      4  ], // 을, 계, 무
  // 사(火)
  [4,      6,      2  ], // 무, 경, 병
  // 오(火)
  [2,      3,      3  ], // 병, 정(중기=기로 보는 설도 있음), 정
  // 미(土)
  [3,      1,      4  ], // 정, 을, 무 → 정, 을, 기로 보는 학파 있음
  // 신(金)
  [4,      8,      6  ], // 무, 임, 경
  // 유(金)
  [null,   null,   7  ], // 신(정기)
  // 술(土)
  [7,      3,      4  ], // 신, 정, 무
  // 해(水)
  [4,      null,   8  ], // 무, (없음), 임
];

// 지장간 이름 레이블 편의용
const JIJANGGAN_LABEL = ["여기","중기","정기"];

/**
 * 특정 지지의 지장간을 반환합니다.
 *
 * @param {number} branchIdx - 지지 인덱스 (0=자~11=해)
 * @returns {Array<{label:string, stemIdx:number, stem:string}|null>}
 */
function getJijanggan(branchIdx) {
  return JIJANGGAN[branchIdx].map((stemIdx, i) => {
    if (stemIdx === null) return null;
    return {
      label: JIJANGGAN_LABEL[i],
      stemIdx,
      stem: STEMS[stemIdx],
    };
  });
}

// ── 십성 ─────────────────────────────────────────────────
/**
 * 일간(日干)과 대상 천간의 십성을 반환합니다.
 *
 * 십성 결정 로직:
 *  같은 오행: 음양 같으면 비견(比肩), 다르면 겁재(劫財)
 *  내가 생하는 오행: 음양 같으면 식신(食神), 다르면 상관(傷官)
 *  내가 극하는 오행: 음양 같으면 편재(偏財), 다르면 정재(正財)
 *  나를 극하는 오행: 음양 같으면 편관(偏官), 다르면 정관(正官)
 *  나를 생하는 오행: 음양 같으면 편인(偏印), 다르면 정인(正印)
 *
 * @param {number} dayStemIdx    - 일간 천간 인덱스
 * @param {number} targetStemIdx - 대상 천간 인덱스
 * @returns {string} 십성 이름
 */
function getTenGod(dayStemIdx, targetStemIdx) {
  if (dayStemIdx === targetStemIdx) return "비견";

  const dayElement    = STEM_ELEMENT[dayStemIdx];
  const targetElement = STEM_ELEMENT[targetStemIdx];
  const dayYY         = STEM_YINYANG[dayStemIdx];
  const targetYY      = STEM_YINYANG[targetStemIdx];
  const sameYY        = dayYY === targetYY;

  const GEN_ORDER = ["wood","fire","earth","metal","water"];
  const dayIdx    = GEN_ORDER.indexOf(dayElement);
  const tgtIdx    = GEN_ORDER.indexOf(targetElement);
  const rel       = ((tgtIdx - dayIdx) + 5) % 5;

  // 0=같은 오행, 1=내가 생, 2=나를 극, 3=내가 극, 4=나를 생
  switch (rel) {
    case 0: return sameYY ? "비견"  : "겁재";
    case 1: return sameYY ? "식신"  : "상관";
    case 2: return sameYY ? "편관"  : "정관";
    case 3: return sameYY ? "편재"  : "정재";
    case 4: return sameYY ? "편인"  : "정인";
    default: return "?";
  }
}

/**
 * 사주 4주의 8글자에 대한 십성 목록을 반환합니다.
 * 일간 자신은 "일간(日干)"으로 표시합니다.
 *
 * @param {number} dayStemIdx - 일간 천간 인덱스
 * @param {Array<{stemIdx:number, branchIdx:number}>} pillars - [{stemIdx, branchIdx}, ...]
 * @returns {Array<{position:string, stemTenGod:string, branchTenGod:string}>}
 */
function getAllTenGods(dayStemIdx, pillars) {
  const POSITIONS = ["년주","월주","일주","시주"];
  return pillars.map((p, i) => {
    const stemTenGod =
      i === 2
        ? "일간(日干)"
        : getTenGod(dayStemIdx, p.stemIdx);

    // 지지는 정기(본기)를 기준으로 십성 계산
    const jjg = JIJANGGAN[p.branchIdx];
    const mainStemIdx = jjg[2] !== null ? jjg[2] : jjg[1] !== null ? jjg[1] : jjg[0];
    const branchTenGod = mainStemIdx !== null ? getTenGod(dayStemIdx, mainStemIdx) : "-";

    return {
      position: POSITIONS[i] || `${i+1}주`,
      stemTenGod,
      branchTenGod,
    };
  });
}

// ── 12운성 ───────────────────────────────────────────────
// 일간 오행의 양간 기준 12운성 지지 순서
// 장생(長生)부터 시작하는 지지 인덱스 (양간 기준)
// 木양(갑): 장생=亥(11), 水양(임): 장생=申(8) 등
const TWELVE_PHASES = ["장생","목욕","관대","건록","제왕","쇠","병","사","묘","절","태","양"];

const YANG_STEM_LONGSHENG_BRANCH = {
  wood:  11, // 亥
  fire:   2, // 寅
  earth:  2, // 寅 (무토 기준)
  metal:  5, // 巳
  water:  8, // 申
};

/**
 * 일간과 지지의 12운성을 반환합니다.
 *
 * @param {number} dayStemIdx   - 일간 천간 인덱스
 * @param {number} branchIdx    - 지지 인덱스
 * @returns {string} 12운성 이름
 */
function getTwelvePhase(dayStemIdx, branchIdx) {
  const element = STEM_ELEMENT[dayStemIdx];
  const isYang  = STEM_YINYANG[dayStemIdx] === "양";

  const startBranch = YANG_STEM_LONGSHENG_BRANCH[element];
  // 양간: 지지 순행, 음간: 역행
  let offset;
  if (isYang) {
    offset = ((branchIdx - startBranch) + 12) % 12;
  } else {
    offset = ((startBranch - branchIdx) + 12) % 12;
  }

  return TWELVE_PHASES[offset];
}

// ── 신살 ─────────────────────────────────────────────────

/**
 * 역마살(驛馬殺): 일지 또는 년지를 기준으로 판단합니다.
 * 인·오·술(火) → 역마=申, 신·자·진(水) → 역마=寅,
 * 해·묘·미(木) → 역마=巳, 사·유·축(金) → 역마=亥
 *
 * @param {number} refBranchIdx - 기준 지지 (일지 또는 년지)
 * @returns {number} 역마살 지지 인덱스
 */
function getYeokma(refBranchIdx) {
  const groups = [
    [2, 6, 10], // 인오술 → 역마 申(8)
    [8, 0, 4],  // 신자진 → 역마 寅(2)
    [11,3,  7], // 해묘미 → 역마 巳(5)
    [5, 9, 1],  // 사유축 → 역마 亥(11)
  ];
  const targets = [8, 2, 5, 11];
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].includes(refBranchIdx)) return targets[i];
  }
  return -1;
}

/**
 * 도화살(桃花殺): 일지 또는 년지를 기준으로 판단합니다.
 * 인·오·술 → 도화=卯(3), 해·묘·미 → 도화=子(0),
 * 신·자·진 → 도화=酉(9), 사·유·축 → 도화=午(6)
 *
 * @param {number} refBranchIdx - 기준 지지
 * @returns {number} 도화살 지지 인덱스
 */
function getDohwa(refBranchIdx) {
  const groups = [
    [2, 6, 10], // 인오술 → 卯(3)
    [11,3,  7], // 해묘미 → 子(0)
    [8, 0, 4],  // 신자진 → 酉(9)
    [5, 9, 1],  // 사유축 → 午(6)
  ];
  const targets = [3, 0, 9, 6];
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].includes(refBranchIdx)) return targets[i];
  }
  return -1;
}

/**
 * 원진살(怨嗔殺): 지지 쌍 관계
 * 자-미, 축-오, 인-유, 묘-신, 진-해, 사-술
 */
const WONJIN_PAIRS = [[0,7],[1,6],[2,9],[3,8],[4,11],[5,10]];

/**
 * 두 지지 사이에 원진 관계가 있는지 확인합니다.
 * @param {number} a
 * @param {number} b
 * @returns {boolean}
 */
function isWonjin(a, b) {
  return WONJIN_PAIRS.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

/**
 * 공망(空亡): 년주 간지 인덱스에서 공망 지지 2개를 반환합니다.
 * 육십갑자에서 갑자(0)~계유(9) 순서로 10개 묶음, 나머지 2개 지지가 공망.
 *
 * @param {number} yearStemIdx   - 년주 천간 인덱스
 * @param {number} yearBranchIdx - 년주 지지 인덱스
 * @returns {[number, number]} 공망 지지 인덱스 2개
 */
function getGongmang(yearStemIdx, yearBranchIdx) {
  // 육십갑자 순서 내 위치: (stemIdx * 12 + branchIdx) 이 아니라
  // 갑자부터의 순번 = stemIdx*12 + branchIdx 를 60으로 모듈
  // 공망은 (branchIdx - stemIdx + 12) % 12 부터 2개
  const start = ((yearBranchIdx - yearStemIdx) % 12 + 12) % 12;
  return [((start + 10) % 12), ((start + 11) % 12)];
}

/**
 * 삼재(三災): 년지 기준 해당 삼재 연도(년지 3개)를 반환합니다.
 * 인·오·술생 → 삼재: 해·자·축년
 * 해·묘·미생 → 삼재: 신·유·술년
 * 신·자·진생 → 삼재: 사·오·미년
 * 사·유·축생 → 삼재: 인·묘·진년
 *
 * @param {number} yearBranchIdx - 출생 년지 인덱스
 * @returns {number[]} 삼재 년지 인덱스 3개
 */
function getSamjae(yearBranchIdx) {
  const groups = [
    { births: [2, 6, 10], samjae: [11, 0, 1] },  // 인오술 → 해자축
    { births: [11, 3, 7], samjae: [8,  9, 10] },  // 해묘미 → 신유술
    { births: [8,  0, 4], samjae: [5,  6,  7] },  // 신자진 → 사오미
    { births: [5,  9, 1], samjae: [2,  3,  4] },  // 사유축 → 인묘진
  ];
  for (const g of groups) {
    if (g.births.includes(yearBranchIdx)) return g.samjae;
  }
  return [];
}

/**
 * 사주 4주 전체에 대한 신살 분석을 반환합니다.
 *
 * @param {object} params
 * @param {number} params.yearStemIdx
 * @param {number} params.yearBranchIdx
 * @param {number} params.dayStemIdx
 * @param {number} params.dayBranchIdx
 * @param {number[]} params.allBranchIdxs - 4주 지지 인덱스 배열 [년,월,일,시]
 * @returns {object} 신살 결과
 */
function analyzeShinsals({ yearStemIdx, yearBranchIdx, dayStemIdx, dayBranchIdx, allBranchIdxs }) {
  const yeokma   = getYeokma(dayBranchIdx);
  const dohwa    = getDohwa(dayBranchIdx);
  const gongmang = getGongmang(yearStemIdx, yearBranchIdx);
  const samjae   = getSamjae(yearBranchIdx);

  // 역마·도화살이 사주 내 어느 지지에 존재하는지
  const yeokmaPresent = allBranchIdxs.filter((b) => b === yeokma);
  const dohwaPresent  = allBranchIdxs.filter((b) => b === dohwa);

  // 공망에 해당하는 지지 위치
  const gongmangPresent = allBranchIdxs
    .map((b, i) => ({ branchIdx: b, pos: ["년지","월지","일지","시지"][i] }))
    .filter(({ branchIdx }) => gongmang.includes(branchIdx));

  // 원진 쌍 탐색 (4주 지지 조합)
  const wonjinPairs = [];
  for (let i = 0; i < allBranchIdxs.length; i++) {
    for (let j = i + 1; j < allBranchIdxs.length; j++) {
      if (isWonjin(allBranchIdxs[i], allBranchIdxs[j])) {
        wonjinPairs.push([
          `${["년지","월지","일지","시지"][i]}(${BRANCHES[allBranchIdxs[i]]})`,
          `${["년지","월지","일지","시지"][j]}(${BRANCHES[allBranchIdxs[j]]})`,
        ]);
      }
    }
  }

  return {
    yeokma:   { branchIdx: yeokma,  branch: BRANCHES[yeokma]  ?? "-", presentCount: yeokmaPresent.length },
    dohwa:    { branchIdx: dohwa,   branch: BRANCHES[dohwa]   ?? "-", presentCount: dohwaPresent.length  },
    gongmang: { branchIdxs: gongmang, branches: gongmang.map((b) => BRANCHES[b]), presentPositions: gongmangPresent },
    samjae:   { branchIdxs: samjae,   branches: samjae.map((b) => BRANCHES[b]) },
    wonjin:   { pairs: wonjinPairs },
  };
}

module.exports = {
  STEMS,
  BRANCHES,
  STEM_ELEMENT,
  STEM_YINYANG,
  BRANCH_ELEMENT,
  JIJANGGAN,
  getJijanggan,
  getTenGod,
  getAllTenGods,
  getTwelvePhase,
  TWELVE_PHASES,
  getYeokma,
  getDohwa,
  isWonjin,
  getGongmang,
  getSamjae,
  analyzeShinsals,
};

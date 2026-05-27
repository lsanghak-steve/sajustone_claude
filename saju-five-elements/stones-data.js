/**
 * stones-data.js
 *
 * 오행별 천연석 카탈로그.
 * 각 원석은 stone 이미지, bracelet 이미지, 개별 구매 링크를 가집니다.
 *
 * 구매 링크 교체 방법:
 *   각 원석의 purchaseUrl 값을 네이버 스마트스토어 개별 상품 URL로 교체하세요.
 *   braceletUrl 이 null 이면 purchaseUrl 로 fallback됩니다.
 */

// 스마트스토어 기본 URL (개별 URL 미지정 시 fallback)
const DEFAULT_STORE_URL =
  "https://smartstore.naver.com/diachae/products/13198469969" +
  "?nl-ts-pid=jmTp0dqos5wssNkfsXR-078576" +
  "&NaPm=ct%3Dmpmpq3z3%7Cci%3DCnRsbQAAAZ5kn1orAH57Ng%2E%2E02" +
  "%7Ctr%3Dpmax%7Chk%3D0df335c9e0b65ba8a66532f86fe5aa785ab74218" +
  "%7Cnacn%3DeeGcHwAeCbYJF";

/**
 * 원석 데이터 정의
 *
 * 구조:
 * {
 *   element: 'wood' | 'fire' | 'earth' | 'metal' | 'water',
 *   title: string,          오행 섹션 제목
 *   tone: string,           색조 설명
 *   summary: string,        오행 요약 문구
 *   stones: [
 *     {
 *       key: string,        파일명 기반 영문 키 (고유 ID)
 *       name: string,       한글 이름
 *       color: string,      대표 색상 hex
 *       stoneImg: string,   원석 이미지 경로
 *       braceletImg: string 팔찌 이미지 경로
 *       purchaseUrl: string 원석/팔찌 구매 링크 (개별 상품 URL)
 *       braceletUrl: string 팔찌 전용 구매 링크 (null이면 purchaseUrl 사용)
 *       meaning: string,    설명 문구
 *     }
 *   ]
 * }
 */
const STONE_CATALOG = [
  // ── 목(木) ──────────────────────────────────────────────
  {
    element: "wood",
    title: "목(木) 기운 추천석",
    tone: "초록 계열",
    summary: "성장, 시작, 회복, 기획의 기운을 상징합니다.",
    stones: [
      {
        key: "GreenAventurine",
        name: "그린 어벤추린",
        color: "#3a9b6f",
        stoneImg:    "./assets/stone-gallery/GreenAventurine.png",
        braceletImg: "./assets/bracelet-gallery/GreenAventurine_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "행운과 성장의 에너지를 상징하는 초록빛 천연석입니다.",
      },
      {
        key: "Malachite",
        name: "말라카이트",
        color: "#1f7a4d",
        stoneImg:    "./assets/stone-gallery/Malachite.png",
        braceletImg: "./assets/bracelet-gallery/Malachite_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "정체된 흐름을 바꾸고 변화의 용기를 돕는 상징석입니다.",
      },
      {
        key: "Peridot",
        name: "페리도트",
        color: "#8abf45",
        stoneImg:    "./assets/stone-gallery/Peridot.png",
        braceletImg: "./assets/bracelet-gallery/Peridot_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "가벼운 활력과 긍정적인 회복감을 더하는 데 어울립니다.",
      },
    ],
  },

  // ── 화(火) ──────────────────────────────────────────────
  {
    element: "fire",
    title: "화(火) 기운 추천석",
    tone: "붉은 계열",
    summary: "표현, 열정, 활력, 자신감의 기운을 상징합니다.",
    stones: [
      {
        key: "Garnet",
        name: "가넷",
        color: "#8f1d2c",
        stoneImg:    "./assets/stone-gallery/Garnet.png",
        braceletImg: "./assets/bracelet-gallery/Garnet_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "집중력과 지속적인 열정을 상징하는 붉은 천연석입니다.",
      },
      {
        key: "Carnelian",
        name: "카넬리안",
        color: "#d85f2a",
        stoneImg:    "./assets/stone-gallery/Carnelian.png",
        braceletImg: "./assets/bracelet-gallery/Carnelian_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "표현력과 행동력을 깨우는 따뜻한 에너지의 상징석입니다.",
      },
      {
        key: "RedJasper",
        name: "레드 재스퍼",
        color: "#ad3f32",
        stoneImg:    "./assets/stone-gallery/RedJasper.png",
        braceletImg: "./assets/bracelet-gallery/RedJasper_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "흔들림 없는 활력과 실행력을 보완하는 데 어울립니다.",
      },
    ],
  },

  // ── 토(土) ──────────────────────────────────────────────
  {
    element: "earth",
    title: "토(土) 기운 추천석",
    tone: "노랑·갈색 계열",
    summary: "안정, 균형, 현실감, 신뢰의 기운을 상징합니다.",
    stones: [
      {
        key: "TigerEye",
        name: "타이거 아이",
        color: "#b4772f",
        stoneImg:    "./assets/stone-gallery/TigerEye.png",
        braceletImg: "./assets/bracelet-gallery/TigerEye_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "현실 감각과 중심을 잡는 힘을 상징하는 천연석입니다.",
      },
      {
        key: "Citrine",
        name: "시트린",
        color: "#e0ad32",
        stoneImg:    "./assets/stone-gallery/Citrine.png",
        braceletImg: "./assets/bracelet-gallery/Citrine_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "밝은 자신감과 결과를 만드는 감각을 보완하는 데 어울립니다.",
      },
      {
        key: "SmokyQuartz",
        name: "스모키 쿼츠",
        color: "#756050",
        stoneImg:    "./assets/stone-gallery/SmokyQuartz.png",
        braceletImg: "./assets/bracelet-gallery/SmokyQuartz_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "불안정한 마음을 가라앉히고 차분한 판단을 상징합니다.",
      },
    ],
  },

  // ── 금(金) ──────────────────────────────────────────────
  {
    element: "metal",
    title: "금(金) 기운 추천석",
    tone: "흰색·금속성 계열",
    summary: "정리, 결단, 집중, 보호의 기운을 상징합니다.",
    stones: [
      {
        key: "ClearQuartz",
        name: "클리어 쿼츠",
        color: "#d9dde0",
        stoneImg:    "./assets/stone-gallery/ClearQuartz.png",
        braceletImg: "./assets/bracelet-gallery/ClearQuartz_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "생각을 맑게 정리하고 방향성을 세우는 상징석입니다.",
      },
      {
        key: "Hematite",
        name: "헤마타이트",
        color: "#4d5356",
        stoneImg:    "./assets/stone-gallery/Hematite.png",
        braceletImg: "./assets/bracelet-gallery/Hematite_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "흐트러진 에너지를 모으고 단단한 집중을 돕는 이미지가 있습니다.",
      },
      {
        key: "WhiteHowlite",
        name: "화이트 하울라이트",
        color: "#f0eee8",
        stoneImg:    "./assets/stone-gallery/WhiteHowlite.png",
        braceletImg: "./assets/bracelet-gallery/WhiteHowlite_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "차분함과 절제, 감정 정리를 상징하는 흰색 계열 천연석입니다.",
      },
    ],
  },

  // ── 수(水) ──────────────────────────────────────────────
  {
    element: "water",
    title: "수(水) 기운 추천석",
    tone: "파랑·검정 계열",
    summary: "지혜, 유연함, 감정 정화, 휴식의 기운을 상징합니다.",
    stones: [
      {
        key: "Aquamarine",
        name: "아쿠아마린",
        color: "#7fbfd1",
        stoneImg:    "./assets/stone-gallery/Aquamarine.png",
        braceletImg: "./assets/bracelet-gallery/Aquamarine_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "부드러운 소통과 감정의 흐름을 상징하는 파란 천연석입니다.",
      },
      {
        key: "LapisLazuli",
        name: "라피스 라줄리",
        color: "#22468a",
        stoneImg:    "./assets/stone-gallery/LapisLazuli.png",
        braceletImg: "./assets/bracelet-gallery/LapisLazuli_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "깊은 통찰력과 지혜를 상징하는 심청색 천연석입니다.",
      },
      {
        key: "BlackObsidian",
        name: "블랙 옵시디언",
        color: "#1b1b1d",
        stoneImg:    "./assets/stone-gallery/BlackObsidian.png",
        braceletImg: "./assets/bracelet-gallery/BlackObsidian_bra.png",
        purchaseUrl: DEFAULT_STORE_URL, // TODO: 개별 상품 URL로 교체
        braceletUrl: null,
        meaning: "복잡한 마음을 비우고 보호의 이미지를 더하는 데 어울립니다.",
      },
    ],
  },
];

// key → stone 빠른 조회용 맵
const STONE_MAP = Object.fromEntries(
  STONE_CATALOG.flatMap((cat) =>
    cat.stones.map((s) => [s.key, { ...s, element: cat.element }])
  )
);

// element → catalog entry 맵
const CATALOG_BY_ELEMENT = Object.fromEntries(
  STONE_CATALOG.map((cat) => [cat.element, cat])
);

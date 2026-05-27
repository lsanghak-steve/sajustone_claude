"use strict";
const engine = require("./index");

// 테스트 케이스 1: 1979-08-15 남자 (양력, 시간 모름)
const r1 = engine.calculate({ birthISO: "1979-08-15T00:00:00Z", gender: "남", unknownTime: true });

console.log("=== 사주 4주 ===");
console.log("년주:", r1.year.stem   + r1.year.branch,
  r1.year.corrected ? "(입춘 전→전년도)" : "");
console.log("월주:", r1.month.stem  + r1.month.branch,
  `(${r1.month.termName} ${r1.month.termDate.toISOString().slice(0,10)} 이후)`);
console.log("일주:", r1.day.stem    + r1.day.branch);
console.log("시주:", r1.hour ? r1.hour.stem + r1.hour.branch : "모름");

console.log("\n=== 오행 점수 ===");
console.log(r1.elementScore);

console.log("\n=== 십성 ===");
r1.tenGods.forEach((t) =>
  console.log(`  ${t.position}: 천간=${t.stemTenGod}, 지지(정기)=${t.branchTenGod}`)
);

console.log("\n=== 12운성 ===");
r1.twelvePhases.forEach((p, i) => {
  const labels = ["년주","월주","일주"];
  console.log(`  ${labels[i] ?? i+"주"}: ${p.phase}`);
});

console.log("\n=== 지장간 ===");
r1.jijanggan.forEach((j) =>
  console.log(`  ${j.branch}: ${j.contents.map((c) => `${c.label}=${c.stem}`).join(", ")}`)
);

console.log("\n=== 대운 ===");
console.log(`  방향: ${r1.daewoon.forward ? "순행" : "역행"}`);
console.log(`  기준절기: ${r1.daewoon.refTermName} (${r1.daewoon.refTermDate.toISOString().slice(0,10)})`);
console.log(`  거리: ${r1.daewoon.daysDiff.toFixed(2)}일 → 대운시작 ${r1.daewoon.startAge.years}세 ${r1.daewoon.startAge.months}개월 ${r1.daewoon.startAge.days}일`);
r1.daewoon.cycles.slice(0, 5).forEach((c) =>
  console.log(`  ${c.no}대운(${c.startAge}세~): ${c.stem}${c.branch}`)
);

console.log("\n=== 신살 ===");
console.log("  역마살 지지:", r1.shinsals.yeokma.branch, `(사주 내 ${r1.shinsals.yeokma.presentCount}개)`);
console.log("  도화살 지지:", r1.shinsals.dohwa.branch,  `(사주 내 ${r1.shinsals.dohwa.presentCount}개)`);
console.log("  공망:", r1.shinsals.gongmang.branches.join("·"),
  r1.shinsals.gongmang.presentPositions.length ? `→ ${r1.shinsals.gongmang.presentPositions.map(p=>p.pos).join(",")} 공망` : "(사주 내 없음)");
console.log("  삼재 년지:", r1.shinsals.samjae.branches.join("·") || "없음");
console.log("  원진:", r1.shinsals.wonjin.pairs.length
  ? r1.shinsals.wonjin.pairs.map((p) => p.join("-")).join(", ")
  : "없음");

// 테스트 케이스 2: 시주 포함
const r2 = engine.calculate({ birthISO: "1979-08-15T06:00:00Z", gender: "남", unknownTime: false });
console.log("\n=== 시주 포함 (KST 15시) ===");
console.log("시주:", r2.hour.stem + r2.hour.branch);

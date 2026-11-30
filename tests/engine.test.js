// 엔진 시험: node tests/engine.test.js (설치할 것 없음)
// ① 의결서 값으로 replay가 최종 과징금을 원 단위까지 재현 ② 부과기준율이 고른 고시 판 구간 안인가 ③ 판 고르기 ④ 범위 계산 ⑤ 감면·한도·경고
const fs = require("fs");
const path = require("path");
const E = require("../src/engine.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "data.json"), "utf8"));
let ok = 0, fail = 0;
function check(name, cond, detail) { (cond ? ok++ : fail++); console.log(`${cond ? "통과" : "실패"}  ${name}  ${detail || ""}`); }

// ① 재현: 산정기준 × (1+1차%) × (1+가중%−감경%) × (1−부과 단계 감액%), 1백만원 미만 버림
const pct = (t) => (String(t || "").match(/(\d+(?:\.\d+)?)%/g) || []).map((x) => parseFloat(x)).reduce((a, b) => a + b, 0);
let same = 0, tried = 0;
const diff = [];
for (const c of data.cases) {
  if (typeof c.base !== "number" || typeof c.final !== "number") continue;
  const t1 = c.a1, t2 = c.a2, t3 = c.a3;
  if ((t1 + t2 + t3).includes("[") || t3.includes("(비율 없음)") || t3.includes("면제") || c.a12 || !/^(의결서에 기재 없음|기재 없음)/.test(c.lenText)) continue;
  tried++;
  const plus = (t2.match(/가중 (\d+(?:\.\d+)?)%/g) || []).map((x) => parseFloat(x.slice(3))).reduce((a, b) => a + b, 0);
  const minus = (t2.match(/감경 (\d+(?:\.\d+)?)%/g) || []).map((x) => parseFloat(x.slice(3))).reduce((a, b) => a + b, 0);
  if (E.replay(c.base, t1 === "없음" ? 0 : pct(t1), plus, minus, t3 === "없음" ? 0 : pct(t3)) === c.final) same++;
  else diff.push(c.no);
}
check("의결서 값으로 최종 과징금 원 단위 재현", same === 350 && tried === 353, `${same}/${tried}, 다른 행 ${[...new Set(diff)].join(" ")}`);

// ② 부과기준율 구간: 위반 종료일로 고른 판(2024-21은 2021-50과 비율 같음)의 해당 중대성 구간 안인가
const SEV = { "매우 중대한 위반행위": "매우 중대", "중대한 위반행위": "중대", "중대성이 약한 위반행위": "약함" };
const ver = (end) => !end ? null : end >= "2026-04-30" ? "2026-3" : end >= "2021-12-30" ? "2021-50" : "2017-21";
let inside = 0, outside = 0;
for (const c of data.cases) {
  if (!c.rate || !c.sev) continue;
  const v = ver(c.end);
  if (!v) continue;
  const sevs = c.sev.split(",").map((s) => SEV[s.trim()]).filter(Boolean);
  const rates = (c.rate.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  if (!sevs.length || !rates.length) continue;
  const bands = data.rules[v === "2021-50" ? "2021-50" : v]["부과기준율"];
  const okRow = rates.every((x) => sevs.some((s) => bands.some((b) => b[4] === s && b[2] <= x && x <= b[3])));
  okRow ? inside++ : outside++;
}
check("부과기준율이 고시 구간 안(밖은 공정위 '종합 고려' 재량 등)", inside === 366 && outside === 35, `안 ${inside}, 밖 ${outside}`);

// ③ 판 고르기(경과규정)
check("판: 종료 2026-05-10 → 2026-3", E.pickVersion("2026-05-10", "2026-11-01") === "2026-3");
check("판: 계속 중(빈 값) → 2026-3", E.pickVersion("", "2026-11-01") === "2026-3");
check("판: 종료 2023-03-01, 심의 2025 → 2024-21", E.pickVersion("2023-03-01", "2025-06-01") === "2024-21");
check("판: 종료 2023-03-01, 심의 2023-09 → 2021-50", E.pickVersion("2023-03-01", "2023-09-01") === "2021-50");
check("판: 종료 2019-12-31 → 2017-21", E.pickVersion("2019-12-31", "2025-06-01") === "2017-21");

// ③ 범위: 2026-3, 중대, 관련매출액 100억, 조사·심의협조 감경
let o = E.compute(data, { end: "", hearing: "2026-12-01", sales: 10e9, sev: "중대", minus: ["조사·심의협조(자료 제출 등 적극 협조하고 심리 종결까지 인정, 계속 중이면 중지)"] });
check("2026-3 중대 100억: 산정기준 15~18억", Math.round(o.steps[0].lo) === 1.5e9 && Math.round(o.steps[0].hi) === 1.8e9, `${o.steps[0].lo}~${o.steps[0].hi}`);
check("2026-3 조사·심의협조 0~10% 감경 → 최종 13.5~18억", o.final.lo === 1.35e9 && o.final.hi === 1.8e9, `${o.final.lo}~${o.final.hi}`);
// 2024-21 같은 조건: 3~10.5%, 조사 10 + 심의 10
o = E.compute(data, { end: "2023-12-31", hearing: "2025-03-01", sales: 10e9, sev: "중대", minus: ["조사협력(조사 단계 자료 제출 등)", "심의협력(심의 협조·심리 종결까지 인정)"] });
check("2024-21 중대 100억: 판·산정기준 3~10.5억", o.version === "2024-21" && Math.round(o.steps[0].lo) === 3e8 && Math.round(o.steps[0].hi) === 1.05e9, `${o.version} ${o.steps[0].lo}~${o.steps[0].hi}`);
check("2024-21 감경 0~20% → 최종 2.4~10.5억", o.final.lo === 2.4e8 && o.final.hi === 1.05e9, `${o.final.lo}~${o.final.hi}`);
// 점수로 구간
o = E.compute(data, { end: "2023-12-31", hearing: "2025-03-01", sales: 10e9, score: 2.3 });
check("2024-21 점수 2.3 → 10.5~15%", o.band.lo === 10.5 && o.band.hi === 15, `${o.band.lo}~${o.band.hi}`);
// ④ 감면·경고
o = E.compute(data, { end: "", hearing: "2026-12-01", sales: 10e9, sev: "매우 중대", leniency: 1, minus: ["조사·심의협조(자료 제출 등 적극 협조하고 심리 종결까지 인정, 계속 중이면 중지)"] });
check("1순위 감면: 0원, 조사협조 감경은 빠졌다는 경고", o.final.hi === 0 && o.warnings.some((w) => w.includes("감면 대상")), o.warnings.join(" / "));
o = E.compute(data, { end: "", hearing: "2026-12-01", sales: 5e9, sev: "매우 중대", repeat: 4 });
check("한도: 매우 중대+전력 4회 → 관련매출액 20% 한도", o.final.hi === 1e9 && o.warnings.some((w) => w.includes("법정 한도")), `${o.final.lo}~${o.final.hi}`);
o = E.compute(data, { end: "", hearing: "2026-12-01", sales: 10e9, sev: "중대", minus: ["조사협력(조사 단계 자료 제출 등)"] });
check("2026-3에 없는 감경을 고르면 경고", o.warnings.some((w) => w.includes("없음")), o.warnings.join(" / "));

// ⑥ 규칙표 원문 대조(2026-11-30, 별도 검증자)에서 고친 것
const near = (a, b) => Math.abs(a - b) < 1;
o = E.compute(data, { end: "2017-06-30", hearing: "2025-01-01", sales: 10e9, sev: "중대", periodApplies: true, years: 1.5, repeat: 1 });
check("2017-11-30 전 종료 → 1차 조정은 2016-22(기간 10% 고정 + 3년 2회·3점 20% 이내)", o.version === "2017-21" && o.firstAdj["조항"].includes("2016-22") && near(o.steps[1].lo, 3.3e8) && near(o.steps[1].hi, 9.1e8), `${o.steps[1].lo}~${o.steps[1].hi}`);
o = E.compute(data, { end: "2018-06-30", hearing: "2025-01-01", sales: 10e9, sev: "중대", periodApplies: true, years: 1.5, repeat: 1 });
check("2017-11-30 뒤 종료 → 1차 조정은 2017-21(10~20% + 10~20%)", near(o.steps[1].lo, 3.6e8) && near(o.steps[1].hi, 9.8e8), `${o.steps[1].lo}~${o.steps[1].hi}`);
o = E.compute(data, { end: "2019-12-31", hearing: "2025-01-01", sales: 10e9, sev: "중대", minus: ["약식심의 결과 수락"] });
check("2021-50 부칙 단서: 종전 위반행위에도 약식심의 수락 감경", !o.warnings.some((w) => w.includes("없음")) && o.steps[2].how.includes("약식"), o.warnings.join(" / "));
o = E.compute(data, { end: "2023-03-01", hearing: "2023-09-01", sales: 10e9, sev: "중대", minus: ["약식심의 결과 수락"] });
check("약식심의 수락은 심의협력으로도 보아 0~20%(2021-50)", o.version === "2021-50" && o.final.lo === 2.4e8 && o.final.hi === 1.05e9, `${o.final.lo}~${o.final.hi}`);
o = E.compute(data, { end: "2023-03-01", hearing: "2023-09-01", sales: 10e9, sev: "중대", minus: ["약식심의 결과 수락"], leniency: 2 });
check("감면 대상이면 심의협력분은 빠지고 약식 10%만, 1백만원 버린 뒤 50%", o.final.lo === 1.35e8, `${o.final.lo}`);
const self = data.rules["2021-50"]["2차조정"]["감경"].filter((x) => x["사유"].startsWith("자진시정")).map((x) => x["사유"]);
o = E.compute(data, { end: "2023-03-01", hearing: "2023-09-01", sales: 10e9, sev: "중대", minus: self });
check("자진시정 가)·나)·다)는 하나만(가장 높은 20~30%)", near(o.steps[3].lo, 2.1e8) && near(o.steps[3].hi, 8.4e8) && o.warnings.some((w) => w.includes("하나만")), `${o.steps[3].lo}~${o.steps[3].hi}`);
o = E.compute(data, { end: "2023-12-31", hearing: "2025-03-01", sales: 10e9, sev: "중대", minus: ["CP로 조사개시 전 위반행위를 탐지·중단했음을 입증(CP 감경에 더함)"] });
check("CP 추가 5%는 CP 감경 없이 안 됨", near(o.steps[2].lo, o.steps[1].lo) && o.warnings.some((w) => w.includes("CP 감경과 함께")), o.warnings.join(" / "));
o = E.compute(data, { end: "2023-12-31", hearing: "2025-03-01", sales: 10e9, sev: "중대", minus: ["CP 모범 운영 AA", "CP로 조사개시 전 위반행위를 탐지·중단했음을 입증(CP 감경에 더함)"] });
check("CP AA + 추가 = 0~15%, 요건 경고", near(o.steps[2].lo, 3e8 * 0.85) && o.warnings.some((w) => w.includes("유효기간 내 1회")), `${o.steps[2].lo}`);
o = E.compute(data, { end: "2019-12-31", hearing: "2025-01-01", sales: 10e9, sev: "중대", leniency: 2, minus: ["조사협력(심리 종결 전 새로 인정·추가 자료)"] });
check("2017-21 조사협력(나)는 감면 대상에도 적용", !o.warnings.some((w) => w.includes("감면 대상")) && o.steps[2].how.includes("조사협력"), o.warnings.join(" / "));
o = E.compute(data, { end: "2019-12-31", hearing: "2025-01-01", sales: 10e9, sev: "중대", cuts: ["시장·경제여건, 위반 효과 등(불가피 시, 모두 합쳐)"] });
check("2017-21 시장·경제여건 등은 10% 이내", near(o.steps[3].lo, 3e8 * 0.9), `${o.steps[3].lo}`);
o = E.compute(data, { end: "", hearing: "2026-12-01", sales: 10e9, sev: "중대", rate: "12.354", leniency: 2 });
check("1백만원 미만을 먼저 버리고 감면: 12.354억 → 12.35억 → 6.175억", o.final.lo === 617500000 && o.final.hi === 617500000, `${o.final.lo}`);
check("2024-21 가벼운 과실 조항 표기 IV.3.다.5)", data.rules["2024-21"]["2차조정"]["감경"].find((x) => x["사유"] === "가벼운 과실이 명백")["조항"] === "IV.3.다.5)");
o = E.compute(data, { end: "2019-12-31", hearing: "2025-01-01", sales: 10e9, sev: "중대", role: "" , bid: { role: "들러리", n: 2 } });
check("2017-21 판 조항 표기(입찰 감액 IV.1.다.(1)(마))", o.steps[1].clause === "IV.1.다.(1)(마)", o.steps[1].clause);
console.log(`\n${ok}/${ok + fail} 통과`);
process.exit(fail ? 1 : 0);

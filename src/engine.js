// 과징금 계산 엔진(부당한 공동행위, 정률). 화면(HTML)과 시험(node)이 같이 쓴다.
// 규칙은 data.json의 rules(고시 판별). 단계: 산정기준 → 1차 조정 → 2차 조정 → 부과과징금 → 법정한도 → 1백만원 미만 버림(부과과징금 확정)
// → 자진신고 감면(확정된 부과과징금에서, 고시 IV.4.바 → IV.5 순서).
// 범위 = [가장 낮게, 가장 높게]. 감경은 '이내'면 0~상한, '이상~이내'면 하한~상한. 가중도 같음.
// 규칙 항목: '그룹'이 같으면 하나만(가장 높은 것), '포함'은 그 감경사유에도 해당하는 것으로 보는 항목(약식심의 수락 → 협조 감경),
// '필요그룹'은 그 그룹 항목이 있어야 하는 추가 감경(CP 추가 5%), '감면자제외'는 자진신고 감면 대상이면 적용 안 함.
(function (root) {
  "use strict";
  const MAN = 1000000;

  function pickVersion(end, hearing) {
    // end: 위반 종료일 'YYYY-MM-DD'(빈 값 = 아직 계속 중), hearing: 심의(의결) 예정일
    if (!end || end >= "2026-04-30") return "2026-3";
    if (end >= "2021-12-30") return (hearing || "9999") >= "2024-08-28" ? "2024-21" : "2021-50";
    return "2017-21";
  }

  function firstAdj(data, v, end) {
    // 2017-21 부칙 ③ 단서: 1차 조정(IV.2) 개정규정은 2017-11-30 후 종료된 위반행위부터 → 그 전 종료는 2016-22 IV.2
    const R = data.rules[v];
    if (v === "2017-21" && end && end < "2017-11-30" && R["1차조정_2016-22"]) return R["1차조정_2016-22"];
    return R["1차조정"];
  }

  function pickItems(list, names, leniency, W) {
    // 고른 이름 → 적용할 항목(포함·감면자제외·그룹·필요그룹 처리)
    let items = [];
    for (const name of names || []) {
      const it = list.find((x) => x["사유"] === name);
      if (it) items.push(it); else W.push(`이 고시 판에는 '${name}' 항목이 없음`);
    }
    for (const it of items.slice()) {
      if (!it["포함"]) continue;
      const t = list.find((x) => x["사유"] === it["포함"]);
      if (t && !items.includes(t)) { items.push(t); W.push(`'${it["사유"]}'는 '${t["사유"]}'에도 해당하는 것으로 보아 함께 계산(${it["조항"]})`); }
    }
    items = items.filter((it) => {
      if (it["감면자제외"] && (leniency === 1 || leniency === 2)) { W.push(`자진신고 감면 대상은 '${it["사유"]}' 감경 안 함(${it["조항"]})`); return false; }
      return true;
    });
    const groups = {};
    for (const it of items) if (it["그룹"]) (groups[it["그룹"]] = groups[it["그룹"]] || []).push(it);
    for (const [g, arr] of Object.entries(groups)) {
      if (arr.length < 2) continue;
      const keep = arr.slice().sort((a, b) => b["비율"][1] - a["비율"][1])[0];
      items = items.filter((it) => it["그룹"] !== g || it === keep);
      W.push(`'${g}' 항목은 하나만 적용: ${keep["사유"]} (나머지 ${arr.length - 1}개는 뺌)`);
    }
    items = items.filter((it) => {
      if (it["필요그룹"] && !items.some((x) => x["그룹"] === it["필요그룹"])) { W.push(`'${it["사유"]}'는 ${it["필요그룹"]} 감경과 함께일 때만 적용`); return false; }
      return true;
    });
    for (const it of items) if (it["추가조건"]) W.push(`${it["사유"]}: ${it["추가조건"]}`);
    return items;
  }

  function rateBand(rules, sev, score) {
    const bands = rules["부과기준율"]; // [점수 이상, 점수 미만, 율 이상, 율 미만(맨 위는 이하), 이름]
    if (score !== null && score !== undefined && score !== "") {
      const s = Number(score);
      for (const b of bands) {
        if ((b[0] === null || s >= b[0]) && (b[1] === null || s < b[1])) return { lo: b[2], hi: b[3], name: b[4], by: "점수" };
      }
    }
    const hit = bands.filter((b) => b[4] === sev);
    if (!hit.length) return null;
    return { lo: Math.min(...hit.map((b) => b[2])), hi: Math.max(...hit.map((b) => b[3])), name: sev, by: "중대성" };
  }

  function periodPct(r1, years) {
    for (const p of r1["기간"]) {
      if (years > p["초과년"] && (p["이하년"] === null || years <= p["이하년"])) return [p["비율"][0], p["비율"][1]];
    }
    return [0, 0];
  }

  function bidCut(bid) {
    // 입찰담합 산정기준 감액 상한(%): 고시 IV.1.라.1)다)
    if (!bid || bid.role === "낙찰" || !bid.role) return 0;
    if (bid.role === "들러리") {
      const n = Math.max(1, Number(bid.n) || 1);
      return n <= 4 ? 50 : ((n - 2) / n) * 100;
    }
    if (bid.role === "공동수급체") {
      const s = Number(bid.share) || 0;
      return s >= 70 ? 10 : s >= 30 ? 30 : 50;
    }
    return 0;
  }

  function compute(data, inp) {
    const v = inp.version || pickVersion(inp.end, inp.hearing);
    const R = data.rules[v];
    const C = R["조항표"] || {};
    const W = [];
    const steps = [];
    const S = Number(inp.sales) || 0;

    // 1. 산정기준
    const band = rateBand(R, inp.sev, inp.score);
    if (!band) return { error: "중대성(또는 세부평가 점수)을 고르세요." };
    let rLo = band.lo, rHi = band.hi;
    if (inp.rate !== undefined && inp.rate !== null && inp.rate !== "") { rLo = rHi = Number(inp.rate); }
    let bLo = S * rLo / 100, bHi = S * rHi / 100;
    steps.push({ step: "산정기준", lo: bLo, hi: bHi, how: `관련매출액 × 부과기준율 ${fmtPct(rLo, rHi)} (${band.name}${band.by === "점수" ? `, 점수 ${inp.score}` : ""})`, clause: C["산정기준"] });
    const cut = bidCut(inp.bid);
    if (cut > 0) {
      bLo = bLo * (1 - cut / 100);
      steps.push({ step: "입찰담합 감액", lo: bLo, hi: bHi, how: `${inp.bid.role} — 산정기준 ${cut.toFixed(1).replace(/\.0$/, "")}% 범위 안에서 감액 가능(감액 안 하면 그대로)`, clause: C["입찰감액"] });
    }

    // 2. 1차 조정
    const r1 = firstAdj(data, v, inp.end);
    let p1lo = 0, p1hi = 0;
    const notes1 = [];
    if (inp.periodApplies && inp.years) {
      const [a, b] = periodPct(r1, Number(inp.years));
      p1lo += a; p1hi += b; notes1.push(`위반기간 ${inp.years}년 ${fmtPct(a, b)}`);
    }
    if (inp.repeat && inp.repeat > 0) {
      const t = r1["횟수"][inp.repeat - 1];
      if (t) { p1lo += t["비율"][0]; p1hi += t["비율"][1]; notes1.push(`위반 전력(${t["조건"]}) ${fmtPct(t["비율"][0], t["비율"][1])}`); }
      else W.push("고른 위반 전력 단계가 이 판의 1차 조정에 없음");
    }
    if (inp.repeatCartel10 && v === "2026-3") { p1hi = Math.max(p1hi, 100); notes1.push("10년 내 담합 과징금 뒤 재위반: 100%까지"); }
    p1lo = Math.min(p1lo, r1["합계상한"]); p1hi = Math.min(p1hi, r1["합계상한"]);
    const c1Lo = bLo * (1 + p1lo / 100), c1Hi = bHi * (1 + p1hi / 100);
    steps.push({ step: "1차 조정", lo: c1Lo, hi: c1Hi, how: notes1.length ? notes1.join(", ") + ` → 합 ${fmtPct(p1lo, p1hi)}(한도 ${r1["합계상한"]}%)` : "가중 없음(위반기간이 관련매출액에 이미 반영된 경우 기간 가중 안 함)", clause: r1["조항"] || "IV.2" });

    // 3. 2차 조정
    const r2 = R["2차조정"];
    let gLo = 0, gHi = 0, dLo = 0, dHi = 0;
    const notes2 = [];
    for (const it of pickItems(r2["가중"], inp.plus, inp.leniency, W)) {
      gLo += it["비율"][0]; gHi += it["비율"][1]; notes2.push(`+${it["사유"]} ${fmtPct(it["비율"][0], it["비율"][1])}`);
    }
    for (const it of pickItems(r2["감경"], inp.minus, inp.leniency, W)) {
      dLo += it["비율"][0]; dHi += it["비율"][1]; notes2.push(`−${it["사유"]} ${fmtPct(it["비율"][0], it["비율"][1])}`);
    }
    const cap2 = r2["가감합계상한"];
    const netLo = clamp(gLo - dHi, -cap2, cap2), netHi = clamp(gHi - dLo, -cap2, cap2);
    const c2Lo = c1Lo * (1 + netLo / 100), c2Hi = c1Hi * (1 + netHi / 100);
    steps.push({ step: "2차 조정", lo: c2Lo, hi: c2Hi, how: notes2.length ? notes2.join(", ") + ` → ${fmtSigned(netLo)}~${fmtSigned(netHi)}(한도 ±${cap2}%)` : "가중·감경 없음", clause: "IV.3" });

    // 4. 부과과징금
    let xLo = 0, xHi = 0;
    const notes3 = [];
    const r3 = R["부과과징금"]["감액"];
    for (const it of pickItems(r3, inp.cuts, inp.leniency, W)) {
      xLo += it["비율"][0]; xHi += it["비율"][1]; notes3.push(`−${it["사유"]} ${fmtPct(it["비율"][0], it["비율"][1])}`);
    }
    xHi = Math.min(xHi, 100);
    const c3Lo = c2Hi <= MAN && c2Lo <= MAN ? 0 : c2Lo * (1 - xHi / 100), c3Hi = c2Hi * (1 - xLo / 100);
    if (c2Lo <= MAN) W.push(`2차 조정된 산정기준이 1백만원 이하가 될 수 있음 → 과징금 면제 가능(${C["면제"]})`);
    steps.push({ step: "부과과징금", lo: c3Lo, hi: c3Hi, how: notes3.length ? notes3.join(", ") : "감액 없음", clause: "IV.4" });

    // 5. 법정한도
    const capPct = v === "2017-21" ? 10 : 20;
    let fLo = Math.min(c3Lo, S * capPct / 100), fHi = Math.min(c3Hi, S * capPct / 100);
    if (c3Hi > S * capPct / 100) W.push(`법정 한도(관련매출액의 ${capPct}%)에 걸림 → 한도액으로(${C["한도"]})`);
    // 6. 1백만원 미만 버림으로 부과과징금 확정
    fLo = floorMan(fLo); fHi = floorMan(fHi);
    // 7. 자진신고 감면(확정된 부과과징금에서)
    if (inp.leniency === 1) { fLo = 0; fHi = 0; steps.push({ step: "자진신고 감면", lo: 0, hi: 0, how: "1순위: 과징금 면제", clause: C["감면"] }); }
    else if (inp.leniency === 2) { fLo *= 0.5; fHi *= 0.5; steps.push({ step: "자진신고 감면", lo: fLo, hi: fHi, how: "2순위: 확정된 부과과징금의 100분의 50 감경", clause: C["감면"] }); }
    const out = { version: v, rules: R, firstAdj: r1, steps, final: { lo: fLo, hi: fHi }, warnings: W, band, capPct };
    return out;
  }

  // 의결서에 적힌 값으로 그대로 계산(검증용): 산정기준 × (1+1차%) × (1+가중%−감경%) × (1−부과감액%), 1백만원 미만 버림
  function replay(base, p1, plus2, minus2, cut3) {
    const s2 = base * (1 + p1 / 100) * (1 + clamp(plus2 - minus2, -50, 50) / 100) * (1 - cut3 / 100);
    return floorMan(s2);
  }

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function floorMan(x) { return Math.floor((x + 1e-6) / MAN) * MAN; }
  function fmtPct(a, b) { const f = (x) => (Math.round(x * 100) / 100).toString(); return a === b ? `${f(a)}%` : `${f(a)}~${f(b)}%`; }
  function fmtSigned(x) { return (x > 0 ? "+" : "") + (Math.round(x * 100) / 100) + "%"; }

  const api = { pickVersion, firstAdj, rateBand, compute, replay, bidCut, floorMan };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.PenaltyEngine = api;
})(this);

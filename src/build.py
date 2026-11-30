"""화면 만들기: src/engine.js + data/data.json을 한 HTML에 넣는다 → index.html (설치 없이 브라우저로 엶, GitHub Pages)

python3 src/build.py
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT / "index.html"
engine = (HERE / "engine.js").read_text(encoding="utf-8")
data = (ROOT / "data" / "data.json").read_text(encoding="utf-8")
meta = json.loads(data)

HTML = r"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>과징금 계산기 — 부당한 공동행위</title>
<style>
:root{--ink:#20394b;--muted:#76838b;--line:#dfe5e7;--accent:#217567;--accent-light:#eaf4ef;--warn:#a5601b;--warn-bg:#fdf5ea}
[hidden]{display:none!important}*{box-sizing:border-box}body{margin:0;font-family:"Malgun Gothic","맑은 고딕","Apple SD Gothic Neo",sans-serif;font-size:13px;color:var(--ink);background:#f6f8f7}
h1,h2,h3,p{margin:0}input,select{font:inherit;color:var(--ink);border:1px solid #d5dedf;border-radius:6px;background:#fff;padding:7px 9px;width:100%}
input:focus,select:focus{outline:none;border-color:#438d7f;box-shadow:0 0 0 3px #438d7f14}
header{background:#fff;border-bottom:1px solid var(--line);padding:16px 28px;display:flex;align-items:baseline;gap:16px;flex-wrap:wrap}
header h1{font-size:17px;letter-spacing:-.4px}header p{font-size:11px;color:var(--muted)}
.wrap{display:grid;grid-template-columns:minmax(320px,400px) 1fr;gap:18px;padding:18px 28px;align-items:start}
@media(max-width:900px){.wrap{grid-template-columns:1fr}}
.card{background:#fff;border:1px solid var(--line);border-radius:8px;padding:16px}
.card h2{font-size:13px;margin-bottom:10px}.sec{border-top:1px solid var(--line);padding-top:12px;margin-top:12px}
.sec:first-of-type{border-top:0;margin-top:0;padding-top:0}
label.f{display:block;font-size:12px;color:#4a5d69;margin:8px 0 4px}.row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.chk{display:flex;gap:7px;align-items:flex-start;margin:5px 0;font-size:12px;line-height:1.45}.chk input{width:auto;margin-top:2px}
.chk small{color:var(--muted);display:block}.hint{font-size:11px;color:var(--muted);margin-top:4px;line-height:1.5}
.ver{display:inline-block;background:var(--accent-light);color:var(--accent);border-radius:4px;padding:2px 7px;font-weight:700;font-size:12px}
.final{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:6px 0 12px}.final b{font-size:26px;letter-spacing:-.5px}
table{border-collapse:collapse;width:100%;font-size:12px}th,td{border-bottom:1px solid var(--line);padding:7px 6px;text-align:left;vertical-align:top}
th{color:#5a6b75;font-weight:600;background:#fafbfb}td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.warn{background:var(--warn-bg);color:var(--warn);border-radius:6px;padding:8px 10px;margin:8px 0;font-size:12px;line-height:1.5}
.note{font-size:11px;color:var(--muted);line-height:1.6}.bar{display:flex;align-items:center;gap:8px;margin:3px 0;font-size:12px}
.bar i{display:block;height:10px;background:#9cc9bd;border-radius:2px}.bar span{min-width:58px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:900px){.cols{grid-template-columns:1fr}}
a{color:var(--accent)}
</style></head><body>
<header><h1>과징금 계산기 — 부당한 공동행위</h1>
<p>「과징금부과 세부기준 등에 관한 고시」 단계대로 범위를 계산하고, 최근 3년 공동행위 의결 125건에서 실제로 어땠는지 함께 보여 줍니다. 검토용 참고 계산입니다. <a href="https://github.com/hyeokyun-kr/kftc-cartel-fine-calculator">소스·검증</a></p></header>
<div class="wrap">
<form class="card" id="f" onsubmit="return false">
 <div class="sec"><h2>적용 고시</h2>
  <div class="row"><div><label class="f">위반 종료일</label><input type="date" id="end"></div>
  <div><label class="f">심의(의결) 예정일</label><input type="date" id="hearing"></div></div>
  <div class="chk"><input type="checkbox" id="ongoing"><label for="ongoing">아직 계속 중(종료일 없음)</label></div>
  <p class="hint" id="verHint"></p></div>
 <div class="sec"><h2>산정기준</h2>
  <label class="f">관련매출액(원) <span id="salesK" class="note"></span></label><input id="sales" inputmode="numeric" placeholder="예: 10,000,000,000">
  <div class="row"><div><label class="f">중대성</label><select id="sev"><option value="매우 중대">매우 중대한 위반행위</option><option value="중대" selected>중대한 위반행위</option><option value="약함">중대성이 약한 위반행위</option></select></div>
  <div><label class="f">세부평가 점수(알면)</label><input id="score" inputmode="decimal" placeholder="예: 2.3"></div></div>
  <label class="f">부과기준율 직접 넣기(%, 비우면 범위)</label><input id="rate" inputmode="decimal">
  <label class="f">입찰담합 역할</label><select id="role"><option value="">해당 없음(입찰담합 아님)</option><option>낙찰</option><option>들러리</option><option>공동수급체</option></select>
  <div class="row" id="bidMore" hidden><div><label class="f">들러리 사업자 수</label><input id="bidN" inputmode="numeric" value="2"></div><div><label class="f">공동수급체 지분율(%)</label><input id="bidShare" inputmode="decimal"></div></div></div>
 <div class="sec"><h2>1차 조정</h2>
  <div class="chk"><input type="checkbox" id="periodApplies"><label for="periodApplies">위반기간 가중 적용<small>관련매출액이 위반기간 전체 매출이면 기간이 이미 반영돼 가중하지 않습니다(최근 3년 의결 피심인 824행 중 기간 가중 0건).</small></label></div>
  <div class="row"><div><label class="f">위반기간(년)</label><input id="years" inputmode="decimal"></div>
  <div><label class="f">위반 전력</label><select id="repeat"></select></div></div>
  <p class="hint" id="adj1Hint"></p>
  <div class="chk" id="rc10wrap"><input type="checkbox" id="repeatCartel10"><label for="repeatCartel10">과거 10년 내 담합 과징금 뒤 다시 담합(2026-3: 100%까지)</label></div></div>
 <div class="sec"><h2>2차 조정</h2><div id="plusBox"></div><div id="minusBox"></div></div>
 <div class="sec"><h2>부과과징금 결정</h2><div id="cutBox"></div></div>
 <div class="sec"><h2>자진신고 감면</h2><select id="len"><option value="0">해당 없음</option><option value="1">1순위(면제)</option><option value="2">2순위(50% 감경)</option></select></div>
</form>
<div>
 <div class="card"><h2>결과 <span class="ver" id="ver"></span></h2>
  <div class="final"><b id="fin">—</b><span class="note" id="finWon"></span></div>
  <p class="note" id="typical"></p>
  <div id="warns"></div>
  <table><thead><tr><th>단계</th><th class="n">낮게</th><th class="n">높게</th><th>어떻게</th><th>근거</th></tr></thead><tbody id="steps"></tbody></table>
  <p class="note" style="margin-top:10px">감경은 '이내'면 0%부터 상한까지, '이상 ~ 이내'면 하한부터 상한까지로 계산합니다. 중대성 판단·감경 인정 여부·비율은 공정위 재량이라, 실제 의결에서는 고시 구간 밖 부과기준율도 나옵니다(최근 3년 의결 중 7건: 예 의결2023-229 3%, 의결2026-010 1%). 정액과징금(관련매출액 산정 곤란), 여러 위반행위 합산, 외국환 환산은 아직 지원하지 않습니다. 규칙표는 고시 원문과 대조했지만 법정 한도·자진신고 감면율은 법·시행령 원문과 대조하지 않았습니다.</p></div>
 <div class="card" style="margin-top:16px"><h2>최근 3년 의결에서는</h2>
  <div class="cols"><div><h3 style="font-size:12px;margin-bottom:6px" id="rdTitle"></h3><div id="rd"></div></div>
  <div><h3 style="font-size:12px;margin-bottom:6px">조정 단계별로 실제 쓰인 비율(피심인 행 수)</h3><div id="ad"></div></div></div>
  <h3 style="font-size:12px;margin:14px 0 6px">비슷한 사건(같은 고시 판·중대성, 관련매출액 1/3~3배)</h3>
  <table><thead><tr><th>의결</th><th>회사</th><th class="n">관련매출액</th><th>부과기준율</th><th>2차·부과 단계</th><th class="n">최종 과징금</th></tr></thead><tbody id="similar"></tbody></table>
  <p class="note" style="margin-top:8px">범위: __SCOPE__. 데이터 만든 때 __BUILT__. 사건마다 공정위 원문 링크가 있습니다. 인용 전에 의결서를 확인하세요.</p></div>
</div></div>
<script>__ENGINE__</script>
<script>
const DATA = __DATA__;
const $ = (id) => document.getElementById(id);
const won = (x) => Math.round(x).toLocaleString("ko-KR");
const eok = (x) => { const v = x / 1e8; return (v >= 100 ? Math.round(v).toLocaleString("ko-KR") : (Math.round(v * 100) / 100).toLocaleString("ko-KR")) + "억원"; };
const num = (s) => Number(String(s || "").replace(/[^0-9.]/g, "")) || 0;
const today = new Date().toISOString().slice(0, 10);
$("hearing").value = today;
let picked = { plus: new Set(), minus: new Set(), cuts: new Set() };

function boxes(id, list, kind, title) {
  const el = $(id);
  el.innerHTML = (title ? `<label class="f">${title}</label>` : "") + list.map((it, i) => {
    const r = it["비율"]; const rng = r[0] === r[1] ? `${r[0]}%` : (r[0] ? `${r[0]}~${r[1]}%` : `${r[1]}% 이내`);
    const extra = [it["그룹"] ? `'${it["그룹"]}' 중 하나만` : "", it["필요그룹"] ? `${it["필요그룹"]} 감경과 함께` : "", it["추가"], it["추가조건"], it["감면자제외"] ? "자진신고 감면 대상은 제외" : ""].filter(Boolean).join(" · ");
    return `<div class="chk"><input type="checkbox" id="${kind}${i}" data-k="${kind}" data-n="${it["사유"]}" data-g="${it["그룹"] || ""}" ${picked[kind].has(it["사유"]) ? "checked" : ""}><label for="${kind}${i}">${it["사유"]} <b>${rng}</b><small>${it["조항"] || ""}${extra ? " · " + extra : ""}</small></label></div>`;
  }).join("");
}

function endDate() { return $("ongoing").checked ? "" : $("end").value; }
function version() { return PenaltyEngine.pickVersion(endDate(), $("hearing").value); }

function render() {
  const v = version(); const R = DATA.rules[v];
  $("ver").textContent = `고시 ${v}`;
  $("verHint").textContent = `→ 「과징금부과 세부기준 등에 관한 고시」 ${v} (시행 ${R["시행"]}) 적용. 기준: 위반 종료일 2026-04-30 이후·계속 중 → 2026-3, 2021-12-30~2026-04-29 → 2021-50(심의 2024-08-28 이후면 2024-21), 그 전 → 2017-21(2017-11-30 전 종료면 1차 조정은 2016-22). 약식심의 수락 감경은 종료 시점과 상관없이 적용(2021-50 부칙).`;
  $("rc10wrap").hidden = v !== "2026-3";
  const r1 = PenaltyEngine.firstAdj(DATA, v, endDate());
  const prev = $("repeat").value;
  $("repeat").innerHTML = `<option value="0">없음</option>` + r1["횟수"].map((t, i) => `<option value="${i + 1}">${t["조건"]}</option>`).join("");
  if (prev && Number(prev) <= r1["횟수"].length) $("repeat").value = prev;
  $("adj1Hint").textContent = `1차 조정 규칙: ${r1["조항"]}`;
  boxes("plusBox", R["2차조정"]["가중"], "plus", "가중");
  boxes("minusBox", R["2차조정"]["감경"], "minus", "감경");
  boxes("cutBox", R["부과과징금"]["감액"], "cuts", "");
  document.querySelectorAll("input[data-k]").forEach((c) => c.onchange = () => {
    const s = picked[c.dataset.k];
    if (c.checked && c.dataset.g) document.querySelectorAll(`input[data-k="${c.dataset.k}"][data-g="${c.dataset.g}"]`).forEach((o) => { if (o !== c && o.checked) { o.checked = false; s.delete(o.dataset.n); } });
    c.checked ? s.add(c.dataset.n) : s.delete(c.dataset.n); calc(); });
  calc();
}

function calc() {
  const v = version();
  const sales = num($("sales").value);
  $("salesK").textContent = sales ? `= ${eok(sales)}` : "";
  $("bidMore").hidden = !["들러리", "공동수급체"].includes($("role").value);
  const inp = { version: v, sales, sev: $("sev").value, score: $("score").value.trim() === "" ? null : $("score").value, rate: $("rate").value.trim(),
    bid: { role: $("role").value, n: $("bidN").value, share: $("bidShare").value }, periodApplies: $("periodApplies").checked, years: $("years").value,
    repeat: Number($("repeat").value), repeatCartel10: $("repeatCartel10").checked, leniency: Number($("len").value),
    plus: [...picked.plus], minus: [...picked.minus], cuts: [...picked.cuts] };
  const o = PenaltyEngine.compute(DATA, inp);
  if (o.error || !sales) { $("typical").textContent = ""; $("fin").textContent = "—"; $("finWon").textContent = o.error || "관련매출액을 넣으세요"; $("steps").innerHTML = ""; $("warns").innerHTML = ""; similar(v, inp, null); dists(v, inp); return; }
  $("fin").textContent = o.final.lo === o.final.hi ? eok(o.final.lo) : `${eok(o.final.lo)} ~ ${eok(o.final.hi)}`;
  $("finWon").textContent = `${won(o.final.lo)}원 ~ ${won(o.final.hi)}원 (부과과징금은 1백만원 미만 버림, 그 뒤 자진신고 감면)`;
  $("warns").innerHTML = o.warnings.map((w) => `<div class="warn">${w}</div>`).join("");
  $("steps").innerHTML = o.steps.map((s) => `<tr><td>${s.step}</td><td class="n">${eok(s.lo)}</td><td class="n">${eok(s.hi)}</td><td>${s.how}</td><td>${s.clause}</td></tr>`).join("");
  const rd = DATA.rate_dist[`${v === "2024-21" ? "2021-50" : v}|${inp.sev}`] || [];
  if (rd.length && !inp.rate && inp.score === null) {
    const mode = rd.slice().sort((a, b) => b[1] - a[1])[0];
    const tot = rd.reduce((a, b) => a + b[1], 0);
    const t = PenaltyEngine.compute(DATA, Object.assign({}, inp, { rate: String(mode[0]) }));
    $("typical").innerHTML = `최근 3년 의결에서 이 판·중대성의 가장 흔한 부과기준율은 <b>${mode[0]}%</b>(${tot}행 중 ${mode[1]}행)입니다. 이 율을 넣으면 <b>${t.final.lo === t.final.hi ? eok(t.final.lo) : eok(t.final.lo) + " ~ " + eok(t.final.hi)}</b>.`;
  } else $("typical").textContent = "";
  similar(v, inp, o); dists(v, inp);
}

function dists(v, inp) {
  const key = `${v === "2024-21" ? "2021-50" : v}|${inp.sev}`;
  const rd = DATA.rate_dist[key] || [];
  $("rdTitle").textContent = `부과기준율(고시 ${v === "2024-21" ? "2021-50·2024-21" : v}, ${inp.sev}) — 피심인 행 수`;
  const mx = Math.max(1, ...rd.map((x) => x[1]));
  $("rd").innerHTML = rd.length ? rd.map(([r, n]) => `<div class="bar"><span>${r}%</span><i style="width:${Math.max(3, 160 * n / mx)}px"></i>${n}</div>`).join("") : `<p class="note">이 판·중대성의 사례가 없습니다(사례는 2023-11~2026-10 의결).</p>`;
  const show = ["2차|조사·심의 협력", "2차|약식심의 수락", "1차|위반 전력 가중", "부과과징금|위반 효과·부당이득 규모", "부과과징금|소극·단순 가담", "부과과징금|중소기업·사업 규모", "부과과징금|낙찰 없음·들러리", "부과과징금|현실적 부담능력"];
  $("ad").innerHTML = show.filter((k) => DATA.adj_dist[k]).map((k) => `<div style="margin-bottom:6px"><b style="font-size:12px">${k.replace("|", " · ")}</b><div class="note">${DATA.adj_dist[k].map(([p, n]) => `${p}% ${n}행`).join(", ")}</div></div>`).join("");
}

function similar(v, inp, o) {
  const vv = v === "2024-21" ? "2021-50" : v;
  const sev = { "매우 중대": "매우 중대한 위반행위", "중대": "중대한 위반행위", "약함": "중대성이 약한 위반행위" }[inp.sev];
  let rows = DATA.cases.filter((c) => c.ver === vv && c.sev === sev && c.final);
  if (inp.sales) rows = rows.filter((c) => c.sales && c.sales >= inp.sales / 3 && c.sales <= inp.sales * 3);
  rows.sort((a, b) => Math.abs(Math.log((a.sales || 1) / (inp.sales || 1))) - Math.abs(Math.log((b.sales || 1) / (inp.sales || 1))));
  $("similar").innerHTML = rows.slice(0, 12).map((c) => `<tr><td>${c.url ? `<a href="${c.url}" target="_blank" rel="noopener">${c.no}</a>` : c.no}<div class="note">${c.date}</div></td><td>${c.co}</td><td class="n">${c.sales ? eok(c.sales) : "—"}</td><td>${c.rate}%</td><td>${[c.a2, c.a3].filter((x) => x && x !== "없음").join("; ") || "없음"}</td><td class="n">${eok(c.final)}</td></tr>`).join("") || `<tr><td colspan="6" class="note">조건에 맞는 사례가 없습니다.</td></tr>`;
}

["end", "hearing", "ongoing"].forEach((id) => $(id).addEventListener("change", render));
["sales", "sev", "score", "rate", "role", "bidN", "bidShare", "periodApplies", "years", "repeat", "repeatCartel10", "len"].forEach((id) => $(id).addEventListener("input", calc));
$("sales").addEventListener("blur", () => { const n = num($("sales").value); if (n) $("sales").value = n.toLocaleString("ko-KR"); });
render();
</script></body></html>
"""

html = (HTML.replace("__ENGINE__", engine).replace("__DATA__", data)
        .replace("__SCOPE__", meta["범위"]).replace("__BUILT__", meta["만든때"]))
OUT.write_text(html, encoding="utf-8")
print(f"{OUT.name} {OUT.stat().st_size / 1e3:,.0f}KB")

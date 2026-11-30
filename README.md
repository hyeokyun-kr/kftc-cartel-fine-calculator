# KFTC Cartel Fine Calculator

[한국어](README.ko.md)

Estimate the range of a Korea Fair Trade Commission (KFTC) fine for a cartel (부당한 공동행위) step by step under the KFTC's fining notice, and see what the Commission actually did in 125 recent cartel decisions. It is one HTML file: open `index.html` in a browser. Nothing is installed and nothing you type leaves the page.

**Demo:** [hyeokyun-kr.github.io/kftc-cartel-fine-calculator](https://hyeokyun-kr.github.io/kftc-cartel-fine-calculator/)

![Calculator](docs/images/calculator.png)

## What it does

- **Follows the notice step by step.** Base amount (relevant sales × base rate for the severity band) → 1st adjustment (duration, repeat violations, cap 100%) → 2nd adjustment (aggravating and mitigating factors, net cap ±50%) → final-stage reductions (ability to pay and other circumstances) → statutory cap (10% or 20% of relevant sales) → amounts below KRW 1 million truncated → leniency on that amount (1st applicant exempt, 2nd 50%). Every step shows its low and high value, how it was computed and the clause of the notice.
- **Picks the version of the notice.** 「과징금부과 세부기준 등에 관한 고시」 changed its cartel rates several times. The calculator holds the 2017-21, 2021-50, 2024-21 and 2026-3 versions (plus the 2016-22 1st adjustment) and chooses by the transitional rules: violation end date, and for the 2024-21 cooperation rules the hearing date.
- **Shows practice next to the rules.** For the chosen version and severity it shows how often each base rate and each adjustment percentage was used in 824 respondent rows from 125 cartel decisions (November 2023 – October 2026), and lists the most similar cases (same version and severity, relevant sales within 1/3–3×) with links to the KFTC record.
- **Bid rigging.** Reductions of the base amount for losing bidders and consortium members (notice IV.1.라.1)다)).

The result is a reference range, not a prediction. Severity, which mitigating factors apply and their percentages are the Commission's discretion; in 7 of the 125 decisions the stated base rate falls outside the band the notice gives, mostly because the Commission set a lower rate by overall judgement.

## How it is built

```
rules/base_rates.json     base-rate bands per version, read from the notice's tables (images in rules/source/)
rules/adjustments.json    1st and 2nd adjustments and final-stage reductions per version, with clause references
rules/source/             notice texts for the 2016-22, 2017-21, 2021-50, 2024-21 and 2026-3 versions (law.go.kr) and the rate-table images
data/data.json            rules merged per version + distributions + 824 respondent rows from the case data
src/engine.js             the calculation, shared by the page and the tests
src/build.py              engine + data → index.html
tests/engine.test.js      node tests, no dependencies
```

The case data comes from the author's structured extraction of 125 KFTC cartel decisions (each value with a page reference and quote in the source table, which is not part of this repository). Only the fields the calculator needs are included.

Rebuild the page after changing the rules or the engine:

```bash
python3 src/build.py      # writes index.html
node tests/engine.test.js
```

## Verification

| What | Check | By | Result |
| --- | --- | --- | --- |
| Final fines | Recompute each respondent's final fine from the figures the decision states (base amount, 1st adjustment %, 2nd adjustment %, final-stage reduction %) with the engine | Author, test (`tests/engine.test.js`) | 350 of 353 rows equal to the won. The other 3 are recording issues in the case data: a 2nd-stage reduction missing (의결2024-276) and fines computed per tender (의결2026-043, 의결2024-057). Rows with leniency, partial adjustments or unstated percentages (36) and rows without a stated base amount are not tested |
| Base rate bands | Is each stated base rate inside the band of the version chosen by the violation end date? | Author, test | 366 of 401 inside. The 35 outside are in 7 decisions where the Commission set a lower rate by overall judgement (e.g. 의결2023-229 3%, 의결2026-010 1%) or applied different versions to different violations in one decision (의결2025-025) |
| Rule tables | Every value in `rules/` against the notice text and the table images, version by version | Separate reviewer (2026-11-30) | Base-rate bands: 115 of 115 values correct in 5 versions. Adjustments: 2021-50 and 2026-3 all correct; 14 issues elsewhere (1 wrong value, 7 missing rules, 6 wording or clause references), all fixed and covered by tests: the 2016-22 1st adjustment for violations that ended before 2017-11-30, the summary-procedure reduction that applies retroactively and also counts as cooperation, the CP top-up and conditions, one-of groups (self-correction, CP grade, ability to pay), the 2017-21 final-stage caps, and truncation to KRW 1 million before leniency |
| Case data | Separate re-audit of a fresh sample of 10 decisions (2,401 cells) | Separate reviewer | 3.1% of cells with an issue (95% CI 2.5–3.9%), 0.04% serious (1 cell); 0 of 427 filled amounts and rates differ from the decision. Fixed before this data was built |
| Case data vs. redactions | Every amount and company name against a scan of all public decision PDFs for text left under black boxes | Author, script | No value in the data comes only from blacked-out text; the matching values are visible elsewhere in the same decision |
| Engine | Version choice, ranges, leniency, statutory cap, warnings and the fixed rules above on hand-computed examples | Author, test | 26 of 26 pass (28 tests in total with the two rows above) |

## Limitations

- Cartels (부당한 공동행위) only, fixed-rate fines only. Fixed-amount fines (when relevant sales cannot be determined) are not supported.
- Leniency is simplified to the 1st applicant's exemption and the 2nd applicant's 50%; conditions are not checked. The statutory caps and leniency rates come from the Act and its Decree, which are not in `rules/source/` and were not checked line by line.
- Not supported: multiple violations combined (IV.4.나), foreign-currency sales, leniency plus. Conditions such as CP grade validity or when self-correction happened are shown as warnings, not checked.
- The case panel covers decisions from November 2023 to October 2026; older practice may differ.
- Not legal advice. Check the decision and the notice before relying on a number.

## License

MIT for the code. The notice texts in `rules/source/` are official KFTC administrative rules published on law.go.kr. Case data is drawn from KFTC decisions published on case.ftc.go.kr.

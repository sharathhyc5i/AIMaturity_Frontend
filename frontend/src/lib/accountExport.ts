/**
 * The Account assessment as an Excel workbook, one sheet per part of the page: overview, scoring,
 * insights, summary, month on month and every question. The figures and text are worked out by the
 * same helpers the page uses, so the workbook matches what is on screen.
 */
import type { Worksheet } from "exceljs";
import type { DimCode, Info, QRow, Score } from "./api";
import { COMING_SOON, fmtPeriod } from "./constants";
import { dryRunDimension, hasDryRun } from "./dryRun";
import { addQuestionsSheet, saveWorkbook } from "./exportReport";
import { insightsFor, pct, scoreBasisText, summaryFor, valueOf, type Area } from "./insights";
import type { QuestionSources } from "./sampleSources";

export interface AccountExportInput {
  info: Info;
  /** The line of business picked in the header */
  lobName: string;
  dimensions: { code: DimCode; name: string; short: string; summary: string }[];
  /** The dimension scores as shown on the cards */
  scores: Score[];
  /** The questions behind Insights and Summary */
  insightQuestions: QRow[];
  /** Every question, as in the Questions table */
  questions: QRow[];
  /** The month-on-month chart: each month and each dimension's value (null when not run) */
  trend: { period: string; source: string; values: Record<DimCode, number | null> }[];
  sourcesOf?: (qid: string) => QuestionSources;
}

const FONT = "Segoe UI";
const BLUE = "FF0F6CBD";
const GREY = "FF616161";
const HEAD_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F5F5" } } as const;
const BAND_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEBF3FC" } } as const;

/** Title in A1, subtitle in A2, an empty row 3; the table starts on row 4. */
function title(ws: Worksheet, text: string, sub: string) {
  ws.getCell("A1").value = text;
  ws.getCell("A1").font = { name: FONT, size: 14, bold: true, color: { argb: BLUE } };
  ws.getCell("A2").value = sub;
  ws.getCell("A2").font = { name: FONT, size: 10, color: { argb: GREY } };
  ws.addRow([]);
}

/** Header row (bold, grey fill) at `head`, thin row lines, wrapped text and frozen panes. */
function table(ws: Worksheet, head: number, widths: number[], filter = true) {
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.eachRow((row, n) => {
    if (n < head) return;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: FONT, size: 10, bold: n === head };
      cell.border = { bottom: { style: "thin", color: { argb: "FFE0E0E0" } } };
      cell.alignment = { vertical: "top", wrapText: true };
      if (n === head) cell.fill = HEAD_FILL;
    });
  });
  ws.views = [{ state: "frozen", ySplit: head }];
  if (filter)
    ws.autoFilter = { from: { row: head, column: 1 }, to: { row: head, column: widths.length } };
}

/** Make a row stand out: bold, on a light blue band. */
function band(row: import("exceljs").Row, cols: number) {
  for (let c = 1; c <= cols; c++) {
    const cell = row.getCell(c);
    cell.font = { name: FONT, size: 10, bold: true };
    cell.fill = BAND_FILL;
  }
}

export async function downloadAccountExcel(x: AccountExportInput, filename: string) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = "AI Commerce Readiness";
  wb.created = new Date();

  const slug = x.info.retailer.slug;
  const dry = hasDryRun(slug);
  const dimInfo = (c: string) => x.dimensions.find((d) => d.code === c);
  const dimName = (c: string) => dimInfo(c)?.name ?? c;
  const label = (c: string) => `${c} · ${dimName(c)}`;
  const soon = (c: string) => COMING_SOON.has(c);
  const sub = `${x.info.retailer.name} · ${x.info.market.name} · ${x.lobName} · ${fmtPeriod(x.info.period, true)}`;
  const sum = summaryFor(x.insightQuestions, x.scores);

  // 1. Overview: the overall score and each dimension's score
  {
    const ws = wb.addWorksheet("Overview");
    title(ws, `${x.info.retailer.name}: account assessment`, sub);
    ws.addRow(["Dimension", "Score", "Stage", "Level met", "Counts toward overall"]);
    for (const s of x.scores) {
      ws.addRow(
        soon(s.dimension)
          ? [label(s.dimension), 0, "Coming soon", "—", "No (coming soon)"]
          : [label(s.dimension), s.value, s.level ? s.stage : "Not established", s.level ? `Level ${s.level}` : "—", "Yes"],
      );
    }
    const ov = ws.addRow([
      `AI Readiness (average of ${sum.counted.map((s) => s.dimension).join(", ")})`,
      Math.round(sum.avg * 100) / 100,
      sum.stage,
      "",
      "",
    ]);
    table(ws, 4, [52, 10, 18, 12, 22], false);
    band(ov, 5);
    ws.getColumn(2).numFmt = "0.00";
    ws.addRow([]);
    [
      "Stages: Foundational 0.00–2.99 · Advanced 3.00–3.99 · Leading 4.00–5.00.",
      "Each answer is rated Good (1), Okay (0.5) or Needs optimization (0); N/A answers are left out.",
      "A dimension's score is the average of its question scores × 5. The overall score is the average of the counted dimensions.",
      ...sum.soon.map((s) => `${label(s.dimension)} is coming soon and not yet part of the score.`),
      scoreBasisText(slug),
    ].forEach((t) => {
      const r = ws.addRow([t]);
      r.getCell(1).font = { name: FONT, size: 10, color: { argb: GREY } };
      ws.mergeCells(r.number, 1, r.number, 5);
    });
  }

  // 2. Scoring: how each dimension's score is made up, level by level
  {
    const ws = wb.addWorksheet("Scoring");
    if (dry) {
      title(ws, "How each score is worked out", `${sub} · score = average question score × 5`);
      const cols = ["Dimension", "Level", "Questions", "Scored", "Good", "Okay", "Needs optimization", "N/A", "Average", "Score"];
      ws.addRow(cols);
      const bands: import("exceljs").Row[] = [];
      for (const s of x.scores) {
        const qs = x.questions.filter((q) => q.dimension === s.dimension);
        const count = (list: QRow[]) => {
          const v = list.map(valueOf);
          return {
            total: list.length,
            scored: v.filter((n) => n != null).length,
            good: v.filter((n) => n != null && n >= 1).length,
            okay: v.filter((n) => n != null && n > 0 && n < 1).length,
            needs: v.filter((n) => n === 0).length,
            na: v.filter((n) => n == null).length,
          };
        };
        const avgs = dryRunDimension(slug, s.dimension);
        for (const L of [1, 2, 3, 4, 5]) {
          const at = qs.filter((q) => q.level === L);
          if (!at.length) continue;
          const c = count(at);
          ws.addRow([label(s.dimension), `L${L}`, c.total, c.scored, c.good, c.okay, c.needs, c.na, avgs.levels[L]?.average ?? null, null]);
        }
        const c = count(qs);
        bands.push(
          ws.addRow([
            `${label(s.dimension)}: all levels`,
            "All",
            c.total,
            c.scored,
            c.good,
            c.okay,
            c.needs,
            c.na,
            avgs.average,
            soon(s.dimension) ? "Coming soon (0.00)" : s.value,
          ]),
        );
      }
      table(ws, 4, [46, 8, 11, 9, 8, 8, 12, 8, 10, 18]);
      bands.forEach((r) => band(r, cols.length));
      ws.getColumn(9).numFmt = "0.0%";
      ws.getColumn(10).numFmt = "0.00";
    } else {
      title(ws, "How each score is worked out", `${sub} · a level is met at its threshold, in sequence from Level 1`);
      const cols = ["Dimension", "Score", "Level", "Tested", "Yes", "Questions", "Weighted %", "Result"];
      ws.addRow(cols);
      for (const s of x.scores) {
        for (const c of s.cells) {
          ws.addRow([
            label(s.dimension),
            soon(s.dimension) ? "Coming soon (0.00)" : s.value,
            `L${c.level}`,
            c.tested ? "Yes" : "No",
            c.yes,
            c.total,
            c.pct != null ? c.pct / 100 : null,
            c.gate || c.result || "—",
          ]);
        }
      }
      table(ws, 4, [46, 18, 8, 9, 8, 11, 12, 16]);
      ws.getColumn(2).numFmt = "0.00";
      ws.getColumn(7).numFmt = "0.0%";
    }
  }

  // 3. Insights: overall, then each counted dimension
  {
    const ws = wb.addWorksheet("Insights");
    title(ws, "Insights", `${sub} · as shown in the Insights panel`);
    ws.addRow(["Scope", "Section", "Point"]);
    const areaText = (a: Area) => `${a.name} (${pct(a.average)} average)`;
    const scopes: (DimCode | null)[] = [null, ...x.scores.map((s) => s.dimension).filter((c) => !soon(c))];
    const bands: import("exceljs").Row[] = [];
    for (const dim of scopes) {
      const ins = insightsFor({
        questions: x.insightQuestions,
        scores: x.scores,
        dim,
        retailerName: x.info.retailer.name,
        market: x.info.market.name,
        dimInfo,
      });
      const scope = dim ? label(dim) : "Overall";
      bands.push(ws.addRow([scope, "Overview", ins.overview.join(" ")]));
      const list = (section: string, items: string[], none: string) =>
        (items.length ? items : [none]).forEach((t) => ws.addRow([scope, section, t]));
      list("Key strengths", ins.strengths.map(areaText), "No area averages 60% or more yet.");
      list("Improvement opportunities", ins.gaps.map(areaText), "Every area averages 60% or more.");
      list("Next recommended actions", ins.actions.map((q) => `${q.text} (${q.qid})`), "No questions rated Needs optimization.");
    }
    table(ws, 4, [40, 26, 100]);
    bands.forEach((r) => band(r, 3));
  }

  // 4. Summary: the executive summary, then each dimension behind the score
  {
    const ws = wb.addWorksheet("Summary");
    title(ws, "Summary", `${sub} · as shown in the Summary panel`);
    const exec = [
      `${x.info.retailer.name} scores ${sum.avg.toFixed(2)} / 5 overall in ${x.info.market.name}, ${fmtPeriod(x.info.period, true)}, which puts it at the ${sum.stage} stage. The score is the average of ${sum.counted.map((s) => s.dimension).join(", ")}, from ${sum.scored} scored questions: ${sum.good} rated Good, ${sum.okay} Okay and ${sum.needs} Needs optimization.`,
      ...sum.soon.map((s) => `${label(s.dimension)} is coming soon and not yet part of the score.`),
      scoreBasisText(slug),
    ];
    ws.addRow(["Dimension", "Score", "Stage", "Rank", "Description", "Positive contributors", "Negative contributors"]);
    const execRow = ws.addRow(["Executive summary", Math.round(sum.avg * 100) / 100, sum.stage, "", exec.join("\n"), "", ""]);
    const names = (list: Area[], none: string) =>
      list.length ? list.map((a) => `${a.name} (${pct(a.average)})`).join("\n") : none;
    for (const r of sum.ranked) {
      ws.addRow([
        label(r.score.dimension),
        r.score.value,
        r.score.stage,
        r.tag ?? "",
        dimInfo(r.score.dimension)?.summary ?? "",
        names(r.strengths, "No sub-theme averages 60% or more yet"),
        names(r.gaps, "Every sub-theme averages 60% or more"),
      ]);
    }
    table(ws, 4, [40, 8, 10, 10, 60, 40, 40], false);
    band(execRow, 7);
    execRow.getCell(5).font = { name: FONT, size: 10 };
    ws.getColumn(2).numFmt = "0.00";
  }

  // 5. Month on month: the months in the chart, one column per dimension
  {
    const ws = wb.addWorksheet("Month on month");
    title(ws, "Month on month", `${sub} · the selected month and the five before it`);
    const dims = x.scores.map((s) => s.dimension);
    ws.addRow(["Month", "Data", ...dims.map(label)]);
    for (const t of x.trend) {
      ws.addRow([
        fmtPeriod(t.period, true),
        t.source === "not_run"
          ? "Not run yet"
          : Object.values(t.values).some((v) => v != null)
            ? "Assessment run"
            : "No results",
        ...dims.map((d) => (soon(d) ? "Coming soon (0.00)" : t.values[d] ?? "—")),
      ]);
    }
    table(ws, 4, [18, 16, ...dims.map(() => 26)], false);
    dims.forEach((_, i) => (ws.getColumn(i + 3).numFmt = "0.00"));
  }

  // 6. Every question, with its score, rating, lens and sources
  addQuestionsSheet(wb, x.questions, x.info, dimName, x.sourcesOf);

  await saveWorkbook(wb, filename);
}

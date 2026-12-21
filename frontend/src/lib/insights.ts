/* Shared by the Account assessment's Insights panel and Summary: the run's questions and their
   scores, grouped into sub-theme areas. */
import { useMemo } from "react";
import { unroundedValue, useScoped, type DimCode, type QRow, type Score } from "./api";
import { COMING_SOON } from "./constants";
import { dryRunQuestions, hasDryRun } from "./dryRun";

/** A question's 0–1 score: its stored score, else from its status. Unscored answers give null. */
export const valueOf = (q: QRow): number | null => {
  if (q.score != null) return q.score;
  if (q.status === "Yes") return 1;
  if (q.status === "Partial") return 0.5;
  if (q.status === "No" || q.status === "Issue") return 0;
  return null;
};

export const stageOf = (v: number) => (v >= 4 ? "Leading" : v >= 3 ? "Advanced" : "Foundational");
export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** An area of the scorecard: a sub-theme and its average. */
export interface Area {
  key: string;
  name: string;
  dimension: DimCode;
  average: number;
  scored: number;
}

/** Areas need this many scored questions to count as a strength or a weakness. */
export const MIN_SCORED = 2;
/** At or above this average an area is a strength; below it, an opportunity. */
export const STRONG = 0.6;

export function areasOf(qs: QRow[]): Area[] {
  const by = new Map<string, { name: string; dimension: DimCode; vals: number[] }>();
  for (const q of qs) {
    const v = valueOf(q);
    // Only named sub-themes make readable points
    if (v == null || !q.sub_theme) continue;
    const key = `${q.dimension}|${q.sub_theme}`;
    const a = by.get(key) ?? { name: q.sub_theme, dimension: q.dimension, vals: [] };
    a.vals.push(v);
    by.set(key, a);
  }
  return [...by.entries()]
    .filter(([, a]) => a.vals.length >= MIN_SCORED)
    .map(([key, a]) => ({
      key,
      name: a.name,
      dimension: a.dimension,
      average: a.vals.reduce((s, v) => s + v, 0) / a.vals.length,
      scored: a.vals.length,
    }));
}

/** The strongest areas, best first, and the weakest, worst first. */
export function strengthsAndGaps(areas: Area[], n = 3) {
  return {
    strengths: areas
      .filter((a) => a.average >= STRONG)
      .sort((a, b) => b.average - a.average || b.scored - a.scored)
      .slice(0, n),
    gaps: areas
      .filter((a) => a.average < STRONG)
      .sort((a, b) => a.average - b.average || b.scored - a.scored)
      .slice(0, n),
  };
}

type DimInfo = (code: string) => { name: string; short: string; summary: string } | undefined;

/**
 * The insights for the whole account, or for one dimension: a two-line overview, key strengths,
 * improvement opportunities and next recommended actions. Shared by the Insights panel and the export.
 */
export function insightsFor({
  questions,
  scores,
  dim,
  retailerName,
  market,
  dimInfo,
}: {
  questions: QRow[];
  scores: Score[];
  /** A dimension, or null for the overall insights */
  dim: DimCode | null;
  retailerName: string;
  market: string;
  dimInfo: DimInfo;
}) {
  const shortName = (c: string) => dimInfo(c)?.short ?? c;
  const inScope = dim ? questions.filter((r) => r.dimension === dim) : questions;
  const counted = scores.filter((s) => !COMING_SOON.has(s.dimension));
  const areas = areasOf(inScope);
  const { strengths, gaps } = strengthsAndGaps(areas);
  // Next actions: questions rated Needs optimization, foundations (lowest level) first,
  // then those in the weakest areas
  const areaAvg = new Map(areas.map((a) => [a.key, a.average]));
  const actions = inScope
    .filter((r) => valueOf(r) === 0)
    .sort(
      (a, b) =>
        (a.level ?? 9) - (b.level ?? 9) ||
        (areaAvg.get(`${a.dimension}|${a.sub_theme}`) ?? 1) -
          (areaAvg.get(`${b.dimension}|${b.sub_theme}`) ?? 1),
    )
    .slice(0, 3);

  let title: string;
  let overview: string[];
  if (dim) {
    const s = scores.find((x) => x.dimension === dim);
    const vals = inScope.map(valueOf).filter((v): v is number => v != null);
    const good = vals.filter((v) => v >= 1).length;
    const okay = vals.filter((v) => v > 0 && v < 1).length;
    const poor = vals.filter((v) => v === 0).length;
    title = `${dim} · ${shortName(dim)}`;
    overview = [
      `${retailerName} scores ${s ? s.value.toFixed(2) : "—"} / 5 on ${dimInfo(dim)?.name ?? shortName(dim)} in ${market}` +
        (s ? `: ${s.stage}${s.level ? `, Level ${s.level} met` : ""}.` : "."),
      `Of ${plural(vals.length, "scored question")}, ${good} ${good === 1 ? "is" : "are"} rated Good, ${okay} Okay and ${poor} Needs optimization.`,
    ];
  } else {
    const avg = counted.length ? counted.reduce((a, s) => a + unroundedValue(s), 0) / counted.length : 0;
    const sorted = [...counted].sort((a, b) => b.value - a.value);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    title = "Overall";
    overview = [
      `${retailerName} is at the ${stageOf(Math.floor(avg))} stage in ${market}, with an AI readiness score of ${avg.toFixed(2)} / 5 across ${counted.map((s) => s.dimension).join(", ")}.`,
      best && worst && best !== worst
        ? `${shortName(best.dimension)} is the strongest dimension (${best.value.toFixed(2)}); ${shortName(worst.dimension)} has the most room to grow (${worst.value.toFixed(2)}).`
        : "",
    ].filter(Boolean);
  }
  return { title, overview, strengths, gaps, actions };
}

/**
 * The Summary's figures: the overall score and stage, the share of answers by rating, the
 * dimensions coming soon, and each counted dimension (highest first) with its top positive and
 * negative sub-themes. Shared by the Summary panel and the export.
 */
export function summaryFor(questions: QRow[], scores: Score[]) {
  const counted = scores.filter((s) => !COMING_SOON.has(s.dimension));
  const soon = scores.filter((s) => COMING_SOON.has(s.dimension));
  const avg = counted.length ? counted.reduce((a, s) => a + unroundedValue(s), 0) / counted.length : 0;
  const vals = questions.map(valueOf).filter((v): v is number => v != null);
  const share = (f: (v: number) => boolean) =>
    vals.length ? pct(vals.filter(f).length / vals.length) : "0%";
  const ranked = [...counted]
    .sort((a, b) => b.value - a.value)
    .map((s, i, all) => ({
      score: s,
      tag: all.length > 1 ? (i === 0 ? "Highest" : i === all.length - 1 ? "Lowest" : null) : null,
      ...strengthsAndGaps(areasOf(questions.filter((q) => q.dimension === s.dimension)), 2),
    }));
  return {
    avg,
    stage: stageOf(Math.floor(avg)),
    counted,
    soon,
    scored: vals.length,
    good: share((v) => v >= 1),
    okay: share((v) => v > 0 && v < 1),
    needs: share((v) => v === 0),
    ranked,
  };
}

/** Whether a retailer's score counts the competitive questions as well as the maturity ones: the
 *  dry-run scores (Best Buy, Amazon) count every lens; the assessment scores count maturity only. */
export const scoreCountsCompetitive = (retailer: string) => hasDryRun(retailer);

/** The line under the Summary that says which questions the score is based on. */
export const scoreBasisText = (retailer: string) =>
  scoreCountsCompetitive(retailer)
    ? "This score is based on all questions, maturity/readiness and competitive."
    : "This score is based on maturity/readiness questions and not competitive questions.";

/** The run's questions behind a retailer's score (dry-run results where there are some), without
 *  dimensions that are still coming soon: every lens for the dry-run retailers, maturity only for
 *  the rest, as each score is worked out. */
export function useRunQuestions(retailer: string) {
  const q = useScoped<{ questions: QRow[] }>("/api/outcomes");
  const questions = useMemo(() => {
    const all = q.data?.questions ?? [];
    const every = scoreCountsCompetitive(retailer);
    return (hasDryRun(retailer) ? dryRunQuestions(retailer, all) : all).filter(
      (r) =>
        r.in_run && !COMING_SOON.has(r.dimension) && (every || r.lens === "Maturity"),
    );
  }, [q.data, retailer]);
  return { questions, isLoading: q.isLoading, isError: q.isError };
}

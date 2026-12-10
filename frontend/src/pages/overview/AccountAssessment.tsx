import { useEffect, useRef, useState } from "react";
import { Query } from "../../components/Query";
import {
  ArrowDownload20Regular,
  ChevronDown16Regular,
  Info16Regular,
} from "@fluentui/react-icons";
import { BrandLogo } from "../../components/BrandLogo";
import { DimensionOverview, ratedQuestions } from "../../components/DimensionOverview";
import { useToast } from "../../components/feedback";
import { downloadAccountExcel } from "../../lib/accountExport";
import { useFilters } from "../../lib/filters";
import { useRunQuestions } from "../../lib/insights";
import { Insights } from "../../components/Insights";
import { KeyFindings } from "../../components/KeyFindings";
import { Summary } from "../../components/Summary";
import { OverallRating } from "../../components/OverallRating";
import {
  DemoNotice,
  LevelDots,
  PageHeader,
  Panel,
} from "../../components/ui";
import {
  useMeta,
  useScoped,
  type DimCode,
  type Info,
  type QRow,
  type Score,
} from "../../lib/api";
import { COMING_SOON, DIM_COLOR, DIM_INK, fmtPeriod } from "../../lib/constants";
import { dryRunQuestionCount, dryRunSources, hasDryRun } from "../../lib/dryRun";
import {
  SAMPLE_PERIOD,
  hasSample,
  sampleValue,
  withSampleScore,
} from "../../lib/sample";

interface Data {
  info: Info;
  /** The answer sheet's own counts; absent for runs without one */
  readiness?: {
    dimensions: { dimension: string; rated: number | null; pending: number | null; not_measurable: number | null }[];
    status_counts: Record<string, number> | null;
  };
  scores: Score[];
  baseline: Record<string, string>;
  totals: {
    questions: number;
    maturity: number;
    competitive_vendor: number;
    competitive_retailer: number;
    set_size: number;
  };
  status: { status: string; all: number; maturity: number }[];
  evidence: {
    records: number;
    confidence: Record<string, number>;
    h_flagged: number;
  };
  flags: { total: number; error: number; warn: number; info: number };
  trend: {
    period: string;
    data_source: string;
    scores: Record<DimCode, number>;
  }[];
}

export default function AccountAssessment() {
  const q = useScoped<Data>("/api/assessment");
  return <Query q={q}>{(d) => <View d={d} />}</Query>;
}

function View({ d }: { d: Data }) {
  const { data: meta } = useMeta();
  // The dimension picked on the cards; its sub-themes show below. Picking it again clears it.
  // A dimension, or "all" for the AI Maturity Score card; its breakdown shows below
  const [selected, setSelected] = useState<DimCode | "all" | null>(null);
  const pick = (c: DimCode | "all") => setSelected((cur) => (cur === c ? null : c));
  const dimName = (c: string) =>
    meta?.dimensions.find((x) => x.code === c)?.short ?? c;
  /** What the dimension measures, in one sentence (shown on its card); later sentences are
   *  internal notes, such as D4's "Merges the former D4 and D5." */
  const dimAbout = (c: string) =>
    (meta?.dimensions.find((x) => x.code === c)?.summary ?? "").split(/(?<=\.)\s+/)[0];
  const slug = d.info.retailer.slug;
  // Best Buy and Amazon are scored from the dry-run question set
  const dry = hasDryRun(slug);
  const questionCount = dry ? dryRunQuestionCount : d.totals.questions;
  // The day the answer sheet was captured, e.g. 7 December 2026
  const answerDate = new Date(`${d.info.run_date}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  // How the score works: folded away until asked for
  const [howOpen, setHowOpen] = useState(false);
  // It opens over the Insights panel, so a click elsewhere or Escape closes it
  const howRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!howOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!howRef.current?.contains(e.target as Node)) setHowOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setHowOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [howOpen]);
  const scores = d.scores.map(withSampleScore(slug));

  return (
    <>
      <div className="aa-stack">
        <div className="aa-top">
          <PageHeader info={d.info} />
          <ExportButton d={d} scores={scores} />
        </div>
        <DemoNotice info={d.info} />

        <section className="hero hero--aa">
        <div className="aa-hero__main">
        <div className="hero__intro hero__intro--split">
          {/* <p className="kicker">{ROUTE_NAME[d.info.retailer.route]} · {d.info.retailer.segment}</p> */}
          <div className="hero__who">
            <BrandLogo id={d.info.retailer.slug} height={32} className="hero__logo" />
            <h2 className="hero__name">{d.info.retailer.name}</h2>
            <p className="hero__meta">
              {d.info.market.name} · {fmtPeriod(d.info.period, true)}
            </p>
          </div>
          <div className="hero__read">
            <OverallRating
              scores={d.scores}
              retailer={slug}
              selected={selected === "all"}
              onSelect={() => pick("all")}
            />
          </div>
        </div>
        <div className="hero__dims hero__dims--2x2">
          {scores.map((s) =>
            COMING_SOON.has(s.dimension) ? (
              // Not scored yet: shown at 0.00, greyed out, and not clickable
              <div
                key={s.dimension}
                className="dimscore dimscore--soon"
                style={{
                  ["--dc" as string]: DIM_COLOR[s.dimension],
                  ["--ds" as string]: DIM_COLOR[s.dimension],
                }}
                aria-disabled="true"
                aria-label={`${s.dimension} ${dimName(s.dimension)}: coming soon`}
                title="Coming soon"
              >
                <div className="dimscore__top">
                  <span className="dimscore__code">{s.dimension}</span>
                  <span className="dimscore__name">{dimName(s.dimension)}</span>
                </div>
                <div className="dimscore__value">0.00</div>
                <div className="dimscore__stage">Coming soon</div>
                <p className="dimscore__about">{dimAbout(s.dimension)}</p>
                <LevelDots score={{ ...s, level: 0, fraction: 0 }} />
              </div>
            ) : (
            <div
              key={s.dimension}
              className={`dimscore dimscore--click ${selected === s.dimension ? "is-on" : ""}`}
              style={{
                ["--dc" as string]: DIM_COLOR[s.dimension],
                ["--ds" as string]: DIM_COLOR[s.dimension],
              }}
              role="button"
              aria-pressed={selected === s.dimension}
              tabIndex={0}
              aria-label={`${s.dimension} ${dimName(s.dimension)}: ${s.label}. Show this dimension's insights and sub-themes`}
              title="Show this dimension's insights and sub-themes"
              onClick={() => pick(s.dimension)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick(s.dimension);
                }
              }}
            >
              <div className="dimscore__top">
                <span className="dimscore__code">{s.dimension}</span>
                <span className="dimscore__name">{dimName(s.dimension)}</span>
              </div>
              <div className="dimscore__value">
                {s.level || s.value > 0 ? s.value.toFixed(2) : "—"}
                {s.h && (
                  <span
                    className="h-flag"
                    title="Key evidence older than 12 months"
                  >
                    H
                  </span>
                )}
              </div>
              <div className="dimscore__stage">
                {s.level
                  ? `${s.stage} · Level ${s.level} met`
                  : s.value > 0
                    ? `${s.stage} · no level fully met yet`
                    : "Not established"}
              </div>
              <p className="dimscore__about">{dimAbout(s.dimension)}</p>
              <LevelDots score={s} />
              {(() => {
                const c = d.readiness?.dimensions.find((x) => x.dimension === s.dimension);
                return c ? (
                  <p className="dimscore__about">
                    Rated {c.rated ?? 0} · Pending {c.pending ?? 0} · Not yet measurable {c.not_measurable ?? 0}
                  </p>
                ) : null;
              })()}
            </div>
            ),
          )}
        </div>
        </div>

        <div className="aa-hero__side">
          <aside ref={howRef} className={`hero__how ${howOpen ? "is-open" : ""}`}>
            <h3>
              <button
                type="button"
                className="hero__how-toggle"
                aria-expanded={howOpen}
                aria-controls="hero-how-body"
                onClick={() => setHowOpen((o) => !o)}
              >
                <Info16Regular aria-hidden="true" />
                How your AI readiness score works
                <ChevronDown16Regular className="hero__how-chev" aria-hidden="true" />
              </button>
            </h3>
            {howOpen && (
              <div id="hero-how-body" className="hero__how-body">
                <p>
                  Your score is based on {questionCount} questions across four
                  dimensions (D1–D4). Each question maps to one of five AI readiness
                  levels, L1 through L5. Each answer is rated Good (1), Okay (0.5) or
                  Needs Optimization (0); N/A answers are left out.
                </p>
                <p>
                  Each dimension’s score is the average of its question scores × 5,
                  and each level shows the average of its own questions. For example,
                  an average of 68% gives 3.40. The overall score is the average of
                  D1–D3; D4 is coming soon.
                </p>
              </div>
            )}
          </aside>
          <Insights
            retailer={slug}
            retailerName={d.info.retailer.name}
            market={d.info.market.name}
            scores={scores}
            selected={selected}
            onOverall={() => setSelected(null)}
          />
        </div>

        <KeyFindings retailer={slug} />
        </section>
      </div>

      <div className="grid-2 grid-2--why aa-row">
        <Panel
          title="Summary"
          sub="The result in brief, and what drives each dimension's score."
        >
          <Summary
            retailer={slug}
            retailerName={d.info.retailer.name}
            market={d.info.market.name}
            period={fmtPeriod(d.info.period, true)}
            scores={scores}
          />
        </Panel>
        <Panel
          title="Month on month"
          sub="Score by dimension for the selected month and the five before it. Hover a point for its value."
        >
          <Trend
            trend={lastSixMonths(d.trend, d.info.period)}
            current={d.info.period}
            retailer={slug}
            dimName={dimName}
          />
        </Panel>
      </div>

      <DimensionOverview selected={selected} onSelect={pick} />

      <Panel className="aa-row" title="Run notes">
        <ul className="notes">
          {dry || d.info.data_source === "workflow" ? (
            <>
              <li>
                Scored from {dry ? "the dry run of 6 November 2026" : `the answer sheet of ${answerDate}`}: {questionCount} questions,
                each answered and scored for {d.info.retailer.name} with its sources.
              </li>
              <li>
                Each dimension’s score is the average of its question scores (Good 1,
                Okay 0.5, Needs Optimization 0) × 5; every lens counts and N/A answers
                are left out.
              </li>
            </>
          ) : (
            d.info.notes
              .slice(0, -2)
              .filter((n) => !/illustrative/i.test(n))
              .map((n) => (
                <li key={n}>
                  {n.replace(
                    /^Scored from the 95 maturity questions of the 158-question set/,
                    `Scored from the ${d.totals.questions} questions of the question set`,
                  )}
                </li>
              ))
          )}
        </ul>
      </Panel>
    </>
  );
}

/** Export: the whole Account assessment (overview, scoring, insights, summary, month on month and
 *  every question) as an Excel workbook, one sheet each. */
function ExportButton({ d, scores }: { d: Data; scores: Score[] }) {
  const { data: meta } = useMeta();
  const { sku } = useFilters();
  const outcomes = useScoped<{ questions: QRow[] }>("/api/outcomes");
  const slug = d.info.retailer.slug;
  const run = useRunQuestions(slug);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ready = !!meta && !!outcomes.data && !run.isLoading;

  const go = async () => {
    if (!meta || !outcomes.data) return;
    setBusy(true);
    try {
      const months = lastSixMonths(d.trend, d.info.period);
      const file = `${d.info.retailer.name}_${d.info.market.code}_${d.info.period}_account-assessment`.replace(
        /[^A-Za-z0-9_-]+/g,
        "-",
      );
      await downloadAccountExcel(
        {
          info: d.info,
          lobName: meta.skus.find((s) => s.code === sku)?.name ?? sku,
          dimensions: meta.dimensions,
          scores,
          insightQuestions: run.questions,
          questions: ratedQuestions(slug, outcomes.data.questions),
          trend: months.map((t, i) => ({
            period: t.period,
            source: t.data_source,
            values: Object.fromEntries(
              Object.keys(t.scores).map((dc) => [dc, trendValue(months, i, dc, slug)]),
            ),
          })),
          sourcesOf: hasDryRun(slug) ? (qid) => dryRunSources(slug, qid) : undefined,
        },
        file,
      );
    } catch (e) {
      toast("error", `The Excel file could not be built: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className="btn btn--primary aa-export"
      disabled={busy || !ready}
      onClick={go}
      title="Download the scores, scoring, insights, summary, month on month and every question as an Excel workbook"
    >
      <ArrowDownload20Regular aria-hidden="true" />
      {busy ? "Preparing…" : "Export"}
    </button>
  );
}

/** Whether a month of the chart has results: a workflow run, or the month the sample scores stand for. */
const isLive = (t: Data["trend"][number], retailer: string) =>
  t.data_source === "workflow" || (hasSample(retailer) && t.period === SAMPLE_PERIOD);

/** A dimension's value in one month of the chart; null for a month with no results. */
function trendValue(trend: Data["trend"], i: number, dc: DimCode, retailer: string): number | null {
  if (!isLive(trend[i], retailer)) return null;
  const v = sampleValue(retailer, dc, trend[i].scores[dc] ?? 0);
  return v > 0 ? Math.round(v * 100) / 100 : null;
}

/** The selected month and the five before it (fewer when there is less on file). */
function lastSixMonths(trend: Data["trend"], current: string): Data["trend"] {
  const i = trend.findIndex((t) => t.period === current);
  const end = i < 0 ? trend.length : i + 1;
  return trend.slice(Math.max(0, end - 6), end);
}

/** Month on month: one row per dimension, a shared guide line and a tooltip for the hovered month. */
function Trend({
  trend,
  current,
  retailer,
  dimName,
}: {
  trend: Data["trend"];
  current: string;
  retailer: string;
  dimName: (c: string) => string;
}) {
  const dims: DimCode[] = Object.keys(trend[trend.length - 1]?.scores ?? {});
  // Dimensions still coming soon keep their row, greyed out at 0.00 with no line
  const soon = (dc: DimCode) => COMING_SOON.has(dc);
  // Only months with a workflow run, or the month the placeholder scores stand for, are enabled;
  // every other month is greyed out
  const live = trend.map(
    (t) =>
      t.data_source === "workflow" ||
      (hasSample(retailer) && t.period === SAMPLE_PERIOD),
  );
  const val = (i: number, dc: DimCode) =>
    live[i] && !soon(dc) ? sampleValue(retailer, dc, trend[i].scores[dc] ?? 0) : 0;
  const top = Math.max(
    5,
    ...trend.flatMap((_, i) => dims.map((dc) => Math.ceil(val(i, dc)))),
  );
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the real width so points stay round
  const plot = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(480);
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    // Measure now too, so the first draw is at the real width even before the observer reports
    setW(Math.max(200, Math.round(el.getBoundingClientRect().width)));
    const ro = new ResizeObserver(([e]) =>
      setW(Math.max(200, Math.round(e.contentRect.width))),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const ROW = 72,
    padX = 12,
    padY = 10,
    n = trend.length;
  const x = (i: number) => padX + (i * (W - padX * 2)) / Math.max(1, n - 1);
  const y = (v: number) => padY + (1 - v / top) * (ROW - padY * 2);
  const cur = trend.findIndex((t) => t.period === current);
  const shown = hover ?? cur;
  const fmt = (v: number) => (v > 0 ? v.toFixed(2) : "—");
  // The value shown for a row in a month: coming-soon rows always read 0.00
  const shownVal = (i: number, dc: DimCode) => (soon(dc) ? "0.00" : fmt(val(i, dc)));

  const onMove = (e: React.MouseEvent) => {
    const r = plot.current?.getBoundingClientRect();
    if (!r) return;
    const step = (W - padX * 2) / Math.max(1, n - 1);
    const i = Math.max(
      0,
      Math.min(n - 1, Math.round((e.clientX - r.left - padX) / step)),
    );
    // Only enabled months react; the rest show a disabled cursor and no tooltip
    setHover(live[i] ? i : null);
  };

  const tipLeft = hover != null ? x(hover) : 0;
  const tipRight = hover != null && tipLeft > W / 2;

  return (
    <div className="mom">
      <div className="mom__labels">
        {dims.map((dc) => (
          <div
            key={dc}
            className={`mom__label ${soon(dc) ? "is-soon" : ""}`}
            style={{ height: ROW }}
          >
            <b style={{ color: DIM_INK[dc] }}>{dc}</b>
            <span title={dimName(dc)}>{dimName(dc)}</span>
            {soon(dc) && <small className="mom__soon">Coming soon</small>}
          </div>
        ))}
      </div>

      <div
        className="mom__plot"
        ref={plot}
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
        style={{ cursor: hover != null ? "pointer" : "not-allowed" }}
      >
        {dims.map((dc) => {
          // Coming-soon rows draw the grid only: no line and no points
          const pts = soon(dc)
            ? []
            : trend.flatMap((_, i) =>
                live[i] ? [[x(i), y(val(i, dc)), i] as const] : [],
              );
          return (
            <svg
              key={dc}
              width={W}
              height={ROW}
              className="mom__svg"
              aria-label={`${dc} by month`}
            >
              {Array.from({ length: top + 1 }, (_, l) => l).map((l) => (
                <line
                  key={l}
                  x1={0}
                  x2={W}
                  y1={y(l)}
                  y2={y(l)}
                  className={l === 0 ? "mom__base" : "mom__grid"}
                />
              ))}
              <polyline
                points={pts.map((p) => `${p[0]},${p[1]}`).join(" ")}
                fill="none"
                stroke={DIM_COLOR[dc]}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {pts.map(([px, py, i]) => {
                const on = i === hover;
                const isCur = i === cur;
                return (
                  <circle
                    key={i}
                    cx={px}
                    cy={py}
                    r={on ? 6 : isCur ? 5 : 3.5}
                    fill={on || isCur ? DIM_COLOR[dc] : "#fff"}
                    stroke={on ? "#fff" : DIM_COLOR[dc]}
                    strokeWidth={on ? 2.5 : 1.75}
                    onMouseEnter={() => setHover(i)}
                    style={{ cursor: "pointer" }}
                  />
                );
              })}
            </svg>
          );
        })}

        <div className="mom__axis">
          {trend.map((t, i) => {
            // Label every k-th month so names never overlap; the latest month is always labelled
            const step = (W - padX * 2) / Math.max(1, n - 1);
            const every = Math.max(1, Math.ceil(40 / step));
            if ((n - 1 - i) % every !== 0) return null;
            return (
              <button
                key={t.period}
                type="button"
                className={`mom__month ${i === shown ? "is-on" : ""}`}
                style={{ left: x(i) }}
                disabled={!live[i]}
                title={live[i] ? undefined : "No run this month"}
                onMouseEnter={() => live[i] && setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                {fmtPeriod(t.period).split(" ")[0]}
              </button>
            );
          })}
        </div>

        {hover != null && (
          <>
            <div className="mom__cross" style={{ left: x(hover) }} />
            <div
              className={`mom__tip ${tipRight ? "is-left" : ""}`}
              style={{ left: tipLeft }}
              role="tooltip"
            >
              <b className="mom__tip-h">
                {fmtPeriod(trend[hover].period, true)}
              </b>
              <small className="mom__tip-src">
                {trend[hover].data_source === "not_run"
                  ? "Not run yet"
                  : "Assessment run"}
              </small>
              <ul>
                {dims.map((dc) => (
                  <li key={dc}>
                    <i style={{ background: DIM_COLOR[dc] }} />
                    <span>
                      {dc} · {dimName(dc)}
                    </span>
                    <b>{shownVal(hover, dc)}</b>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>

      <div className="mom__vals">
        {dims.map((dc) => (
          <div
            key={dc}
            className={`mom__val ${soon(dc) ? "is-soon" : ""}`}
            style={{ height: ROW }}
          >
            {soon(dc) ? "0.00" : shown >= 0 ? fmt(val(shown, dc)) : "—"}
          </div>
        ))}
      </div>
    </div>
  );
}

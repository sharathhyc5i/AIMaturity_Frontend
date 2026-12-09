import { ArrowDown16Regular, ArrowUp16Regular, ChevronDown16Regular } from "@fluentui/react-icons";
import { useState } from "react";
import { useMeta, type Score } from "../lib/api";
import { ACCOUNT_CARDS, positiveLineShown } from "../lib/accountCards";
import { DIM_COLOR } from "../lib/constants";
import {
  pct,
  plural,
  scoreBasisText,
  summaryFor,
  useRunQuestions,
  type Area,
} from "../lib/insights";
import "./Summary.css";

/**
 * Account assessment Summary: a short executive summary of the result, then the dimensions that
 * make up the score, highest first, each with a short description and its most important positive
 * and negative contributors (sub-themes). Dimensions still coming soon are left out.
 */
export function Summary({
  retailer,
  retailerName,
  market,
  period,
  scores,
}: {
  retailer: string;
  retailerName: string;
  market: string;
  /** The month, as shown in the hero */
  period: string;
  /** The dimension scores as shown on the cards */
  scores: Score[];
}) {
  const { data: meta } = useMeta();
  const { questions, isLoading, isError } = useRunQuestions(retailer);
  // One dimension's details open at a time; all closed to start
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (code: string) => setOpen((cur) => (cur === code ? null : code));
  const dimInfo = (c: string) => meta?.dimensions.find((x) => x.code === c);
  // The card text from the Dec 2026 dashboard data, where the retailer has it
  const card = ACCOUNT_CARDS[retailer];

  if (isLoading) return <SummaryShimmer />;
  if (isError) return <p className="sum__muted">The summary could not be loaded.</p>;

  const { avg, stage, counted, soon, scored, good, okay, needs, ranked } = summaryFor(
    questions,
    scores,
  );

  const names = (list: Area[]) => list.map((a) => `${a.name} (${pct(a.average)})`).join(", ");

  return (
    <div className="sum">
      <div className="sum__exec">
        {card ? <p>{card.summary}</p> : <p>
          {retailerName} scores <b>{avg.toFixed(2)} / 5</b> overall in {market}, {period}, which
          puts it at the <b>{stage}</b> stage. The score is the average of{" "}
          {counted.map((s) => s.dimension).join(", ")}, from {plural(scored, "scored question")}:{" "}
          {good} rated Good, {okay} Okay and {needs} Needs optimization.
        </p>}
        {soon.length > 0 && (
          <p className="sum__note">
            {soon.map((s) => `${s.dimension} ${dimInfo(s.dimension)?.name ?? ""}`.trim()).join(", ")}{" "}
            {soon.length === 1 ? "is" : "are"} coming soon and not yet part of the score.
          </p>
        )}
        <p className="sum__note">
          <b>{card ? "Score based on readiness questions." : scoreBasisText(retailer)}</b>
        </p>
      </div>

      <h4 className="sum__h">Dimensions behind the score</h4>
      <ul className="sum__dims">
        {ranked.map(({ score: s, tag, strengths, gaps }) => {
          const info = dimInfo(s.dimension);
          const isOpen = open === s.dimension;
          const bodyId = `sum-${s.dimension}`;
          return (
            <li
              key={s.dimension}
              className={`sum__dim ${isOpen ? "is-open" : ""}`}
              style={{ ["--dc" as string]: DIM_COLOR[s.dimension] }}
            >
              <button
                type="button"
                className="sum__dim-head"
                aria-expanded={isOpen}
                aria-controls={bodyId}
                onClick={() => toggle(s.dimension)}
              >
                <b className="sum__code">{s.dimension}</b>
                <span className="sum__name">{info?.name ?? s.dimension}</span>
                {tag && <span className={`sum__tag sum__tag--${tag.toLowerCase()}`}>{tag}</span>}
                <span className="sum__score">
                  {s.value.toFixed(2)} <small>{s.stage}</small>
                </span>
                <ChevronDown16Regular className="sum__chev" aria-hidden="true" />
              </button>
              {isOpen && (
              <div id={bodyId}>
              {info?.summary && <p className="sum__desc">{info.summary}</p>}
              {!(card && !positiveLineShown(card.dims[s.dimension]?.positive)) && <p className="sum__line sum__line--pos">
                <ArrowUp16Regular aria-hidden="true" />
                <span>
                  <b>Positive:</b> {card ? card.dims[s.dimension]?.positive : strengths.length ? names(strengths) : "no sub-theme averages 60% or more yet"}
                </span>
              </p>}
              <p className="sum__line sum__line--neg">
                <ArrowDown16Regular aria-hidden="true" />
                <span>
                  <b>Negative:</b> {card ? card.dims[s.dimension]?.negative : gaps.length ? names(gaps) : "every sub-theme averages 60% or more"}
                </span>
              </p>
              </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Shimmering lines in the same blocks as the loaded summary, so the panel keeps its height */
function SummaryShimmer() {
  return (
    <div className="sum" aria-busy="true" aria-label="Loading the summary">
      <div className="sum__exec">
        {[96, 92, 88, 60].map((w, i) => (
          <div key={i} className="sk sk-line" style={{ width: `${w}%`, margin: "4.5px 0" }} />
        ))}
        <div className="sk sk-line" style={{ width: "70%", marginTop: 10 }} />
        <div className="sk sk-line" style={{ width: "74%", marginTop: 6 }} />
      </div>
      <div className="sk sk-line" style={{ width: 190, height: 14 }} />
      <ul className="sum__dims">
        {[0, 1, 2].map((i) => (
          <li key={i} className="sum__dim sum__dim--sk">
            <div className="sk sk-line" style={{ width: 22 }} />
            <div className="sk sk-line" style={{ width: `${[44, 36, 40][i]}%` }} />
            <div className="sk sk-line" style={{ width: 64, marginLeft: "auto" }} />
          </li>
        ))}
      </ul>
    </div>
  );
}

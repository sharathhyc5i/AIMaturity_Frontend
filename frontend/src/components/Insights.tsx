import {
  ArrowLeft16Regular,
  ArrowRight16Regular,
  CheckmarkCircle16Regular,
  ErrorCircle16Regular,
} from "@fluentui/react-icons";
import { useMeta, type DimCode, type Score } from "../lib/api";
import { ACCOUNT_CARDS } from "../lib/accountCards";
import { COMING_SOON, DIM_COLOR } from "../lib/constants";
import { STRONG, insightsFor, pct, useRunQuestions, type Area } from "../lib/insights";
import "./Insights.css";

/**
 * Insights for the Account assessment: a two-line overview, then key strengths, improvement
 * opportunities and next recommended actions. Overall by default; for one dimension when it is
 * picked on its card. Worked out from the run's question scores, with the dimension scores shown
 * on the cards.
 */
export function Insights({
  retailer,
  retailerName,
  market,
  scores,
  selected,
  onOverall,
}: {
  retailer: string;
  retailerName: string;
  market: string;
  /** The dimension scores as shown on the cards */
  scores: Score[];
  /** A dimension for its insights; anything else for the overall insights */
  selected: DimCode | "all" | null;
  onOverall: () => void;
}) {
  const { data: meta } = useMeta();
  const q = useRunQuestions(retailer);
  const { questions } = q;
  const dimInfo = (c: string) => meta?.dimensions.find((x) => x.code === c);

  const dim = selected && selected !== "all" && !COMING_SOON.has(selected) ? selected : null;
  const { title, overview, strengths, gaps, actions } = insightsFor({
    questions,
    scores,
    dim,
    retailerName,
    market,
    dimInfo,
  });

  // The overall insights use the card text from the Dec 2026 dashboard data; a dimension keeps its own
  const card = dim ? undefined : ACCOUNT_CARDS[retailer];
  const overviewLines = card ? card.overview : overview;
  const strengthLines = card
    ? card.strengths
    : strengths.map((a: Area) => `${a.name} (${pct(a.average)} average)`);
  const gapLines = card ? card.gaps : gaps.map((a: Area) => `${a.name} (${pct(a.average)} average)`);
  const actionLines = card ? card.actions : actions.map((r) => r.text);

  return (
    <section
      className="ins"
      aria-label={`${title} insights`}
      style={dim ? { ["--dc" as string]: DIM_COLOR[dim] } : undefined}
    >
      <header className="ins__head">
        <span className="ins__icon" aria-hidden="true">
          <img src="/insights.png" alt="" style={{ width: 27.5, height: 27.5 }} />
        </span>
        <div className="ins__titles">
          <p className="ins__kicker">{dim ? "Dimension insights" : "Overall insights"}</p>
          <h3 className="ins__title">{title}</h3>
        </div>
        {dim && (
          <button type="button" className="ins__back" onClick={onOverall}>
            <ArrowLeft16Regular aria-hidden="true" /> Overall
          </button>
        )}
      </header>

      {q.isLoading ? (
        <InsightsShimmer />
      ) : q.isError ? (
        <p className="ins__muted">The insights could not be loaded.</p>
      ) : (
        <>
          <div className="ins__overview">
            {overviewLines.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>

          <div className="ins__block ins__block--good">
            <h4>
              <CheckmarkCircle16Regular aria-hidden="true" /> Key strengths
            </h4>
            {strengthLines.length ? (
              <ul>{strengthLines.map((s) => <li key={s}>{s}</li>)}</ul>
            ) : (
              <p className="ins__muted">No area averages {pct(STRONG)} or more yet.</p>
            )}
          </div>

          <div className="ins__block ins__block--gap">
            <h4>
              <ErrorCircle16Regular aria-hidden="true" /> Improvement opportunities
            </h4>
            {gapLines.length ? (
              <ul>{gapLines.map((s) => <li key={s}>{s}</li>)}</ul>
            ) : (
              <p className="ins__muted">Every area averages {pct(STRONG)} or more.</p>
            )}
          </div>

          <div className="ins__block ins__block--next">
            <h4>
              <ArrowRight16Regular aria-hidden="true" /> Next recommended actions
            </h4>
            {actionLines.length ? (
              <ul>
                {actionLines.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            ) : (
              <p className="ins__muted">No questions rated Needs optimization.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** Shimmering lines in the same blocks as the loaded insights, so the panel keeps its height */
function InsightsShimmer() {
  // Each group is one paragraph or bullet; each number one line of it, as a width
  const groups = (list: number[][], cls: string) => (
    <div className={cls}>
      {list.map((g, i) => (
        <div key={i} className="ins__sk-group">
          {g.map((w, j) => (
            <div key={j} className="sk sk-line" style={{ width: `${w}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
  return (
    <div className="ins__shimmer" aria-busy="true" aria-label="Loading insights">
      {groups([[96, 88], [92, 54]], "ins__overview ins__sk-list ins__sk-list--overview")}
      {[
        [[62], [70], [56]],
        [[66], [58], [72]],
        [[94, 60], [90, 48], [86, 40]],
      ].map((list, i) => (
        <div key={i} className="ins__block">
          <div className="sk sk-line ins__sk-head" />
          {groups(list, "ins__sk-list ins__sk-list--items")}
        </div>
      ))}
    </div>
  );
}

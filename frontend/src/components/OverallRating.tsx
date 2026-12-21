import { unroundedValue, type Score } from "../lib/api";
import { withSampleScore } from "../lib/sample";
import { COMING_SOON } from "../lib/constants";
import "./OverallRating.css";

type Stage = "Foundational" | "Advanced" | "Leading";

/* Stages follow the level framework: Foundational = Levels 1–2, Advanced = Level 3, Leading = Levels 4–5. */
const stageOf = (level: number): Stage => (level >= 4 ? "Leading" : level >= 3 ? "Advanced" : "Foundational");

/* The scores each stage covers, as in the Levels guide; listed from the top stage down. */
const STAGE_DEFS: { stage: Stage; levels: string }[] = [
  { stage: "Leading", levels: "4.00–5.00" },
  { stage: "Advanced", levels: "3.00–3.99" },
  { stage: "Foundational", levels: "0.00–2.99" },
];

/** The AI Readiness Score card: the average of the dimension scores, its stage pill and the
 *  Leading / Advanced / Foundational key. Clicking it shows the overall breakdown below, as a dimension card does. */
export function OverallRating({
  scores,
  retailer,
  selected = false,
  onSelect,
}: {
  scores: Score[];
  retailer: string;
  selected?: boolean;
  onSelect?: () => void;
}) {
  // Dimensions still coming soon are left out of the overall score
  const counted = scores.filter((s) => !COMING_SOON.has(s.dimension));
  if (!counted.length) return null;
  const values = counted.map((s) => unroundedValue(withSampleScore(retailer)(s)));
  const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
  const level = Math.min(5, Math.max(1, Math.floor(avg)));
  const stage = stageOf(level);

  return (
    <section
      className={`overall overall--${stage.toLowerCase()} ${onSelect ? "overall--click" : ""} ${selected ? "is-on" : ""}`}
      aria-label={`AI Readiness Score ${avg.toFixed(2)}, ${stage} stage${onSelect ? ". Show the overall breakdown below" : ""}`}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? selected : undefined}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="overall__left" aria-hidden="true">
        <span className={`overall__pill overall__pill--${stage.toLowerCase()}`}>{stage}</span>
      </div>
      <div className="overall__mid">
        <h3 className="overall__title">AI Readiness</h3>
        <p className="overall__value">{avg.toFixed(2)}</p>
        <p className="overall__note">
          Overall score is the average of the dimension scores {counted.map((s) => s.dimension).join(", ")} seen below
        </p>
      </div>
      <ul className="overall__stages" aria-label="What Leading, Advanced and Foundational mean">
        {STAGE_DEFS.map((d) => (
          <li
            key={d.stage}
            className={`overall__range overall__range--${d.stage.toLowerCase()} ${d.stage === stage ? "is-on" : ""}`}
          >
            <b>{d.stage}</b>
            <span>{d.levels}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

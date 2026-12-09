import { useState } from "react";
import { ChevronDown16Regular, Lightbulb20Regular } from "@fluentui/react-icons";
import { ACCOUNT_CARDS } from "../lib/accountCards";
import "./KeyFindings.css";

/** The analyst's key findings per retailer, most important first. At most 10 are shown. */
const FINDINGS: Record<string, string[]> = {
  "best-buy": [
    "Agent-ready: publishes llms.txt, agents.md and a Universal Commerce Protocol manifest, so AI agents can search, build carts and check out with buyer approval.",
    "Ask JB, a generative shopping assistant (Google Cloud), sits beside search on every page, with a dedicated page, terms and an AI disclaimer.",
    "Ask JB under-represents Microsoft: across 5 need-based prompts, 3 of 39 recommendations were Surface (1 refurbished); Mac took 38% against a 17% shelf share.",
    "Newest Surface pages (8th Ed., Pro 12th Ed.) lack the NPU and TOPS fields and carry placeholder values (\"Battery life=0\", a corrupt aspect ratio).",
    "Product data is strong (GTIN 15/15, 19-37 attributes, syndicated brand content), but MPN, Q&A, review summaries, manuals and shipping/returns schema are missing.",
    "Discoverability gaps: templated meta descriptions on OEM pages, JS-only category listings, pagination canonicalised to page 1, no Organization, Article or FAQ schema, no hreflang to the NZ site.",
    "Promotions favour Windows OEMs: 2 of 5 OEM laptops were discounted, 0 of 4 Surface; Ask JB repeatedly surfaced clearance HP OmniBooks.",
    "Still to run: AI-engine prompts, search-results API, Core Web Vitals, full sitemap scan, app checks and desk research (marked Pending).",
  ],
};

const FIRST = 5;
const MAX = 10;

/** Key findings: the first five, and See more opens a scrolling list of up to ten. */
export function KeyFindings({ retailer }: { retailer: string }) {
  const [open, setOpen] = useState(false);
  const all = (ACCOUNT_CARDS[retailer]?.findings ?? FINDINGS[retailer] ?? []).slice(0, MAX);
  if (!all.length) return null;
  const shown = open ? all : all.slice(0, FIRST);

  return (
    <section className="kf" aria-label="Key findings">
      <header className="kf__head">
        <Lightbulb20Regular className="kf__icon" aria-hidden="true" />
        <h3 className="kf__title">Key findings</h3>
        <span className="kf__count">{all.length}</span>
      </header>
      <ol id="kf-list" className={`kf__list ${open ? "is-open" : ""}`}>
        {shown.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ol>
      {all.length > FIRST && (
        <button
          type="button"
          className={`kf__more ${open ? "is-open" : ""}`}
          aria-expanded={open}
          aria-controls="kf-list"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "See less" : `See more (${all.length - FIRST})`}
          <ChevronDown16Regular aria-hidden="true" />
        </button>
      )}
    </section>
  );
}

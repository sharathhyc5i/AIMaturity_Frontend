/**
 * The Account assessment card text for the Australian retailers, from "Dashboard Card Data - AU
 * Retailers (Dec 2026)" (first-reading runs, 7-8 Dec 2026, Laptops).
 *
 * Stages use the app's names: Crawl is Foundational, Walk is Advanced, Run is Leading.
 * Positive is left empty where the document says the positive line should be hidden.
 */
export interface AccountCard {
  /** Overall insights: the two-line overview */
  overview: string[];
  /** Key strengths and improvement opportunities: one line each */
  strengths: string[];
  gaps: string[];
  /** Next recommended actions: the question text */
  actions: string[];
  /** The Summary's executive paragraph */
  summary: string;
  /** Each dimension's positive and negative contributors */
  dims: Record<string, { positive: string; negative: string }>;
  /** Key findings, most important first */
  findings: string[];
}

/**
 * The Positive line is shown only when at least one of its themes is 50% or more. The dashboard data
 * hides it below 50%, since a weak positive is not a strength to show.
 */
export const positiveLineShown = (positive?: string): boolean =>
  !!positive && [...positive.matchAll(/(\d+)%/g)].some((m) => Number(m[1]) >= 50);

export const ACCOUNT_CARDS: Record<string, AccountCard> = {
  "jb-hi-fi": {
    overview: [
      "JB Hi-Fi is at the Advanced stage in Australia, with an AI readiness score of 3.69 / 5 across D1, D2, D3. AI & agent adoption is the strongest dimension (3.80); Discoverability & AEO has the most room to grow (3.50).",
    ],
    strengths: ["AI agents (100% average)", "AI crawler access (100% average)", "Core product data (94% average)"],
    gaps: ["AI attributes (0%, 1 question)", "Market localisation (25% average)", "Structured data (31% average)"],
    actions: [
      "Are AI-relevant attributes (NPU presence, TOPS, on-device AI features) captured as structured fields rather than buried in prose?",
      "What proportion of sampled pages carry a title tag within the recommended length, and a meta description within 150-160 characters?",
      "Does the server-rendered markup on sampled pages contain an entry point to an AI feature?",
    ],
    summary:
      "JB Hi-Fi scores 3.69 / 5 overall in Australia, December 2026, which puts it at the Advanced stage. The score is the average of D1, D2, D3, from 115 scored questions: 62% rated Good, 23% Okay and 15% Needs optimization.",
    dims: {
      D1: { positive: "Search presence (100%), AI crawler access (100%)", negative: "Market localisation (25%), Structured data (31%)" },
      D2: { positive: "Core product data (94%), Product schema (92%)", negative: "AI attributes (0%), Attribute quality (50%)" },
      D3: { positive: "AI assistant (100%), AI agents (100%)", negative: "AI content (50%), AI in service (50%)" },
    },
    findings: [
      "Agent-ready: publishes llms.txt, agents.md and a Universal Commerce Protocol manifest, so AI agents can search, build carts and check out with buyer approval.",
      "Ask JB, a generative shopping assistant (Google Cloud), sits beside search on every page, with a dedicated page, terms and an AI disclaimer.",
      "Ask JB under-represents Microsoft: across 5 need-based prompts, 3 of 39 recommendations were Surface (1 refurbished); Mac took 38% against a 17% shelf share.",
      "Newest Surface pages (8th Ed., Pro 12th Ed.) lack the NPU and TOPS fields and carry placeholder values (\"Battery life=0\", a corrupt aspect ratio).",
      "Product data is strong (GTIN 15/15, 19-37 attributes, syndicated brand content), but MPN, Q&A, review summaries, manuals and shipping/returns schema are missing.",
      "Discoverability gaps: templated meta descriptions on OEM pages, JS-only category listings, pagination canonicalised to page 1, no Organization, Article or FAQ schema, no hreflang to the NZ site.",
      "Promotions favour Windows OEMs: 2 of 5 OEM laptops were discounted, 0 of 4 Surface; Ask JB repeatedly surfaced clearance HP OmniBooks.",
      "Still to run: AI-engine prompts, search-results API, Core Web Vitals, full sitemap scan, app checks and desk research.",
    ],
  },
  "harvey-norman": {
    overview: [
      "Harvey Norman is at the Foundational stage in Australia, with an AI readiness score of 2.49 / 5 across D1, D2, D3. Discoverability & AEO is the strongest dimension (3.51); AI & agent adoption has the most room to grow (0.45).",
    ],
    strengths: ["Core product data (100% average)", "Product schema (92% average)", "Technical SEO (89% average)"],
    gaps: ["AI agents (0% average)", "AI disclosure (0% average)", "Feeds & APIs (17% average)"],
    actions: [
      "Is an llms.txt or equivalent AI-directive file published at the standard path?",
      "Does the retailer operate an AI-powered site search distinct from keyword matching?",
      "Is an AI assistant or conversational surface deployed on the retailer's website?",
    ],
    summary:
      "Harvey Norman scores 2.49 / 5 overall in Australia, December 2026, which puts it at the Foundational stage. The score is the average of D1, D2, D3, from 104 scored questions: 45% rated Good, 24% Okay and 31% Needs optimization.",
    dims: {
      D1: { positive: "Technical SEO (89%), Search presence (83%)", negative: "Market localisation (25%), Structured data (56%)" },
      D2: { positive: "Core product data (100%), Comparison & guides (100%)", negative: "AI attributes (0%), Feeds & APIs (17%)" },
      // Below 50%, so the rule hides this line
      D3: { positive: "AI assistant (17%), AI search & discovery (17%)", negative: "AI agents (0%), AI disclosure (0%)" },
    },
    findings: [
      "Not agent-ready: no llms.txt, no agent manifest (UCP 404), and bot protection (Imperva) challenges scripted requests after 2-3 calls, including robots-allowed paths like the sitemap.",
      "No generative AI on the site: keyword search (a natural-language laptop query returned voice recorders and walkers) and a scripted \"Harvey Bot\" chat.",
      "Strong technical basics: server-rendered pages, self-canonicals, Organization schema with sameAs, FAQPage schema on categories, buying guides linked from the laptops category.",
      "Microsoft is hard to find: 0 Surface in the top 24 for \"laptop\" and 0 in the top 12 for \"ai pc\" (all HP); Surface is about 5% of the laptop range.",
      "Surface product data is weak: listed weights look like shipping weights (7th Ed. 2.533 kg, 13\" 1.879 kg, Pro 2 kg), no video, far fewer reviews than Apple or HP, no NPU/TOPS fields.",
      "Copilot+ is well signposted: a Copilot+ PCs category (73), a \"Copilot+ PC\" feature filter and a Microsoft Surface category; titles misspell it \"CoPilot+\".",
      "Gaps shared with JB Hi-Fi: titles over 60 characters, templated meta descriptions, page 2 canonicalised to page 1, no MPN, Q&A, manuals or shipping/returns schema.",
      "Still to run: AI-engine prompts, search-results API, Core Web Vitals, sitemap scan, app checks and desk research.",
    ],
  },
};

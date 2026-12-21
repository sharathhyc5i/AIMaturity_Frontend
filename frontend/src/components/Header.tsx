import {
  BuildingRetail20Regular,
  Dismiss24Regular,
  Globe20Regular,
  Navigation24Regular,
} from "@fluentui/react-icons";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { createPortal } from "react-dom";
import { useFilters } from "../lib/filters";
import { SAMPLE_PERIOD, hasSample } from "../lib/sample";
import {
  DISABLED_NOTE,
  COUNTRY_LABEL,
  REGION_BY_COUNTRY,
  REGION_DEFAULT_RETAILER,
  REGIONS,
  countryDisabled,
  regionDisabled,
  retailerDisabled,
  retailerHidden,
} from "../lib/headerOptions";
// import { BrandLogo } from "./BrandLogo";
import { Dropdown } from "./Dropdown";
import { MonthPicker } from "./MonthPicker";
import { UserMenu } from "./UserMenu";

function Filters() {
  const { meta, retailer, market, period, setRetailer, setPeriod } =
    useFilters();
  if (!meta)
    return (
      <div className="filters filters--loading" aria-busy="true">
        <span />
        <span />
        <span />
      </div>
    );
  const r = meta.retailers.find((x) => x.slug === retailer)!;
  const mk = r.markets.find((x) => x.code === market)!;
  // Open markets in a region, across every retailer, so a region is enabled whichever retailer is selected
  const openIn = (region: string) =>
    regionDisabled(region) ? [] : meta.retailers
      .filter((x) => !retailerDisabled(x.slug))
      .flatMap((x) =>
        x.markets
          .filter((m) => REGION_BY_COUNTRY[m.code] === region && !countryDisabled(x.slug, m.code))
          .map((m) => ({ retailer: x.slug, code: m.code })),
      );
  return (
    <div className="filters">
      <Dropdown
        label="Region"
        value={REGION_BY_COUNTRY[market] ?? REGIONS[0]}
        icon={<Globe20Regular />}
        onChange={(name) => {
          // The region's own default retailer when it has one, otherwise the first open one
          const open = openIn(name);
          const first = open.find((x) => x.retailer === REGION_DEFAULT_RETAILER[name]) ?? open[0];
          if (first) setRetailer(first.retailer);
        }}
        options={REGIONS.map((name) => {
          const off = openIn(name).length === 0;
          return {
            value: name,
            label: name,
            disabled: off,
            hint: off ? DISABLED_NOTE : undefined,
          };
        })}
      />
      <Dropdown
        label="Retailer"
        value={retailer}
        icon={<BuildingRetail20Regular />}
        onChange={setRetailer}
        wide
        options={[...meta.retailers]
          // Only the retailers with a market in the selected region are listed
          .filter((x) => x.markets.some((m) => REGION_BY_COUNTRY[m.code] === (REGION_BY_COUNTRY[market] ?? REGIONS[0])))
          .filter((x) => !retailerHidden(x.slug))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((x) => {
          const off = retailerDisabled(x.slug);
          return {
            value: x.slug,
            label: `${x.name.toUpperCase()} - ${x.markets.filter((m) => !countryDisabled(x.slug, m.code)).map((m) => COUNTRY_LABEL[m.code] ?? m.code).join(", ")}`,
            disabled: off,
            hint: off ? DISABLED_NOTE : undefined,
          };
        })}
      />
      {/* LOB filter hidden for now. Restore this block to show it again.
      <Dropdown
        label="LOB"
        value={sku}
        icon={<Box20Regular />}
        onChange={setSku}
        options={meta.skus.map((s) => {
          const off = skuDisabled(s.code);
          return {
            value: s.code,
            label: s.name,
            disabled: off,
            hint: off ? DISABLED_NOTE : undefined,
          };
        })}
      />
      */}
      <MonthPicker
        value={period}
        // Only months with results can be picked: a workflow run, or the month the sample scores stand for
        available={mk.periods.filter((p) => mk.workflow_periods.includes(p) || (hasSample(retailer) && p === SAMPLE_PERIOD))}
        workflow={mk.workflow_periods}
        onChange={setPeriod}
      />
    </div>
  );
}

export function Header({
  onMenu,
  menuOpen,
}: {
  onMenu: () => void;
  menuOpen: boolean;
}) {
  // const { meta, retailer } = useFilters();
  const [sheet, setSheet] = useState(false);
  // const r = meta?.retailers.find((x) => x.slug === retailer);
  // const mk = r?.markets.find((x) => x.code === market);

  return (
    <header className="header">
      <div className="header__start">
        <button
          type="button"
          className="icon-btn header__menu"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          onClick={onMenu}
        >
          {menuOpen ? <Dismiss24Regular /> : <Navigation24Regular />}
        </button>
        <img
          src="/microsoft.png"
          alt="Microsoft"
          className="header__ms"
          width={45}
          height={45}
        />
        {/* <span className="header__divider" aria-hidden="true" /> */}
        <span className="splash__title_head">AI Commerce Readiness</span>
      </div>

      <div className="header__center">
        <Filters />
      </div>
      {/* 
      <button
        type="button"
        className="header__filter-btn"
        onClick={() => setSheet(true)}
        aria-label="Change retailer, country or month"
      >
        <Filter20Regular />
        <span>
          <b>{r?.name ?? "…"}</b>
          <small>
            {mk?.name}
            {period ? ` · ${fmtPeriod(period)}` : ""}
          </small>
        </span>
      </button> */}

      <div className="header__end">
        {/* {r && (
          <AnimatePresence mode="wait">
            <motion.span key={r.slug} className="header__retailer" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              <BrandLogo id={r.slug} name={r.name} height={22} />
            </motion.span>
          </AnimatePresence>
        )} */}
        {/* <BrandLogo id="microsoft" height={22} className="header__ms" /> */}
        <img
          src="/c5ilogo.png"
          alt="C5I"
          className="header__ms"
          width={32}
          height={40}
        />
      </div>
      <UserMenu />

      {createPortal(
        <AnimatePresence>
          {sheet && (
            <>
              <motion.div
                className="scrim"
                onClick={() => setSheet(false)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
              <motion.div
                className="sheet"
                role="dialog"
                aria-modal="true"
                aria-label="Filters"
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 32, stiffness: 340 }}
              >
                <div className="sheet__grip" aria-hidden="true" />
                <div className="sheet__head">
                  <h2>Show results for</h2>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Close"
                    onClick={() => setSheet(false)}
                  >
                    <Dismiss24Regular />
                  </button>
                </div>
                <Filters />
                <button
                  type="button"
                  className="btn btn--primary sheet__done"
                  onClick={() => setSheet(false)}
                >
                  Done
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </header>
  );
}

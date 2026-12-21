/**
 * Header dropdown options you want to show but not allow choosing.
 * Disabled options stay in the list, greyed out with a short note, and cannot be selected.
 * Edit the lists, save, and the page updates.
 *
 * Retailer ids:  best-buy · currys · yodobashi · jb-hi-fi · ingram-micro
 * Country codes: US · CA · GB · JP · AU · DE
 */

/** The retailer the header starts on when the link names none (it takes priority over the API's default). */
export const DEFAULT_RETAILER = "best-buy"; // a US retailer, so the header starts on the Americas region

/** Retailers that cannot be chosen. */
export const DISABLED_RETAILERS: string[] = ["ingram-micro", "amazon"];

/** Countries that cannot be chosen, for every retailer. */
export const DISABLED_COUNTRIES: string[] = ["CA"];

/** Countries that cannot be chosen for one retailer only, e.g. { 'best-buy': ['CA'] }. */
export const DISABLED_COUNTRIES_BY_RETAILER: Record<string, string[]> = {};

/** How a country code is shown in the retailer list (the code itself is unchanged). */
export const COUNTRY_LABEL: Record<string, string> = { GB: "UK" };

/** Note shown under a disabled option. */
export const DISABLED_NOTE = "Not available yet";

/** Region each country belongs to. The header Region dropdown shows this name instead of the country. */
export const REGION_BY_COUNTRY: Record<string, string> = {
  US: "Americas",
  CA: "Americas",
  GB: "EMEA",
  JP: "Asia",
  AU: "Asia",
};

/** The retailer the header opens on when a region is picked (where the region has one). */
export const REGION_DEFAULT_RETAILER: Record<string, string> = { Asia: "officeworks", Americas: "best-buy", EMEA: "argos" };

/** The regions the header Region dropdown offers. */
export const REGIONS: string[] = ["Americas", "Asia", "EMEA"];

/** Regions that cannot be chosen in the header Region dropdown. */
export const DISABLED_REGIONS: string[] = [];

export const regionDisabled = (region: string) =>
  DISABLED_REGIONS.includes(region);
export const retailerDisabled = (slug: string) =>
  DISABLED_RETAILERS.includes(slug);

/** Retailers taken out of the header dropdown altogether (not shown, greyed or otherwise). */
export const HIDDEN_RETAILERS: string[] = ["yodobashi", "ingram-micro"];
export const retailerHidden = (slug: string) => HIDDEN_RETAILERS.includes(slug);
export const countryDisabled = (retailer: string, code: string) =>
  DISABLED_COUNTRIES.includes(code) ||
  (DISABLED_COUNTRIES_BY_RETAILER[retailer] ?? []).includes(code);

/**
 * LOB codes (product families, as the API names them) that cannot be chosen.
 * Surface devices is the only one open, and it is the default.
 */
export const DISABLED_SKUS: string[] = ["copilot-pc", "copilot-pcs", "windows-11", "windows-11-pcs", "m365"];

export const skuDisabled = (code: string) => DISABLED_SKUS.includes(code);
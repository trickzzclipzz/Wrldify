import type { Category } from "./api";

/**
 * Hand-curated metadata that the API doesn't provide: era display titles,
 * cover art, brand colours and the "Popular" picks shown on the home page.
 */

export interface EraMeta {
  name: string;
  title: string;
  short: string;
  cover: string;
  color: string;
}

const ND_COVER =
  "Compilation/4. Cover Art/1. Released Discography/6. NOTHING'S DIFFERENT 3/NOTHINGS DIFFERENT (SoundCloud EP).jpg";
const MAINSTREAM_COVER =
  "Compilation/4. Cover Art/1. Released Discography/23. Singles & Features/4. Mainstream Singles & Features/A Love Letter To You 3.jpg";

/** Chronological order, as the eras happened. */
export const ERAS: EraMeta[] = [
  {
    name: "Smule",
    title: "Smule",
    short: "Smule",
    cover: "/assets/smule.webp",
    color: "#c2410c",
  },
  {
    name: "jute",
    title: "JUICED UP THE EP",
    short: "JUTE",
    cover: "/assets/jute.webp",
    color: "#7c3aed",
  },
  {
    name: "SoundCloud",
    title: "SoundCloud",
    short: "SoundCloud",
    cover: "/assets/soundcloud.webp",
    color: "#ea580c",
  },
  {
    name: "TTZ",
    title: "The Twilight Zone",
    short: "TTZ",
    cover: "/assets/ttz.webp",
    color: "#334155",
  },
  {
    name: "afflictions",
    title: "Affliction",
    short: "Affliction",
    cover: "/assets/aff.webp",
    color: "#9f1239",
  },
  {
    name: "HIH 999",
    title: "Heartbroken In Hollywood 9 9 9",
    short: "HIH 999",
    cover: "/assets/hih_999.webp",
    color: "#be185d",
  },
  {
    name: "jw 999",
    title: "JuiceWRLD 9 9 9",
    short: "JW 999",
    cover: "/assets/999.webp",
    color: "#0e7490",
  },
  {
    name: "bdm",
    title: "BINGEDRINKINGMUSIC",
    short: "BDM",
    cover: "/assets/bdm.webp",
    color: "#a16207",
  },
  {
    name: "ND",
    title: "NOTHING'S DIFFERENT </3",
    short: "ND",
    cover: ND_COVER,
    color: "#4338ca",
  },
  {
    name: "GB&GR",
    title: "Goodbye & Good Riddance",
    short: "GB&GR",
    cover: "/assets/gbgr.webp",
    color: "#b91c1c",
  },
  {
    name: "Mainstream",
    title: "Mainstream Singles & Features",
    short: "Mainstream",
    cover: MAINSTREAM_COVER,
    color: "#db2777",
  },
  {
    name: "KILL'S WRLD",
    title: "KILL'S WRLD",
    short: "KILL'S WRLD",
    cover: "/assets/kills.webp",
    color: "#57534e",
  },
  {
    name: "WOD",
    title: "WRLD ON DRUGS",
    short: "WOD",
    cover: "/assets/wod.webp",
    color: "#15803d",
  },
  {
    name: "DRFL",
    title: "Death Race For Love",
    short: "DRFL",
    cover: "/assets/drfl.webp",
    color: "#b45309",
  },
  {
    name: "DRFL (TV)",
    title: "Death Race For Love (TV Mixes)",
    short: "DRFL (TV)",
    cover: "/assets/drfl_tv.webp",
    color: "#92400e",
  },
  {
    name: "OUT",
    title: "Outsiders",
    short: "Outsiders",
    cover: "/assets/outsiderz.webp",
    color: "#1d4ed8",
  },
  {
    name: "POST",
    title: "Posthumous",
    short: "Posthumous",
    cover: "/assets/posthumous.webp",
    color: "#6d28d9",
  },
  {
    name: "YouTube",
    title: "YouTube",
    short: "YouTube",
    cover: "/assets/youtube.webp",
    color: "#dc2626",
  },
];

export function eraMeta(name: string | undefined): EraMeta | undefined {
  if (!name) return undefined;
  return ERAS.find((e) => e.name === name);
}

export interface CategoryMeta {
  value: Category;
  label: string;
  blurb: string;
  color: string;
  cover: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    value: "released",
    label: "Released",
    blurb: "Every official album, EP, single and feature.",
    color: "#8d67ab",
    cover: "/assets/gbgr.webp",
  },
  {
    value: "unreleased",
    label: "Unreleased",
    blurb: "Leaks, snippets-turned-full and vault deep cuts.",
    color: "#e13300",
    cover: "/assets/outsiderz.webp",
  },
  {
    value: "unsurfaced",
    label: "Unsurfaced",
    blurb: "Known songs still locked in the vault. No audio yet.",
    color: "#1e3264",
    cover: "/assets/posthumous.webp",
  },
  {
    value: "recording_session",
    label: "Recording Sessions",
    blurb: "Studio session logs and freestyles from the booth.",
    color: "#148a08",
    cover: "/assets/wod.webp",
  },
];

export function categoryMeta(value: string | undefined) {
  return CATEGORIES.find((c) => c.value === value);
}

export function categoryLabel(value: string | undefined) {
  return categoryMeta(value)?.label ?? value ?? "";
}

/** Juice's biggest songs, matched by title against the album tracklists. */
export const POPULAR_TITLES = [
  "Lucid Dreams",
  "Robbery",
  "All Girls Are The Same",
  "Wishing Well",
  "Legends",
  "Righteous",
  "Bandit",
  "Armed And Dangerous",
  "Hear Me Calling",
  "Empty",
  "Conversations",
  "Come & Go",
  "Already Dead",
  "Black & White",
  "Fine China",
  "Smile",
];

/** Album ids featured in the home quick-picks grid. */
export const QUICK_PICK_ALBUMS = [1, 2, 3, 5, 4, 6];

/** Fallback palette for gradients when a cover colour can't be read. */
export const FALLBACK_COLORS = [
  "#5b21b6",
  "#9d174d",
  "#1e40af",
  "#047857",
  "#b45309",
  "#7c2d12",
  "#4c1d95",
  "#0f766e",
];

export function colorFromString(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return FALLBACK_COLORS[Math.abs(h) % FALLBACK_COLORS.length];
}

/** Strips "(feat. …)", "[…]" and "{…}" suffixes for loose title matching. */
export function baseTitle(name: string) {
  return name
    .replace(/\s*[([{].*$/, "")
    .trim()
    .toLowerCase();
}

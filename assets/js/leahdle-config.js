// Config for this page. The page/URL is always leahdle.html — what changes
// day to day is which puzzle is active, read from the GAME_DAYS list below.
// The on-page title/branding ("Leahdle", "Emmadle", ...) is derived
// automatically from each day's `target` — nothing to set here for that.
//
// One puzzle per calendar day, in order. Day 0 = 2026-07-28 (local time); the
// list wraps around (modulo) once you run out, so it's safe to leave short
// and add more days whenever. The engine self-checks every entry at load
// time and will console.error any start/target pair with no path between
// them through wordladder-dictionary.js, so a typo here fails loudly instead
// of shipping an unsolvable puzzle.
//
// Each entry:
//   target    - the word the chain must reach (lowercase, 4 letters).
//   start     - that day's starting word (must be in wordladder-dictionary.js,
//               lowercase, 4 letters, and reachable from `target`).
//   winImage  - path to the reveal image shown on solving that day's puzzle.
//   winQuote  - quote text shown under the reveal image (rendered inside
//               curly quotes — don't include your own quote marks).
//   winAttribution - optional "— who said it", rendered outside the quote
//               marks on its own line below. Omit to show no attribution.
//   theme     - optional CSS variable overrides for that day. Any of: bg, fg,
//               muted, tileBg, tileBorder, tileFilledBorder, accent,
//               accentFg, tileAbsent, tileAbsentFg, error, modalOverlay.
//               Omit any you don't want to change — they fall back to the
//               page's default light/dark theme. {} means "use the default
//               theme untouched."
const GAME_DAYS = [
	{
		target: "leah",
		start: "melt",
		winImage: "images/mabel_eepy.jpeg",
		winQuote: "When it comes to friendship, chalantness is the way to go.",
		winAttribution: "Alexandra 'The Nut' Nutley",
		theme: { accent: "#ab1437" },
	},
	{
		target: "leah",
		start: "hear",
		winImage: "images/sleepyFella.jpeg",
		winQuote: "When it comes to friendship, chalantness is the way to go.",
		winAttribution: "The Nut",
		theme: { accent: "#ab1437" },
	},
];

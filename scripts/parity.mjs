// Text parity: every sentence the old site showed on a page is on that page now. Reads the old pages from git
// (scripts/legacy.mjs), removes the same chrome the move removed, and looks for each block of text in the new page.
// Run after a build: node scripts/parity.mjs. Pages rewritten on purpose are listed in REWRITTEN with the reason.
import fs from "node:fs"
import path from "node:path"
import * as cheerio from "cheerio"
import { CHROME, isEyebrow, pages, read } from "./legacy.mjs"

const dist = path.resolve(import.meta.dirname, "../dist")
const REWRITTEN = {
  "/dental-logbook/": "said nothing was built yet; the app works and can be tried on the page (2026-12-28)",
  "/food-safety/": "showed October's screens and said French was planned; the app has both now and can be tried on the page (2026-12-28)",
  "/": "the company home page, rebuilt to list every product (founder, 2026-11-07)",
  "/mealime-alternative/": "named a closed rival in its title and described an older app; now forwards to /meal-planner/",
  "/torque-trails/": "the car game is not listed as a Boldsand product (founder, 2026-11-07); forwards to /",
}
// Words dropped on purpose, by page.
const DROPPED = {
  "/tools/osha-training-record/": ["Sterilizer (label)"], // a field copied from another sheet by mistake; a training record has no sterilizer
  "/tools/florida-spore-test-calculator/": ["@out", "Next spore test due — Florida"], // the result is computed in the browser now; the heading reads "in Florida", no dash (Hallmark gate 19)
  "/food-safety/": ["→ moved stock to walk-in, recheck", "— Deya", "Food businesses · Prince Edward Island"], // the first kept, shown under its check (spacing differs); the sign-off keeps the name without its dash (Hallmark gate 19); the eyebrow repeated the facts beside it (Hallmark gate 63)
  "/dental-logbook/": ["Dental offices · United States and Ontario"], // an eyebrow that repeated the facts beside it (Hallmark gate 63)
  "/torque-trails/privacy/": ["Last updated: 7 October 2026", "Privacy questions: deya@boldsand.com"], // the address is support@boldsand.com (founder, 2026-12-31), and the policy dates every change
}

// Section titles replaced by formal ones (founder, 2026-11-07: "everything should have more official titles and
// descriptions"). The sections and their words stay; only the title line changed.
const RETITLED = {
  "/food-safety/": ["This is what your team taps.", "One report, ready when they walk in.", "Paper logs fail in the same four places.", "You run the kitchen. We build the system.", "The checks you already do, done properly.", "Two kinds of food business. One logbook.", "Built around the rules in each Atlantic province.", "Straight answers.", "Call, text or email. You’ll reach Deya."],
  "/dental-logbook/": ["Paper records fail in the same places.", "What the logbook will keep.", "The checks you already do, in one record.", "United States first, then Canada.", "Straight answers.", "Tell us about your office."],
}
for (const [u, titles] of Object.entries(RETITLED)) DROPPED[u] = [...(DROPPED[u] ?? []), ...titles]

// Our own notes never reach a reader (founder: "never show buyers our research"). On 2026-12-28 nineteen pages still
// carried the row codes and file names of the notes they were written from. The codes are taken out of the old text
// before it is looked for; the sentences written again by hand stand in reworded.json, old words first.
const CODE = "(?:C03|D08|FL|GA|NJ|NY|PA|OSHA|CHK|FAQ|SUM)-\\d+[a-z]?"
const INTERNAL = new RegExp(`rule pack|(?:research|source|sources) pack|\\brow IDs?\\b|\\b(?:conflict|item) K\\d|conflict note|SOURCES\\.md|\\b${CODE}\\b|the pack['’]s (?:own|handling)|Research summary|our source notes|the pack is silent|\\bpack holds\\b|\\bthis pack\\b|\\bthe founder\\b|\\bTODO\\b|\\bTBD\\b|lorem ipsum`, "i")
const uncoded = (s) => s
  .replace(/\s*\((?:our sources pack|US sterilizer rule pack), (?:conflict|item) K\d+\)/g, "").replace(/ \(SOURCES\.md, conflict row K\d\)/g, "")
  .replace(new RegExp(`\\b${CODE} · `, "g"), "").replace(new RegExp(`(?: ·|,) (?:row )?${CODE}\\b`, "g"), "").replace(new RegExp(`rows? ${CODE}(?:, ${CODE})*$`), "")
  .replace(new RegExp(`— row ${CODE}, `, "g"), "— ").replace(new RegExp(`^(?:${CODE}(?:, )?)+$`), "").replace(new RegExp(`(?<=\\S)\\s*${CODE}$`), "")
const REWORDED = new Set(JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "reworded.json"), "utf8")).map(([old]) => old))

const norm = (s) => s.normalize("NFKC").replace(/[‘’′]/g, "'").replace(/[“”″]/g, '"').replace(/[–—−]/g, "-")
  .replace(/…/g, "...").replace(/ | /g, " ").replace(/&/g, "&").replace(/\s+/g, " ").replace(/\s+([.,;:!?)])/g, "$1").replace(/\(\s+/g, "(").trim().toLowerCase()

let missing = 0, checked = 0, reworded = 0
const left = []
for (const file of pages()) {
  const url = `/${file.replace(/index\.html$/, "")}`
  if (REWRITTEN[url]) { console.log(`  skip ${url}: ${REWRITTEN[url]}`); continue }
  const $ = cheerio.load(read(file))
  const main = $("main").length ? $("main").first() : $("body")
  main.find("header, footer, nav").remove()
  for (const sel of CHROME) main.find(sel).remove()
  main.find(".label, .eyebrow, .kicker").each((_, el) => { if (isEyebrow($, el) && !$(el).is(".kicker")) $(el).remove() })
  if ((DROPPED[url] ?? []).includes("@out")) main.find(".out").remove()
  const target = path.join(dist, url, "index.html")
  if (!fs.existsSync(target)) { console.log(`  FAIL ${url}: no new page`); missing++; continue }
  const $n = cheerio.load(fs.readFileSync(target, "utf8"))
  $n("script, style").remove()
  $n("br").replaceWith(" ") // a line break reads as a space on both sides
  const now = norm($n("main").text() + " " + $n("main input").map((_, i) => $n(i).attr("value") ?? "").get().join(" "))
  const blocks = main.find("h1, h2, h3, h4, p, li, td, th, dt, dd, caption, figcaption, summary, label, legend, blockquote").filter((_, e) => !$(e).find("p, li, h2, h3, h4, table, ul, ol").length)
  for (const b of blocks.toArray()) {
    const words = $(b).text().replace(/\s+/g, " ").trim(), text = norm(INTERNAL.test(words) ? uncoded(words) : words)
    if (REWORDED.has(words)) { reworded++; continue }
    if (text.length < 3 || (DROPPED[url] ?? []).some((d) => norm(d) === text)) continue
    checked++
    if (!now.replace(/\s/g, "").includes(text.replace(/\s/g, ""))) { missing++; left.push([words, url]); console.log(`  FAIL ${url}: missing "${$(b).text().replace(/\s+/g, " ").trim().slice(0, 110)}"`) }
    // The check above ignores spaces, so a line break lost in the move ("Date of<br>positive result" printed as
    // "Date ofpositive result") would pass it. Where the old block broke a line, the words must still be apart.
    else if ($(b).find("br").length) {
      const apart = $(b).clone().find("br").replaceWith(" ").end().text().replace(/\s+/g, " ").trim(), spaced = norm(INTERNAL.test(apart) ? uncoded(apart) : apart)
      if (!now.includes(spaced)) { missing++; console.log(`  FAIL ${url}: words joined where the old page broke the line: "${spaced.slice(0, 80)}"`) }
    }
  }
}
// Markdown that failed to render (an unclosed ** or __) shows its marks as text: none may reach a built page.
for (const f of fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith(".html"))) {
  const $n = cheerio.load(fs.readFileSync(path.join(dist, f), "utf8"))
  $n("script, style").remove()
  const t = $n("main").text()
  if (/\*\*|__\w/.test(t)) { missing++; console.log(`  FAIL ${f}: raw Markdown marks in the text: "${t.match(/.{0,40}(\*\*|__\w).{0,40}/s)[0].replace(/\s+/g, " ")}"`) }
}
for (const f of fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith(".html"))) {
  const $n = cheerio.load(fs.readFileSync(path.join(dist, f), "utf8"))
  const said = [$n("script[type='application/ld+json']").text(), $n("meta[content]").map((_, e) => $n(e).attr("content")).get().join(" "), ($n("script, style").remove(), $n("body").text())].join(" ")
  const hit = said.match(new RegExp(`.{0,50}(?:${INTERNAL.source}).{0,50}`, "is"))
  if (hit) { missing++; console.log(`  FAIL ${f}: our own notes show: "${hit[0].replace(/\s+/g, " ")}"`) }
}
if (process.argv.includes("--list")) console.log(JSON.stringify(left, null, 1))
console.log(`\n${reworded} sentences written again on purpose; ${checked} blocks of old text checked, ${missing} missing`)
process.exit(missing ? 1 : 0)

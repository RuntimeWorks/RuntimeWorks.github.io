// The list behind "Find your recipe" on /meal-planner/mealime-closed/. Mealime closed on 21 October 2026 and its recipe
// pages stayed open; this reads the addresses from Mealime's own public sitemap (robots.txt allows every reader) and
// keeps only each page's address words and number. Nothing of a recipe is copied: the finder links to Mealime's page.
//   node scripts/mealime-list.mjs            write the list, then open 50 pages at random and say how many still have a recipe
//   node scripts/mealime-list.mjs --try 5    only open pages from the written list (the weekly look); writes nothing
// Names with pork or an alcoholic drink in them are left out (the founder: halal); the page says when it has no match.
import fs from "node:fs"
import path from "node:path"

const FILE = path.resolve(import.meta.dirname, "../public/meal-planner/mealime-closed/recipes.txt")
const NO = /(^|-)(pork|bacon|ham|prosciutto|pancetta|salami|pepperoni|speck|carnitas|blt|chorizo|kielbasa|bratwurst|currywurst|wine|beer|marsala|sake|bourbon|whiskey|rum|vodka|brandy|sherry|mirin|ale|lager)(?=-|$)/
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(25_000) }); return { status: r.status, text: await r.text() } }
const only = process.argv.indexOf("--try")

if (only < 0) {
  const { status, text } = await get("https://www.mealime.com/sitemap.xml")
  const found = [...text.matchAll(/<loc>https:\/\/www\.mealime\.com\/recipes\/([a-z0-9-]+)\/(\d+)<\/loc>/g)]
  if (status !== 200 || found.length < 2000) { console.error(`Mealime's sitemap answered ${status} with ${found.length} recipes: the list stays as it is`); process.exit(1) }
  const dishes = new Map()
  for (const [, slug, id] of found) if (!dishes.has(slug)) dishes.set(slug, id) // one dish often has several pages: the first is enough
  const kept = [...dishes].filter(([slug]) => !NO.test(slug.replaceAll("wine-vinegar", "vinegar")))
  fs.writeFileSync(FILE, kept.sort(([a], [b]) => (a < b ? -1 : 1)).map(([slug, id]) => `${slug} ${id}`).join("\n") + "\n")
  console.log(`${found.length} recipe pages in Mealime's sitemap, ${dishes.size} different dishes, ${kept.length} written`)
}

const lines = fs.readFileSync(FILE, "utf8").trim().split("\n")
const n = Number(only < 0 ? 50 : process.argv[only + 1])
let open = 0
for (const line of lines.toSorted(() => Math.random() - 0.5).slice(0, n)) {
  const [slug, id] = line.split(" ")
  const { status, text } = await get(`https://www.mealime.com/recipes/${slug}/${id}`).catch((e) => ({ status: String(e), text: "" }))
  const recipe = [...text.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]) } catch { return null } }).find((j) => j?.["@type"] === "Recipe")
  if (status === 200 && recipe?.recipeIngredient?.length > 1 && recipe?.recipeInstructions?.length > 1) open++
  else console.log(`  no recipe: ${status} ${slug}/${id}`)
  await new Promise((r) => setTimeout(r, 400))
}
console.log(`${open} of ${n} pages opened with ingredients and steps, ${new Date().toISOString().slice(0, 10)}`)
if (open < n * 0.8) process.exit(1)

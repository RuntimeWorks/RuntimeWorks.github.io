// The recipe finder on /meal-planner/mealime-closed/: Mealime's recipe names from its own addresses, searched on the
// page. Nothing typed leaves the page. Tested in tests/mealime.test.ts.
export interface Dish { title: string; words: string[]; url: string }

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
/** One form for one and many: "tomatoes" and "tomato", "berries" and "berry", "noodles" and "noodle". */
export const stem = (w: string) => (w.length > 3 ? w.replace(/ies$/, "y").replace(/(o|ch|sh|ss|x)es$/, "$1").replace(/([^s])s$/, "$1") : w)
// Words people add that no recipe name is asked for by.
const SKIP = new Set(["with", "and", "the", "a", "an", "of", "in", "on", "or", "recipe", "recipes", "mealime", "from", "my", "that"])

/** One line of recipes.txt, "orange-tofu-broccoli-gf 22295", as a dish. */
export function dish(line: string): Dish {
  const [slug = "", id = ""] = line.split(" ")
  const parts = slug.split("-")
  const diet = parts.at(-1) === "gf" ? "gluten-free" : parts.at(-1) === "df" ? "dairy-free" : ""
  const name = (diet ? parts.slice(0, -1) : parts).join(" ")
  return { title: name.charAt(0).toUpperCase() + name.slice(1) + (diet ? ` (${diet})` : ""), words: [...parts, ...diet.split("-")].filter(Boolean).map(stem), url: `https://www.mealime.com/recipes/${slug}/${id}` }
}

export const typedWords = (q: string) => plain(q).split(/[^a-z0-9]+/).filter((w) => w && !SKIP.has(w)).map(stem)

/** Dishes that hold every typed word, or the start of one; whole words first, then the shorter names. */
export function find(dishes: readonly Dish[], q: string): Dish[] {
  const want = typedWords(q)
  if (want.length === 0 || want.join("").length < 2) return []
  return dishes
    .map((d) => ({ d, whole: want.filter((w) => d.words.includes(w)).length, all: want.every((w) => d.words.some((x) => x.startsWith(w))) }))
    .filter((x) => x.all)
    .sort((a, b) => b.whole - a.whole || a.d.words.length - b.d.words.length || (a.d.title < b.d.title ? -1 : 1))
    .map((x) => x.d)
}

/** The same words as a Google search inside Mealime's recipes, for what the list doesn't hold. */
export const googleFor = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`site:mealime.com/recipes ${q.trim()}`.trim())}`

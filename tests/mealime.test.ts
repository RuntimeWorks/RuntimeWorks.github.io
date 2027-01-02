import fs from "node:fs"
import path from "node:path"
import { describe, expect, test } from "vitest"
import { dish, find, googleFor, stem, typedWords } from "../src/lib/mealime"

const lines = fs.readFileSync(path.resolve(import.meta.dirname, "../public/meal-planner/mealime-closed/recipes.txt"), "utf8").trim().split("\n")
const dishes = lines.map(dish)
const page = fs.readFileSync(path.resolve(import.meta.dirname, "../src/pages/meal-planner/mealime-closed/index.astro"), "utf8")

describe("the list", () => {
  test("every line is an address word and a number, each dish once", () => {
    for (const l of lines) expect(l).toMatch(/^[a-z0-9-]+ \d+$/)
    expect(new Set(lines.map((l) => l.split(" ")[0])).size).toBe(lines.length)
  })
  test("the number on the page is the number in the list", () => expect(page).toContain(`const inList = ${lines.length}`))
  test("no name with pork or an alcoholic drink", () => expect(lines.filter((l) => /(^|-)(pork|bacon|ham|prosciutto|beer|marsala|wine(?!-vinegar))(-| )/.test(l))).toEqual([]))
})

describe("the search", () => {
  test("words in any order, one or many, with little words between", () => {
    const a = find(dishes, "orange tofu"), b = find(dishes, "Tofu with an Orange")
    expect(a.length).toBeGreaterThan(0)
    expect(b.map((d) => d.url)).toEqual(a.map((d) => d.url))
    expect(find(dishes, "tomatoes").length).toBe(find(dishes, "tomato").length)
  })
  test("every answer holds every word typed", () => {
    for (const q of ["lemon chicken", "black bean soup", "salmon rice", "jalapeño"]) {
      const got = find(dishes, q); expect(got.length, q).toBeGreaterThan(0)
      for (const d of got) for (const w of typedWords(q)) expect(d.words.some((x) => x.startsWith(w)), `${q}: ${d.title}`).toBe(true)
    }
  })
  test("half a word finds it while typing; whole words come first", () => {
    expect(find(dishes, "burri").length).toBeGreaterThan(0)
    expect(find(dishes, "pea")[0]!.words).toContain("pea")
  })
  test("nothing for nothing, and nothing invented", () => {
    for (const q of ["", " ", "x", "with the", "zzzz", "bacon"]) expect(find(dishes, q), q).toEqual([])
  })
  test("every dish can be found by its own name", () => {
    for (const d of dishes.filter((_, i) => i % 97 === 0)) expect(find(dishes, d.title).map((x) => x.url)).toContain(d.url)
  })
  test("gluten-free and dairy-free versions are named", () => {
    expect(dish("orange-tofu-gf 1").title).toBe("Orange tofu (gluten-free)")
    expect(find(dishes, "gluten free pasta").every((d) => d.words.includes("gluten"))).toBe(true)
  })
  test("odd letters do no harm in the Google address", () => {
    expect(googleFor('a"&b=c')).toBe("https://www.google.com/search?q=site%3Amealime.com%2Frecipes%20a%22%26b%3Dc")
    expect(stem("glass")).toBe("glass")
  })
})

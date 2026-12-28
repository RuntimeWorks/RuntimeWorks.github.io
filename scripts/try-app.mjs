// The sample office on /dental-logbook/try/ and the sample kitchen on /food-safety/try/, used like a visitor: each opens on a phone and a computer, asks for
// nothing outside its own folder, and leads back to the pilot. Each app's own tests are in its own repository.
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { launch } from "./browser.mjs"

const dist = path.resolve(import.meta.dirname, "../dist")
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" }
const server = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html"; const f = path.join(dist, p); if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f)) }).listen(0)
const base = `http://localhost:${server.address().port}`, browser = await launch(), bad = [], ok = (what, yes) => { console.log(`  ${yes ? "ok  " : "FAIL"} ${what}`); if (!yes) bad.push(what) }
const APPS = [
  { home: "/dental-logbook/try/", first: "Failed its spore test today.", at: "#/binder", head: /Binder/, press: "Record", back: async (p) => p.getByRole("link", { name: "Use it in your office" }).click(), to: /dental-logbook\/#pilot$/ },
  { home: "/food-safety/try/", first: "Prep fridge", at: "#/inspection", head: /Inspection/, press: "Check again", back: async (p) => { await p.getByRole("button", { name: "Demo" }).click(); await p.getByRole("link", { name: "Set up my kitchen" }).click() }, to: /food-safety\/#pilot$/ },
]
for (const a of APPS) for (const [name, width, height] of [["computer", 1280, 860], ["phone", 375, 780]]) {
  const who = `${a.home} on a ${name}`, cx = await browser.newContext({ viewport: { width, height } }), p = await cx.newPage(), asked = [], errors = []
  p.on("request", (r) => asked.push(r.url())); p.on("console", (m) => m.type() === "error" && errors.push(m.text())); p.on("pageerror", (e) => errors.push(e.message))
  await p.goto(base + a.home); await p.waitForSelector("main h1")
  ok(`${who}: its first page has something to do`, await p.getByText(a.first).first().isVisible())
  await p.getByRole("button", { name: a.press, exact: true }).nth(0).click(); await p.waitForTimeout(300); ok(`${who}: ${a.press} opens`, await p.getByRole("dialog").isVisible()); await p.keyboard.press("Escape")
  await p.goto(base + a.home + a.at); await p.waitForTimeout(400); ok(`${who}: a link into it opens`, a.head.test(await p.locator("main h1").first().innerText()))
  ok(`${who}: nothing sideways`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0)
  const out = asked.filter((u) => !u.startsWith(base + a.home)); ok(`${who}: asks for nothing outside its folder${out.length ? `: ${out[0]}` : ""}`, !out.length); ok(`${who}: no errors${errors.length ? `: ${errors[0].slice(0, 120)}` : ""}`, !errors.length)
  await a.back(p); await p.waitForURL(a.to); ok(`${who}: leads to the pilot`, await p.locator("#pilot").count() === 1)
  await cx.close()
}
await browser.close(); server.close()
console.log(bad.length ? `${bad.length} failed` : "both samples work"); process.exit(bad.length ? 1 : 0)

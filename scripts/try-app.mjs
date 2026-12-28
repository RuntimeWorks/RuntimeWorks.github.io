// The Dental Logbook's sample office on /dental-logbook/try/, used like a visitor: it opens on a phone and a computer, asks for
// nothing outside its own folder, and leads back to the pilot. Its own tests are in its own repository.
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { launch } from "./browser.mjs"

const dist = path.resolve(import.meta.dirname, "../dist"), home = "/dental-logbook/try/"
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" }
const server = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html"; const f = path.join(dist, p); if (!f.startsWith(dist) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); r.end(fs.readFileSync(f)) }).listen(0)
const base = `http://localhost:${server.address().port}`, browser = await launch(), bad = [], ok = (what, yes) => { console.log(`  ${yes ? "ok  " : "FAIL"} ${what}`); if (!yes) bad.push(what) }
for (const [name, width, height] of [["computer", 1280, 860], ["phone", 375, 780]]) {
  const cx = await browser.newContext({ viewport: { width, height } }), p = await cx.newPage(), asked = [], errors = []
  p.on("request", (r) => asked.push(r.url())); p.on("console", (m) => m.type() === "error" && errors.push(m.text())); p.on("pageerror", (e) => errors.push(e.message))
  await p.goto(base + home); await p.waitForSelector("main#main h1")
  ok(`${name}: a sterilizer with a failed spore test is on the first page`, await p.getByText("Failed its spore test today.").first().isVisible())
  await p.getByRole("button", { name: "Record", exact: true }).nth(0).click(); ok(`${name}: Record opens`, await p.getByRole("dialog").isVisible()); await p.keyboard.press("Escape")
  await p.goto(`${base}${home}#/binder`); await p.waitForSelector("main#main h1"); ok(`${name}: the binder opens from a link`, /Binder/.test(await p.locator("main#main h1").first().innerText()))
  ok(`${name}: nothing sideways`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0)
  const out = asked.filter((u) => !u.startsWith(base + home)); ok(`${name}: asks for nothing outside its folder${out.length ? `: ${out[0]}` : ""}`, !out.length); ok(`${name}: no errors${errors.length ? `: ${errors[0].slice(0, 120)}` : ""}`, !errors.length)
  await p.getByRole("link", { name: "Use it in your office" }).click(); await p.waitForURL(/dental-logbook\/#pilot$/); ok(`${name}: leads to the pilot`, await p.locator("#pilot").count() === 1)
  await cx.close()
}
await browser.close(); server.close()
console.log(bad.length ? `${bad.length} failed` : "the sample office works"); process.exit(bad.length ? 1 : 0)

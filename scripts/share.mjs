// The two pictures people see when a link to this site is shared: the first screen of the page itself, 1200 x 630.
// Run after the logo or a page's opening changes: npm run build, node scripts/serve.mjs, npm run share, npm run build.
// og-boldsand.jpg keeps its old name, because pages shared long ago still point to it.
import { launch } from "./browser.mjs"

const base = process.env.BASE ?? "http://127.0.0.1:3633"
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light", reducedMotion: "reduce" })
for (const [address, file] of [["/", "og-company.png"], ["/food-safety/", "og-boldsand.jpg"]]) {
  await page.goto(base + address, { waitUntil: "networkidle" })
  await page.waitForTimeout(500)
  await page.screenshot({ path: `public/assets/${file}`, ...(file.endsWith(".jpg") && { type: "jpeg", quality: 90 }) })
  console.log("share picture", file)
}
await browser.close()

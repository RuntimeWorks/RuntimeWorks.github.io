// Playwright's own browser when it is installed; otherwise the headless Chrome already on this Mac; otherwise Google Chrome.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { chromium } from "playwright"
function shell() {
  const base = path.join(os.homedir(), "Library/Caches/chrome-headless-shell")
  if (!fs.existsSync(base)) return undefined
  const found = fs.readdirSync(base, { recursive: true }).map(String).filter((f) => f.endsWith("/chrome-headless-shell")).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
  return found.length ? path.join(base, found.at(-1)) : undefined
}
export async function launch() {
  if (fs.existsSync(chromium.executablePath())) return chromium.launch()
  const executablePath = shell()
  return executablePath ? chromium.launch({ executablePath }) : chromium.launch({ channel: "chrome" })
}

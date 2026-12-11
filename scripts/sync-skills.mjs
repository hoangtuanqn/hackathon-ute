// Nguồn thật: .agents/skills. Copy sang chỗ từng tool đọc: Claude (.claude/skills), Antigravity (.agent/skills).
import { cpSync, rmSync, existsSync } from 'node:fs'
const src = '.agents/skills'
for (const dest of ['.claude/skills', '.agent/skills']) {
  if (existsSync(dest)) rmSync(dest, { recursive: true })
  cpSync(src, dest, { recursive: true })
  console.log(`${src} -> ${dest}`)
}

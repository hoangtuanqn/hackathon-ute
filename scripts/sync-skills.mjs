// Source of truth: .agents/skills (read natively by Antigravity and Gemini CLI).
// Claude Code only reads .claude/skills, so copy there. GEMINI.md mirrors AGENTS.md.
import { cpSync, rmSync, existsSync, copyFileSync } from 'node:fs'
const dest = '.claude/skills'
if (existsSync(dest)) rmSync(dest, { recursive: true })
cpSync('.agents/skills', dest, { recursive: true })
copyFileSync('AGENTS.md', 'GEMINI.md')
console.log(`.agents/skills -> ${dest}; AGENTS.md -> GEMINI.md`)

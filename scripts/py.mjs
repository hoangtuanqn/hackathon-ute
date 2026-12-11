// Runs the venv's python on any OS: node scripts/py.mjs <python args>
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
const py = ['ai/.venv/Scripts/python.exe', 'ai/.venv/bin/python'].find(existsSync)
if (!py) throw new Error('Missing ai/.venv. Run: npm run setup')
spawn(py, process.argv.slice(2), { stdio: 'inherit' }).on('exit', (c) => process.exit(c ?? 1))

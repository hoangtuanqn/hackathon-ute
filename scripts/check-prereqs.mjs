// Fails fast with a clear message if a required tool is missing.
import { execSync } from 'node:child_process'
const need = [
  ['node', 'node -v', 'https://nodejs.org (LTS)'],
  ['python', 'python --version', 'https://www.python.org/downloads (3.11+)'],
  ['docker', 'docker info', 'install and START Docker Desktop: https://www.docker.com/products/docker-desktop'],
]
let bad = false
for (const [name, cmd, hint] of need) {
  try { execSync(cmd, { stdio: 'ignore' }) } catch { bad = true; console.error(`MISSING: ${name} -> ${hint}`) }
}
if (bad) process.exit(1)
// CodeGraph is optional but recommended: gives AI tools a code index.
try { execSync('codegraph --version', { stdio: 'ignore' }) }
catch { try { execSync('npm i -g @colbymchenry/codegraph', { stdio: 'inherit' }) } catch { console.warn('CodeGraph install skipped (optional)') } }
try { execSync('codegraph init -y', { stdio: 'ignore' }) } catch {}

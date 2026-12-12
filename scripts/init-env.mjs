// Copies .env.example -> .env when missing, so teammates need zero config.
import { copyFileSync, existsSync } from 'node:fs'
for (const dir of ['backend', 'ai', 'mail-lab']) {
  if (!existsSync(`${dir}/.env`)) copyFileSync(`${dir}/.env.example`, `${dir}/.env`)
}

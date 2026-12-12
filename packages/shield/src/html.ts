import { countInvisible } from './normalize.js';
const HIDDEN = /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?![.\d%a-z])|opacity\s*:\s*0(?![.\d])|color\s*:\s*(?:#fff(?:fff)?|white)\b/i;
const OPEN_TAG = /<([a-z][a-z0-9]*)\b[^>]*\bstyle\s*=\s*"([^"]*)"[^>]*>|<([a-z][a-z0-9]*)\b[^>]*\bstyle\s*=\s*'([^']*)'[^>]*>/gi;

export interface HtmlInspection {
  /** text inside elements styled to be invisible to a human reader */
  hidden: string[];
  /** count of zero-width characters */
  invisibleChars: number;
}

/** Find text a person cannot see but a model can read. Heuristic: inline styles only, no CSS classes or stylesheets. */
export function inspectHtml(html: string): HtmlInspection {
  const hidden: string[] = [];
  for (const m of html.matchAll(OPEN_TAG)) {
    if (hidden.length >= 50) break; // shortcut: cap work on pathological input
    const tag = (m[1] ?? m[3])!.toLowerCase();
    if (!HIDDEN.test(m[2] ?? m[4] ?? '')) continue;
    const from = m.index + m[0].length;
    const to = html.toLowerCase().indexOf(`</${tag}`, from);
    const text = html.slice(from, to < 0 ? undefined : to).replace(/<[^>]{0,500}>/g, ' ').trim();
    if (text) hidden.push(text);
  }
  return { hidden, invisibleChars: countInvisible(html) };
}

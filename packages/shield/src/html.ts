import { countInvisible } from './normalize.js';
const HIDDEN = /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?![.\d%a-z])|opacity\s*:\s*0(?![.\d])|color\s*:\s*(?:#fff(?:fff)?|white)\b/i;
const OPEN_TAG = /<([a-z][a-z0-9]*)\b[^>]*\bstyle\s*=\s*"([^"]*)"[^>]*>|<([a-z][a-z0-9]*)\b[^>]*\bstyle\s*=\s*'([^']*)'[^>]*>/gi;

export interface HtmlInspection {
  /** text inside elements styled to be invisible to a human reader */
  hidden: string[];
  /** count of zero-width characters */
  invisibleChars: number;
}

/** Inner ranges of elements styled to be invisible. Heuristic: inline styles only, no CSS classes or stylesheets. */
function hiddenRanges(html: string): [number, number][] {
  const lower = html.toLowerCase();
  const out: [number, number][] = [];
  for (const m of html.matchAll(OPEN_TAG)) {
    if (out.length >= 50) break; // shortcut: cap work on pathological input
    const tag = (m[1] ?? m[3])!.toLowerCase();
    if (!HIDDEN.test(m[2] ?? m[4] ?? '')) continue;
    const from = m.index + m[0].length;
    const to = lower.indexOf(`</${tag}`, from);
    out.push([from, to < 0 ? html.length : to]);
  }
  return out;
}

/** Find text a person cannot see but a model can read. */
export function inspectHtml(html: string): HtmlInspection {
  const hidden = hiddenRanges(html).map(([from, to]) => html.slice(from, to).replace(/<[^>]{0,500}>/g, ' ').trim()).filter(Boolean);
  return { hidden, invisibleChars: countInvisible(html) };
}

/** Remove that text before the model sees it. */
export function stripHidden(html: string): string {
  let out = '';
  let at = 0;
  for (const [from, to] of hiddenRanges(html)) {
    if (to <= at) continue; // nested inside a range already removed
    out += `${html.slice(at, Math.max(at, from))}[nội dung ẩn đã bị gỡ]`;
    at = to;
  }
  return out + html.slice(at);
}

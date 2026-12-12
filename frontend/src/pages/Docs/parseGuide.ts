// Splits the docs file into sections, each with its explanation and its code examples, so they can sit side by side.
export interface Example { lang: string; code: string; tab: string }
export interface Block { caption: string; examples: Example[] }
export interface Section { title: string; label: string; method?: string; prose: string; blocks: Block[] }

// an optional lead-in (a "### name" heading, or a paragraph ending with ":") belongs to the code block after it
const FENCE = /(?:^(?:### (.+)|(.*:))\n\n)?^```(\w*)\n([\s\S]*?)\n```$/gm;

export function parseGuide(markdown: string): Section[] {
  return markdown.replace(/\r\n/g, '\n').split(/^## /m).slice(1).map((chunk) => {
    const title = chunk.slice(0, chunk.indexOf('\n')).trim();
    const body = chunk.slice(title.length);
    const blocks: Block[] = [];
    const prose = body.replace(FENCE, (_, heading?: string, lead?: string, lang?: string, code?: string) => {
      const example = { lang: lang || 'text', code: code!, tab: heading ?? '' };
      const last = blocks[blocks.length - 1];
      // neighbouring "### curl / Python / TypeScript" examples are one tabbed panel
      if (heading && last?.examples[0]!.tab) last.examples.push(example);
      else blocks.push({ caption: lead ?? (heading || lang !== 'json' ? '' : 'Request'), examples: [example] });
      return '';
    });
    return { title, label: title.replace(/^\d+\.\s+/, ''), method: /`(GET|POST|PATCH|PUT|DELETE) \//.exec(body)?.[1], prose: prose.trim(), blocks };
  });
}

import { useEffect, useMemo, useRef } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { marked } from 'marked';
import readme from '../../../README.md?raw';

/** GitHub's heading-anchor rule, so the README's table of contents works here too. */
function slug(text: string) {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
}

/** Pull $$…$$ and $…$ out before markdown parsing (so `_` and `\` survive), render with KaTeX, put back after. */
export function renderGuide(md: string): string {
  const math: string[] = [];
  const keep = (tex: string, display: boolean) => {
    math.push(katex.renderToString(tex.trim(), { displayMode: display, throwOnError: false }));
    return `@@MATH${math.length - 1}@@`;
  };
  const src = md
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, t) => keep(t, true))
    .replace(/\$([^$\n]+?)\$/g, (_, t) => keep(t, false));
  const html = marked.parse(src, { async: false }) as string;
  return html.replace(/@@MATH(\d+)@@/g, (_, i) => math[+i]);
}

export default function Guide() {
  const html = useMemo(() => renderGuide(readme), []);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current?.querySelectorAll('h1, h2, h3').forEach(h => { h.id = slug(h.textContent ?? ''); });
  }, [html]);

  return (
    <div className="guide-scroll">
      <article ref={ref} className="guide" dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

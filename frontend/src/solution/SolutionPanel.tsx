import { useMemo, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import type { SolutionStep } from '../types';

function Tex({ latex }: { latex: string }) {
  const html = useMemo(
    () => katex.renderToString(latex, { displayMode: true, throwOnError: false, strict: 'ignore' }),
    [latex],
  );
  return <div className="tex" dangerouslySetInnerHTML={{ __html: html }} />;
}

function copyText(steps: SolutionStep[]): string {
  return steps
    .map(s => `% ${s.title}${s.eq ? ` (Eq. ${s.eq})` : ''}\n${s.latex}${s.note ? `\n% ${s.note}` : ''}`)
    .join('\n\n');
}

interface Props {
  steps: SolutionStep[];
  title?: string;
  children?: React.ReactNode;
}

export default function SolutionPanel({ steps, title = 'Lecture solution', children }: Props) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(c => (c === key ? null : c)), 1500);
    } catch {
      setCopied('error');
    }
  }

  return (
    <section className="solution" aria-label={title}>
      <header className="solution-head">
        <h2>{title}</h2>
        <button className="btn btn-sm" onClick={() => copy('all', copyText(steps))}>
          {copied === 'all' ? 'Copied' : copied === 'error' ? 'Copy blocked' : 'Copy all as LaTeX'}
        </button>
      </header>
      {children}
      <ol className="solution-steps">
        {steps.map(s => (
          <li key={s.id} className="solution-step">
            <div className="solution-step-head">
              <span className="solution-step-title">{s.title}</span>
              {s.eq && <span className="solution-eq">({s.eq})</span>}
              <button
                className="solution-copy"
                onClick={() => copy(s.id, s.latex)}
                aria-label={`Copy LaTeX for ${s.title}`}
              >
                {copied === s.id ? 'Copied' : 'Copy'}
              </button>
            </div>
            <Tex latex={s.latex} />
            {s.note && <p className="solution-note">{s.note}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

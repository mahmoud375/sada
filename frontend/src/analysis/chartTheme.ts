export const AXIS = {
  stroke: 'var(--border)',
  tick: { fill: 'var(--text-muted)', fontSize: 11 },
};

export const GRID = {
  stroke: 'var(--border-subtle)',
};

export const TOOLTIP = {
  contentStyle: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 6,
    fontSize: 12,
    color: 'var(--text)',
    whiteSpace: 'normal' as const,
    maxWidth: 240,
  },
  labelStyle: { color: 'var(--text)' },
  wrapperStyle: { maxWidth: 'calc(100% - 16px)', zIndex: 10 },
};

export const COLORS = {
  accent: 'var(--accent)',
  good: 'var(--good)',
  caution: 'var(--caution)',
  bad: 'var(--bad)',
  muted: 'var(--text-muted)',
  text: 'var(--text)',
  hoverFill: 'var(--panel-hover)',
};

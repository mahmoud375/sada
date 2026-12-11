import { useState } from 'react';
import type { WizardAnswers } from './types';
import Wizard from './wizard/Wizard';
import Workspace, { type WorkspaceStart } from './workspace/Workspace';
import Verification from './verify/Verification';
import Guide from './guide/Guide';

type Screen = 'wizard' | 'workspace' | 'verification' | 'guide';

export default function App() {
  const [screen, setScreen] = useState<Screen>('wizard');
  const [wizardAnswers, setWizardAnswers] = useState<WizardAnswers | null>(null);
  const [start, setStart] = useState<{ key: number; value: WorkspaceStart } | null>(null);

  function open(value: WorkspaceStart) {
    setStart(s => ({ key: (s?.key ?? 0) + 1, value }));
    setScreen('workspace');
  }

  const tab = (id: Screen, label: React.ReactNode) => (
    <button className={`nav-tab${screen === id ? ' active' : ''}`} aria-current={screen === id ? 'page' : undefined}
      onClick={() => setScreen(id)}>{label}</button>
  );

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-brand">
          Sada<span className="app-brand-ar"> · <span lang="ar">صدى</span></span>
        </span>
        <nav className="app-nav" aria-label="Primary">
          {tab('wizard', 'Room setup')}
          {tab('workspace', 'Workspace')}
          {tab('verification', <>Verify<span className="nav-tab-extra"> (Lecture 6)</span></>)}
          {tab('guide', 'Guide')}
        </nav>
      </header>
      <main className="app-main">
        {screen === 'wizard' && (
          <Wizard initialAnswers={wizardAnswers ?? undefined}
            onComplete={a => { setWizardAnswers(a); open({ kind: 'answers', answers: a }); }} />
        )}
        {screen === 'workspace' && start && <Workspace key={start.key} start={start.value} />}
        {screen === 'workspace' && !start && (
          <div className="screen-placeholder">
            <p>Answer the room setup questions first, or open a lecture problem from Verify.</p>
          </div>
        )}
        {screen === 'verification' && (
          <Verification onOpen={(room, note, printed) => open({ kind: 'preset', room, note, printed })} />
        )}
        {screen === 'guide' && <Guide />}
      </main>
    </div>
  );
}

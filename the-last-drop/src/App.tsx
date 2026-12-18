import React, { useCallback, useEffect, useState } from 'react';
import { CAMPAIGN } from './config/campaign';
import { AmbientEmbers } from './components/AmbientEmbers';
import { DropStage } from './components/DropStage';
import { ShareModal } from './components/ShareModal';
import { SupportModal } from './components/SupportModal';

type Screen = 'arrival' | 'write' | 'release' | 'end';

export function App() {
  // User writing exists strictly in React memory — never stored, logged, or transmitted.
  const [screen, setScreen] = useState<Screen>('arrival');
  const [draft, setDraft] = useState('');
  const [activeReleaseText, setActiveReleaseText] = useState('');
  const [error, setError] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  // Subtle ambient amber spotlight following pointer on desktop
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      document.documentElement.style.setProperty('--mx', `${x.toFixed(1)}%`);
      document.documentElement.style.setProperty('--my', `${y.toFixed(1)}%`);
    };
    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, []);

  useEffect(() => {
    window.Telegram?.WebApp?.ready?.();
  }, []);

  const handleDrop = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      setError('Write something you are ready to leave behind first.');
      return;
    }
    setError('');
    setActiveReleaseText(trimmed);
    setDraft('');
    setScreen('release');
  };

  const handleReleaseComplete = useCallback(() => {
    setScreen('end');
  }, []);

  const handleBeginAgain = () => {
    setDraft('');
    setActiveReleaseText('');
    setError('');
    setShareOpen(false);
    setScreen('write');
  };

  const handleReturnHome = () => {
    setDraft('');
    setActiveReleaseText('');
    setError('');
    setShareOpen(false);
    setScreen('arrival');
  };

  return (
    <>
      {screen === 'arrival' && (
        <div className="arrival-backdrop" aria-hidden="true">
          <img src={CAMPAIGN.videoPoster} alt="" />
        </div>
      )}

      {screen !== 'release' && <AmbientEmbers />}

      <div className="ambient-glow" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />
      <div className="edge-vignette" aria-hidden="true" />

      {screen !== 'release' && (
        <header className="topbar">
          <button
            type="button"
            className="brand-mark"
            onClick={handleReturnHome}
            aria-label="THE LAST DROP home"
          >
            <span className="brand-drop" aria-hidden="true" />
            <span>{CAMPAIGN.brand}</span>
          </button>

          <button
            type="button"
            className="support-chip"
            onClick={() => setSupportOpen(true)}
          >
            Support ⭐
          </button>
        </header>
      )}

      <main className="stage">
        {screen === 'arrival' && (
          <section className="screen arrival-screen" aria-label="Arrival">
            <div className="arrival-orb" aria-hidden="true">
              <div className="arrival-orb-ring" />
              <div className="arrival-orb-ring second" />
              <div className="arrival-orb-core" />
            </div>

            <div className="arrival-beam" aria-hidden="true" />

            <p className="eyebrow">{CAMPAIGN.eyebrow}</p>
            <h1 className="arrival-title">{CAMPAIGN.brand}</h1>
            <p className="arrival-quote">&ldquo;{CAMPAIGN.arrivalQuote}&rdquo;</p>

            <button
              type="button"
              className="btn-primary btn-luminous"
              onClick={() => {
                setError('');
                setScreen('write');
              }}
            >
              <span>{CAMPAIGN.arrivalCta}</span>
            </button>

            <div className="horizon-line" aria-hidden="true" />
          </section>
        )}

        {screen === 'write' && (
          <section className="screen" aria-label="Write what you are leaving behind">
            <p className="eyebrow">Private &amp; Ephemeral</p>
            <h1 className="write-prompt">{CAMPAIGN.writePrompt}</h1>

            <div className="write-wrap">
              <div className="letter-surface">
                <label
                  htmlFor="releaseInput"
                  style={{
                    position: 'absolute',
                    width: 1,
                    height: 1,
                    overflow: 'hidden',
                    clip: 'rect(0,0,0,0)',
                  }}
                >
                  {CAMPAIGN.writePrompt}
                </label>
                <textarea
                  id="releaseInput"
                  className="letter-textarea"
                  rows={5}
                  maxLength={CAMPAIGN.maxChars}
                  placeholder={CAMPAIGN.writePlaceholder}
                  value={draft}
                  autoFocus
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (error && e.target.value.trim()) setError('');
                  }}
                />
                <div className="letter-meta">
                  <span>Stays on this device</span>
                  <span
                    className={`char-count ${
                      draft.length >= CAMPAIGN.maxChars - 120 ? 'near' : ''
                    }`}
                  >
                    {draft.length} / {CAMPAIGN.maxChars}
                  </span>
                </div>
              </div>

              <p className="privacy-whisper">
                <span className="privacy-dot" aria-hidden="true" />
                {CAMPAIGN.privacyMessage}
              </p>

              <button type="button" className="btn-primary btn-luminous" onClick={handleDrop}>
                <span>{CAMPAIGN.writeCta}</span>
              </button>

              <div className="validation-msg" role="alert">
                {error}
              </div>

              <button type="button" className="btn-ghost" onClick={handleReturnHome}>
                Back
              </button>
            </div>
          </section>
        )}

        {screen === 'release' && (
          <DropStage text={activeReleaseText} onComplete={handleReleaseComplete} />
        )}

        {screen === 'end' && (
          <section className="screen" aria-label="Release complete">
            <div className="end-ring" aria-hidden="true">
              <span className="end-ring-core" />
            </div>
            <h1 className="end-headline">{CAMPAIGN.endHeadline}</h1>
            <p className="end-subheading">{CAMPAIGN.endSubheading}</p>

            <div className="end-actions">
              <button
                type="button"
                className="btn-primary btn-luminous"
                onClick={handleBeginAgain}
              >
                <span>{CAMPAIGN.endCta}</span>
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShareOpen(true)}>
                {CAMPAIGN.shareCta}
              </button>
            </div>

            <div className="support-divider">
              <p className="support-copy">{CAMPAIGN.supportHeading}</p>
              <button
                type="button"
                className="btn-support"
                onClick={() => setSupportOpen(true)}
              >
                {CAMPAIGN.supportCta}
              </button>
            </div>
          </section>
        )}
      </main>

      <ShareModal
        open={shareOpen}
        userText={activeReleaseText}
        onClose={() => setShareOpen(false)}
      />

      <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} />
    </>
  );
}

export default App;

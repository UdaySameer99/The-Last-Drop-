import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CAMPAIGN } from '../config/campaign';

interface DropStageProps {
  text: string;
  onComplete: () => void;
}

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/**
 * Screen 3 — THE RELEASE
 * Plays the actual uploaded 29585.mp4 (/drop-ritual.mp4) with zero Sound On/Off clutter.
 * Attempts audio playback directly; falls back silently to muted only if the browser blocks it.
 */
export const DropStage: React.FC<DropStageProps> = ({ text, onComplete }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const echoRef = useRef<HTMLVideoElement | null>(null);
  const wordsRef = useRef<HTMLDivElement | null>(null);
  const curtainRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);

  const [caption, setCaption] = useState('RELEASING');
  const [loadError, setLoadError] = useState('');
  const finishedRef = useRef(false);

  const fontSizeStyle = useMemo(() => {
    const len = text.length;
    if (len <= 45) return 'clamp(1.75rem, 5.2vw, 2.55rem)';
    if (len <= 110) return 'clamp(1.4rem, 3.8vw, 2rem)';
    if (len <= 240) return 'clamp(1.12rem, 2.9vw, 1.48rem)';
    return 'clamp(0.95rem, 2.3vw, 1.18rem)';
  }, [text]);

  const displayExcerpt = useMemo(() => {
    const clean = text.trim();
    if (clean.length <= 360) return clean;
    return `${clean.slice(0, 357)}…`;
  }, [text]);

  useEffect(() => {
    const video = videoRef.current;
    const echo = echoRef.current;
    if (!video) return;

    let active = true;
    let rafId = 0;
    let currentCaption = 'RELEASING';
    finishedRef.current = false;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const finishOnce = () => {
      if (!active || finishedRef.current) return;
      finishedRef.current = true;
      onComplete();
    };

    const syncFrame = () => {
      if (!active || !video) return;
      const dur =
        video.duration && Number.isFinite(video.duration)
          ? video.duration
          : CAMPAIGN.videoDurationSec;
      const p = clamp(video.currentTime / dur);

      if (progressRef.current) {
        progressRef.current.style.width = `${p * 100}%`;
      }

      const wordsEl = wordsRef.current;
      if (wordsEl) {
        let opacity = 0;
        let translateY = -28;
        let scale = 1;
        let blur = 0;

        if (prefersReduced) {
          opacity = p < 0.45 ? 1 : clamp(1 - (p - 0.45) / 0.15);
        } else if (p < 0.10) {
          const inP = clamp(p / 0.10);
          opacity = inP;
          translateY = -18 - inP * 10;
          blur = (1 - inP) * 4;
        } else if (p < 0.20) {
          opacity = 1;
          translateY = -28 + clamp((p - 0.10) / 0.10) * 14;
        } else if (p < 0.30) {
          const dropP = clamp((p - 0.20) / 0.10);
          opacity = 1 - dropP * 0.28;
          translateY = -14 + dropP * 46;
          scale = 1 - dropP * 0.08;
          blur = dropP * 1.8;
        } else if (p < 0.56) {
          const subP = clamp((p - 0.30) / 0.26);
          opacity = (1 - subP) * 0.72;
          translateY = 32 + subP * 68;
          scale = 0.92 - subP * 0.16;
          blur = 1.8 + subP * 12;
        }

        wordsEl.style.opacity = String(opacity);
        wordsEl.style.transform = `translate3d(0, ${translateY}px, 0) scale(${scale})`;
        wordsEl.style.filter = blur > 0.05 ? `blur(${blur}px)` : 'none';
      }

      if (curtainRef.current) {
        const fadeOut = p > 0.86 ? clamp((p - 0.86) / 0.14) : 0;
        curtainRef.current.style.opacity = String(fadeOut);
      }

      const nextCaption =
        p < 0.20 ? 'RELEASING' : p < 0.36 ? 'LETTING GO' : p < 0.65 ? 'DISSOLVING' : '';

      if (nextCaption !== currentCaption) {
        currentCaption = nextCaption;
        setCaption(nextCaption);
      }

      if (echo && Math.abs(echo.currentTime - video.currentTime) > 0.22) {
        echo.currentTime = video.currentTime;
      }

      rafId = requestAnimationFrame(syncFrame);
    };

    const handleError = () => {
      if (!active) return;
      setLoadError('The release video could not be played on this device.');
    };

    const handleEnded = () => finishOnce();

    video.addEventListener('error', handleError);
    video.addEventListener('ended', handleEnded);

    video.currentTime = 0;
    video.muted = false;
    if (echo) {
      echo.currentTime = 0;
      echo.muted = true;
    }

    const startPlayback = async () => {
      try {
        await video.play();
        if (echo) echo.play().catch(() => {});
        if (active) rafId = requestAnimationFrame(syncFrame);
      } catch {
        // Browser blocked autoplay with audio — fall back silently to muted
        video.muted = true;
        try {
          await video.play();
          if (echo) echo.play().catch(() => {});
          if (active) rafId = requestAnimationFrame(syncFrame);
        } catch {
          if (active) setLoadError('Tap below to begin the release video.');
        }
      }
    };

    startPlayback();

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      video.removeEventListener('error', handleError);
      video.removeEventListener('ended', handleEnded);
      video.pause();
      if (echo) echo.pause();
    };
  }, [onComplete]);

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    setLoadError('');
    video.muted = false;
    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
    echoRef.current?.play().catch(() => {});
  };

  return (
    <section className="release-stage" aria-label="Releasing what you wrote" aria-live="polite">
      <video
        ref={echoRef}
        className="video-ambient-echo"
        src={CAMPAIGN.videoSrc}
        playsInline
        muted
        preload="auto"
        aria-hidden="true"
      />

      <div className="video-frame">
        <video
          ref={videoRef}
          className="release-video"
          src={CAMPAIGN.videoSrc}
          poster={CAMPAIGN.videoPoster}
          playsInline
          preload="auto"
          aria-label="Cinematic release sequence"
        />
        <div className="video-edge-mask" aria-hidden="true" />

        <div ref={wordsRef} className="synced-words-layer" aria-hidden="true">
          <div className="synced-words-inner" style={{ fontSize: fontSizeStyle }}>
            {displayExcerpt}
          </div>
        </div>
      </div>

      <div ref={curtainRef} className="blackout-curtain" aria-hidden="true" />

      <div className="release-hud-top" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="hud-pill" onClick={onComplete}>
          Skip
        </button>
      </div>

      {loadError && (
        <div className="video-error-box" role="alert">
          <p>{loadError}</p>
          <div className="end-actions" style={{ marginBottom: 0 }}>
            <button type="button" className="btn-primary" onClick={handleManualPlay}>
              Play Video
            </button>
            <button type="button" className="btn-ghost" onClick={onComplete}>
              Continue
            </button>
          </div>
        </div>
      )}

      <div className="release-caption" style={{ opacity: caption ? 1 : 0 }}>
        {caption}
      </div>

      <div className="release-progress-track" aria-hidden="true">
        <div ref={progressRef} className="release-progress-fill" />
      </div>
    </section>
  );
};

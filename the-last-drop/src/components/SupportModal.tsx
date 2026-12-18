import React, { useEffect, useRef, useState } from 'react';
import { CAMPAIGN } from '../config/campaign';

interface SupportModalProps {
  open: boolean;
  onClose: () => void;
}

type SupportStep = 'pay' | 'awaiting' | 'thankyou';

interface TelegramWebApp {
  openInvoice?: (url: string, callback?: (status: string) => void) => void;
  ready?: () => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

const STAR_SUGGESTIONS = [25, 50, 100, 200, 500] as const;

/**
 * Direct, frictionless Telegram Stars (XTR) contribution modal.
 * - Quick suggestion pills (25, 50, 100, 200, 500) + Custom input
 * - Direct one-click pay (no extra "Review" screen, no "Maybe later" button)
 * - Backend webhook remains the sole source of truth for payment success
 */
export const SupportModal: React.FC<SupportModalProps> = ({ open, onClose }) => {
  const [step, setStep] = useState<SupportStep>('pay');
  const [rawAmount, setRawAmount] = useState('');
  const [customMode, setCustomMode] = useState(false);
  const [activeAmount, setActiveAmount] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [invoiceUrl, setInvoiceUrl] = useState('');
  const [orderId, setOrderId] = useState('');
  const [chargeId, setChargeId] = useState('');
  const pollRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopPolling();
      return;
    }
    setError('');
  }, [open]);

  useEffect(() => () => stopPolling(), []);

  useEffect(() => {
    if (step !== 'awaiting' || !orderId) return;

    const checkStatus = async () => {
      try {
        const res = await fetch(
          `${CAMPAIGN.apiBaseUrl}/api/stars/status?orderId=${encodeURIComponent(orderId)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          status?: 'pending' | 'paid' | 'failed';
          chargeId?: string;
        };
        if (data.status === 'paid') {
          stopPolling();
          setChargeId(data.chargeId ?? '');
          setStep('thankyou');
        } else if (data.status === 'failed') {
          stopPolling();
          setError('Payment was not completed. No Stars were charged.');
          setStep('pay');
        }
      } catch {
        // Retry silently while user completes payment inside Telegram
      }
    };

    checkStatus();
    pollRef.current = window.setInterval(checkStatus, 2500);
    return () => stopPolling();
  }, [step, orderId]);

  if (!open) return null;

  const trimmed = rawAmount.trim();
  const parsedAmount = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
  const isValidPreview =
    Number.isSafeInteger(parsedAmount) &&
    parsedAmount >= CAMPAIGN.minStars &&
    parsedAmount <= CAMPAIGN.maxStars;

  const handleSelectSuggestion = (amount: number) => {
    setCustomMode(false);
    setRawAmount(String(amount));
    if (error) setError('');
  };

  const handleSelectCustom = () => {
    setCustomMode(true);
    if (STAR_SUGGESTIONS.includes(parsedAmount as (typeof STAR_SUGGESTIONS)[number])) {
      setRawAmount('');
    }
    if (error) setError('');
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handlePayNow = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!trimmed) {
      setError('Enter the number of Stars to pay.');
      return;
    }
    if (!/^\d+$/.test(trimmed)) {
      setError('Enter a positive whole number of Stars.');
      return;
    }
    if (parsedAmount < CAMPAIGN.minStars) {
      setError(`Minimum is ${CAMPAIGN.minStars} Star.`);
      return;
    }
    if (parsedAmount > CAMPAIGN.maxStars) {
      setError(`Maximum per payment is ${CAMPAIGN.maxStars.toLocaleString()} Stars.`);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch(`${CAMPAIGN.apiBaseUrl}/api/stars/create-invoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parsedAmount }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        invoiceLink?: string;
        orderId?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(
          data.error ??
            'Payments are not connected yet. Set TELEGRAM_BOT_TOKEN on your backend server.'
        );
        return;
      }

      if (!data.invoiceLink || !data.orderId) {
        setError('Could not open Telegram invoice. Please try again.');
        return;
      }

      setActiveAmount(parsedAmount);
      setInvoiceUrl(data.invoiceLink);
      setOrderId(data.orderId);
      setStep('awaiting');

      const tgWebApp = window.Telegram?.WebApp;
      if (tgWebApp && typeof tgWebApp.openInvoice === 'function') {
        tgWebApp.openInvoice(data.invoiceLink, (callbackStatus) => {
          if (callbackStatus === 'cancelled') {
            stopPolling();
            setError('Payment cancelled.');
            setStep('pay');
          } else if (callbackStatus === 'failed') {
            stopPolling();
            setError('Payment could not be completed.');
            setStep('pay');
          }
        });
      } else {
        window.open(data.invoiceLink, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setError('Payment server is unreachable right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    stopPolling();
    setStep('pay');
    setError('');
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supportModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <span className="modal-title" id="supportModalTitle">
            Support THE LAST DROP
          </span>
          <button
            type="button"
            className="modal-close"
            onClick={handleClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {step === 'pay' && (
          <form onSubmit={handlePayNow} noValidate>
            <p className="support-intro">{CAMPAIGN.supportHeading}</p>

            <div className="stars-presets" role="group" aria-label="Star amount suggestions">
              {STAR_SUGGESTIONS.map((amt) => {
                const active = !customMode && parsedAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    className={`stars-preset-btn ${active ? 'active' : ''}`}
                    aria-pressed={active}
                    onClick={() => handleSelectSuggestion(amt)}
                  >
                    {amt} ★
                  </button>
                );
              })}
              <button
                type="button"
                className={`stars-preset-btn ${
                  customMode ||
                  (isValidPreview &&
                    !STAR_SUGGESTIONS.includes(parsedAmount as (typeof STAR_SUGGESTIONS)[number]))
                    ? 'active'
                    : ''
                }`}
                aria-pressed={
                  customMode ||
                  (isValidPreview &&
                    !STAR_SUGGESTIONS.includes(parsedAmount as (typeof STAR_SUGGESTIONS)[number]))
                }
                onClick={handleSelectCustom}
              >
                Custom
              </button>
            </div>

            <label className="stars-label" htmlFor="starsAmountInput">
              {CAMPAIGN.supportInputLabel}
            </label>
            <div className="stars-input-wrap">
              <input
                ref={inputRef}
                id="starsAmountInput"
                className="stars-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                placeholder="0"
                value={rawAmount}
                onChange={(e) => {
                  setCustomMode(false);
                  setRawAmount(e.target.value);
                  if (error) setError('');
                }}
              />
              <span className="stars-unit">XTR ★</span>
            </div>

            {error && (
              <p className="stars-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn-primary btn-gold-fill"
              style={{ width: '100%', marginTop: 24 }}
              disabled={loading}
            >
              {loading
                ? 'Opening Telegram…'
                : isValidPreview
                  ? `PAY ${parsedAmount.toLocaleString()} ${parsedAmount === 1 ? 'STAR' : 'STARS'} ⭐`
                  : 'PAY WITH STARS ⭐'}
            </button>
          </form>
        )}

        {step === 'awaiting' && (
          <div className="thankyou-box">
            <div className="thankyou-star" aria-hidden="true">
              ★
            </div>
            <p className="thankyou-title">Complete in Telegram</p>
            <p className="thankyou-detail">
              Waiting for Telegram to confirm{' '}
              <strong>
                {activeAmount !== null ? activeAmount.toLocaleString() : ''} Stars (XTR)
              </strong>
              .
            </p>
            {invoiceUrl && (
              <a
                href={invoiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary btn-gold-fill"
                style={{ width: '100%', textDecoration: 'none' }}
              >
                Open Payment in Telegram
              </a>
            )}
          </div>
        )}

        {step === 'thankyou' && (
          <div className="thankyou-box">
            <div className="thankyou-star" aria-hidden="true">
              ★
            </div>
            <p className="thankyou-title">{CAMPAIGN.supportThankYou}</p>
            <p className="thankyou-detail">
              Received{' '}
              <strong>
                {activeAmount !== null ? activeAmount.toLocaleString() : ''} Telegram{' '}
                {activeAmount === 1 ? 'Star' : 'Stars'}
              </strong>
              {chargeId ? (
                <>
                  <br />
                  Receipt: <code style={{ fontSize: 11 }}>{chargeId}</code>
                </>
              ) : null}
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleClose}
              style={{ width: '100%' }}
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

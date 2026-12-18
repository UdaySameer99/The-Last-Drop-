import React, { useEffect, useRef, useState } from 'react';
import { CAMPAIGN } from '../config/campaign';
import { drawShareCard } from '../utils/shareCard';

interface ShareModalProps {
  open: boolean;
  userText: string;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ open, userText, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [includeText, setIncludeText] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (open) {
      setIncludeText(false);
      setStatus('');
    }
  }, [open]);

  useEffect(() => {
    if (open && canvasRef.current) {
      drawShareCard(canvasRef.current, { includeUserText: includeText, userText });
    }
  }, [open, includeText, userText]);

  if (!open) return null;

  const getBlob = () =>
    new Promise<Blob | null>((resolve) =>
      canvasRef.current ? canvasRef.current.toBlob(resolve, 'image/png') : resolve(null)
    );

  const handleDownload = async () => {
    const blob = await getBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'the-last-drop.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setStatus('9:16 image saved to your device.');
  };

  const handleShare = async () => {
    const blob = await getBlob();
    if (!blob) return;
    const file = new File([blob], 'the-last-drop.png', { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: CAMPAIGN.brand,
          text: CAMPAIGN.shareCaption,
        });
        setStatus('Shared.');
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: CAMPAIGN.brand,
          text: CAMPAIGN.shareCaption,
        });
        setStatus('Shared.');
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    await handleDownload();
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(CAMPAIGN.shareCaption);
        setStatus('Caption copied.');
      }
    } catch {
      setStatus('Copy not supported on this browser.');
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shareModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <span className="modal-title" id="shareModalTitle">
            9:16 Share Keepsake
          </span>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Close share dialog"
          >
            ×
          </button>
        </div>

        <div className="preview-frame">
          <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>

        {userText.trim() && (
          <label className="optin-box">
            <input
              type="checkbox"
              checked={includeText}
              onChange={(e) => setIncludeText(e.target.checked)}
            />
            <span className="optin-copy">
              Include my words on this image
              <small>Off by default. Your words are never placed in any URL.</small>
            </span>
          </label>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={handleShare}>
            Share for Stories / Chat
          </button>
          <button type="button" className="btn-secondary" onClick={handleDownload}>
            Download 9:16 PNG
          </button>
          <button type="button" className="btn-ghost" onClick={handleCopy}>
            Copy Share Message
          </button>
        </div>
        <div className="share-status" role="status">
          {status}
        </div>
      </div>
    </div>
  );
};

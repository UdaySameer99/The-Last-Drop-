/**
 * Central configuration for THE LAST DROP.
 * Copy, video timing, privacy rules, and Telegram Stars boundaries live here.
 */
export const CAMPAIGN = {
  brand: 'THE LAST DROP',
  eyebrow: 'A Ritual of Release',

  // Screen 1 — Arrival
  arrivalQuote: 'Some things are not meant to be carried forever.',
  arrivalCta: 'LET IT GO',

  // Screen 2 — Write
  writePrompt: 'What are you ready to leave behind?',
  writePlaceholder: 'Write it here. Nobody needs to see it.',
  writeCta: 'DROP IT',
  privacyMessage: "Your words stay on this device. We don't store them.",
  maxChars: 2000,

  // Screen 3 — Release (actual 29585.mp4 integrated as /drop-ritual.mp4)
  videoSrc: '/drop-ritual.mp4',
  videoPoster: '/drop-poster.jpg',
  videoDurationSec: 10.027,

  // Screen 4 — The End
  endHeadline: 'IT ENDS HERE.',
  endSubheading: "You don't have to carry it anymore.",
  endCta: 'BEGIN AGAIN',

  // Optional Sharing (never includes user text unless explicitly opted in)
  shareCta: 'Share this release',
  shareCaption: 'I decided to leave something behind. THE LAST DROP.',
  shareSignature: 'THE LAST DROP',

  // Optional Telegram Stars Support (XTR) — custom amount only, no fixed packages
  supportHeading: 'Help us keep this experience alive.',
  supportCta: 'SUPPORT THE PROJECT ⭐',
  supportInputLabel: 'Enter the number of Stars you want to contribute.',
  supportThankYou: 'Thank you for keeping THE LAST DROP alive.',
  minStars: 1,
  maxStars: 100000,
  // Backend API base URL (empty = same origin; override with VITE_API_BASE_URL for split hosting)
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, ''),
} as const;

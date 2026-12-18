# Creator Payout Guide — Telegram Stars (`XTR`)

This guide explains how **Telegram Stars** collected through THE LAST DROP are received, tracked, and withdrawn using Telegram's official mechanism.

> **Important:** THE LAST DROP does **not** invent a payout API and does **not** promise direct INR bank withdrawal from Telegram. All payouts happen solely through Telegram's official **Fragment** platform.

---

## 1. How Stars Are Credited

When a visitor completes a custom Stars contribution:
1. Your backend creates an official invoice link using `createInvoiceLink` with `currency: "XTR"` and `provider_token: ""`.
2. Telegram sends `pre_checkout_query` to your webhook; your backend validates the exact amount and replies within 10 seconds.
3. Telegram charges the visitor and sends `successful_payment` to your webhook with a unique `telegram_payment_charge_id`.
4. Eligible Stars are credited **directly to your bot's Telegram Stars balance**.

---

## 2. How to Check Your Bot's Stars Balance & Payments

- **In Telegram:** Open **@BotFather** → select your bot → **Balance** (or **Bot Settings → Balance**).
- **Via Official Bot API:** Call `getStarTransactions` with your bot token from your backend or CLI to reconcile transactions and inspect every `telegram_payment_charge_id`.
- **Issuing a Refund:** You can refund any transaction using Telegram's official `refundStarPayment(user_id, telegram_payment_charge_id)` API method. Keep your stored charge IDs for reconciliation and support.

---

## 3. Official Withdrawal Rules & Eligibility

Based on Telegram's official Bot API / Stars documentation:

- **Withdrawal platform:** **Fragment** (`fragment.com`) — connected through your bot's balance screen in Telegram.
- **Minimum withdrawal balance:** **1,000 Stars**.
- **Holding period:** **21 days** after Stars are earned before they become eligible for withdrawal (covers store chargeback/refund windows).
- **Payout asset:** Cryptocurrency (**TON / Gram**) sent to a self-custody TON wallet you control. **Telegram does not pay out Stars directly to Indian bank accounts or UPI.**
- **Reference payout value:** Approximately **\$0.013 USD per Star** on withdrawal (buyers may pay more depending on Apple/Google App Store fees, regional pricing, and taxes).
- **Two-step verification:** Must be enabled on the Telegram account owning the bot before initiating a withdrawal.
- **Conversion to INR & Taxes:** To convert received TON/Gram to INR, you would transfer/sell it separately on a compliant exchange and account for any applicable local taxes and reporting obligations.

---

## 4. Security Reminders

- Never share or commit your `TELEGRAM_BOT_TOKEN` or `TELEGRAM_WEBHOOK_SECRET`.
- Never trust frontend payment callbacks (`openInvoice` status) without backend `successful_payment` webhook confirmation.
- Never claim a payment has been **withdrawn** when it has only been **received** in the bot's balance.

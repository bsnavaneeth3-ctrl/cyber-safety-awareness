# SafeShield — Cyber Safety & Digital Fraud Awareness

An interactive, accessible web application educating **students** and **senior citizens** on common online scams and safe digital practices.

## Pages & Flow
1. **`index.html`** — **1st Starting Page (Login)**: Sign in with your verified email or phone number, password, and 2-step OTP verification.
2. **`register.html`** — **Register Page**: Create an account using email or phone number with 6-digit OTP verification.
3. **`forgot-password.html`** — **Forgot Password Page**: Verify registered email or phone number with a 6-digit OTP and reset your password.
4. **`app.html`** — **Main SafeShield Application** (protected by auth guard; opens after login):
   - **Audience Tracks**: Tailored guidance for *Everyone*, *Students & Youth*, and *Senior Citizens*.
   - **Accessibility Toolbar**: Adjustable text sizes (`A`, `A+`, `A++`), High Contrast mode, and Web Speech Read-Aloud (`Test Audio` / `Listen` / `Stop Audio`).
   - **Scam Encyclopedia (`#scams`)**: Searchable and filterable guide covering UPI Collect fraud, "Digital Arrest" calls, fake KYC alerts, internship/job fee scams, scholarship phishing, screen-sharing traps, AI voice cloning, and more.
   - **"Spot the Scam" Simulator (`#simulator`)**: Interactive SMS, WhatsApp, email, and phone script scenarios with instant clue breakdowns.
   - **Suspicious Message & Link Checker (`#checker`)**: Client-side heuristic analyzer highlighting suspicious links, OTP/PIN requests, remote-access apps, and urgency tactics.
   - **Safe Digital Practices Checklist & Quiz (`#practices`, `#quiz`)**: Per-account `localStorage` habit tracker, 8-question scenario quiz, printable Family Safety Quick Reference Card, and Emergency Response Plan (`1930` / `cybercrime.gov.in`).

## OTP Verification Modes (`auth-config.js`)
- **Default (Static GitHub Pages / Offline)**: Generates timed 6-digit verification codes locally in Demo OTP Mode.
- **Live Email Inbox OTP (Optional)**: Add your free [EmailJS](https://www.emailjs.com/) Public Key, Service ID, and Template ID in `auth-config.js` to send real 6-digit OTP emails directly to users' email inboxes.
- **Live Phone SMS OTP**: Static websites cannot safely store SMS gateway secrets in client code; real SMS delivery requires connecting an authentication/SMS backend such as Firebase Authentication or Supabase Auth.

## Running Locally
Open `index.html` directly in any modern browser, or run:

```bash
python -m http.server 8000
```

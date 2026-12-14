/* ==========================================================================
   SafeShield — Optional Live Email / SMS OTP Configuration
   --------------------------------------------------------------------------
   Out of the box (empty values below), SafeShield runs in Demo OTP Mode
   so every flow works immediately on static GitHub Pages and file:// URLs.

   To deliver REAL 6-digit OTP emails to any inbox from GitHub Pages:
   1. Create a free account at https://www.emailjs.com/
   2. Connect Gmail/Email service & create a template using {{to_email}},
      {{to_name}}, {{otp_code}}, and {{purpose}}.
   3. Paste your Public Key, Service ID, and Template ID below.

   To send REAL SMS OTPs to phone numbers, use a backend/auth provider
   (such as Firebase Authentication or Supabase Auth with Twilio), because
   static browser code cannot hold private SMS API secrets safely.
   ========================================================================== */

window.SAFESHIELD_AUTH_CONFIG = {
  emailjs: {
    publicKey: "",
    serviceId: "",
    templateId: ""
  }
};

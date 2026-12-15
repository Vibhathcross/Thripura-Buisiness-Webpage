# Thripura Offsets — Bilingual Printing Press Web Application

Production-ready, bilingual (**English** `/en` & **Malayalam** `/ml`) web application for **Thripura Offsets**, built with Next.js 16 (App Router, Cache Components), Auth.js v5, MongoDB Atlas (Mongoose), Cloudinary, Pusher, Upstash Redis, and Tailwind CSS v4.

- **Live Production URL**: https://thripura-offsets.vercel.app
- **Repository**: https://github.com/Vibhathcross/Thripura-Buisiness-Webpage

---

## Features

- **Bilingual Experience (`EN | മലയാളം`)**: Instant locale switching with cookie persistence, browser language detection, `hreflang` alternates, and `Noto Sans Malayalam` typography.
- **Public Portal**: Separated pages for **Home** (hero carousel, animated marquee, showcase cards), **Services**, **Offers**, **Events**, and **Contact Us** (phone, WhatsApp click-to-chat, email, embedded Google Map, and Get Directions).
- **Service Work Booking & Voice Notes**: Clicking any service opens `/services/[id]` where logged-in customers submit work requirements (Malayalam or English), compulsory mobile number, optional copies/due date/paper specs, file attachments (JPG/PNG/WebP/PDF up to 5 MB), and live browser audio recordings (`MediaRecorder`).
- **Customer Dashboard**: Random localized greeting pool per visit, non-email profile summary, and live Work Orders history showing **Work Status**, **Payment Status**, **Quoted Price (`₹`)**, **Payment/Advance Note**, voice notes, and Admin replies.
- **Private Customer–Admin Chat**: Floating bottom-right drawer with real-time Pusher support, MongoDB persistence, cursor pagination, typing indicators, structured Work Order & Order Update cards, and audio playback.
- **Admin Studio (`/admin`)**: Bilingual tabs with missing-Malayalam indicators for **Banners** (drag-and-drop reorder), **Services**, **Offers**, **Events**, **Work Orders** (grouped by customer or flat view, status/payment/quote/advance updates + EN/ML text & voice replies), **Inbox**, **Send Emails** (broadcast announcements), **Business Settings**, **Users**, and **Audit Logs**.

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your credentials.
3. **Create MongoDB indexes (required once per database)**:
   ```bash
   npm run db:setup
   ```
4. **Promote your first Admin user**:
   Register or sign in first, then run:
   ```bash
   npm run make-admin -- your-email@example.com
   ```
5. _(Optional)_ Seed sample Services, Offers, and Events:
   ```bash
   npm run seed:samples
   ```
6. **Run development or production server**:
   ```bash
   npm run dev
   # or production build
   npm run build && npm run start
   ```

---

## External Service Setup Guide

1. **MongoDB Atlas (`MONGODB_URI`)**:
   - Create a least-privilege database user (`readWrite` on `thripura_offsets` only), enable TLS (`tls=true`), and allow your local IP (or `0.0.0.0/0` for Vercel serverless functions) in **Network Access**.
2. **Google OAuth (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`)**:
   - In Google Cloud Console → **Credentials → OAuth 2.0 Client IDs**, add Authorized JavaScript origins (`http://localhost:3010`, `https://thripura-offsets.vercel.app`) and Authorized redirect URIs (`/api/auth/callback/google` for both).
3. **Email Delivery (Gmail SMTP or Resend)**:
   - **Gmail App Password SMTP (recommended for delivering to all customers without a custom domain)**:
     Enable 2-Step Verification on your Google Account → generate an **App Password** → set `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=your@gmail.com`, `SMTP_PASS=<16-char-app-password>`, and `EMAIL_FROM=Thripura Offsets <your@gmail.com>`.
   - **Resend**: Verify a domain in Resend (`https://resend.com/domains`) and set `RESEND_API_KEY` + `EMAIL_FROM`. _(Note: `onboarding@resend.dev` only delivers to your own Resend account email.)_
4. **Cloudinary (`NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`)**:
   - Copy keys from Cloudinary Dashboard → **Settings → API Keys**. All uploads use server-signed parameters, magic-byte validation, EXIF/metadata stripping, and 5 MB caps.
5. **Pusher (`NEXT_PUBLIC_PUSHER_KEY`, `NEXT_PUBLIC_PUSHER_CLUSTER`, `PUSHER_APP_ID`, `PUSHER_SECRET`)**:
   - Create a Channels app in Pusher (`ap2` Mumbai cluster recommended for Kerala), enable **Client Events** if needed, and add the 4 keys for instant WebSocket updates.
6. **Upstash Redis (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)**:
   - Create a free Redis database in Upstash and copy the REST URL & token for distributed sliding-window rate limits across Vercel serverless instances.
7. **Cloudflare Turnstile (optional)**:
   - Create a Managed Turnstile widget for `thripura-offsets.vercel.app` and set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`.

---

## Verification Commands

```bash
npm run format:check
npm run typecheck
npm run lint
npm run test
npm run build
```

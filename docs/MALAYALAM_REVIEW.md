# Malayalam Native-Speaker Review List & Project Assumptions

## 1. Key Malayalam Copy (`src/messages/ml.json`) Recommended for Native Proofreading

The following areas contain idiomatic printing-press and UI copy generated for `ml` that should be reviewed by a native Malayalam speaker before final print/marketing campaigns:

- **Brand & Navigation (`Brand`, `Nav`, `Metadata`)**: Business tagline, SEO meta description, and page titles (`സേവനങ്ങൾ`, `ഓഫറുകൾ`, `ഇവന്റുകൾ`, `ബന്ധപ്പെടുക`).
- **Home Advertising & Marquee (`Hero`, `Advertising`, `Landing`)**: Promotional marquee slogans and showcase card descriptions (`മൾട്ടികളർ ഓഫ്‌സെറ്റ് പ്രിന്റിംഗ്`, `വെഡ്ഡിംഗ് & ഇൻവിറ്റേഷൻ കാർഡുകൾ`, `കസ്റ്റം പാക്കേജിംഗ് & ബോക്സുകൾ`).
- **Service Booking & Voice Recording (`ServiceOrder`)**:
  - Form headings, mobile number validation prompts, voice note instructions (`മലയാളത്തിലോ ഇംഗ്ലീഷിലോ നിർദ്ദേശങ്ങൾ എഴുതുക അല്ലെങ്കിൽ ശബ്ദ സന്ദേശം റെക്കോർഡ് ചെയ്യുക`), and confirmation messages.
- **Customer Dashboard & Order Status (`Dashboard`)**:
  - Pool of 15+ natural Malayalam greetings in `src/lib/greetings.ts` (e.g., `നമസ്കാരം`, `സ്വാഗതം`, `സുഖമാണോ`).
  - Work status & payment status badges (`സമർപ്പിച്ചു`, `സ്ഥിരീകരിച്ചു`, `പരിശോധനയിലാണ്`, `പുരോഗതിയിലാണ്`, `തയ്യാറാണ്`, `പൂർത്തിയായി`, `അഡ്വാൻസ് / ഭാഗികം`).
- **Authentication & Transactional Emails (`Auth`, `src/lib/email/mailer.ts`)**:
  - Email verification, 30-minute password reset, and sign-in notification email subjects and body copy.
- **Chat Drawer & Structured Order Cards (`Chat`, `src/components/chat/chat-thread.tsx`)**:
  - Work order card headings (`വർക്ക് ഓർഡർ`, `ജോലിയുടെ വിവരണം`, `ഓർഡർ അപ്‌ഡേറ്റ്`) and attachment helper texts.

---

## 2. Project Assumptions

1. **Single Business Location**: Thripura Offsets operates from one primary press location (editable via `/admin` → Business Settings).
2. **Currency & Locale Formatting**: Quoted order amounts default to Indian Rupees (`₹`, formatted via `en-IN` / `ml-IN`).
3. **Email Provider Constraints**: Resend's default `onboarding@resend.dev` sender only delivers to the Resend account owner; switching to Gmail App Password SMTP or a verified Resend domain is required to email arbitrary customer addresses.
4. **Real-Time Chat & Distributed Rate Limiting**: When `PUSHER_*` or `UPSTASH_REDIS_*` keys are omitted, chat falls back cleanly to MongoDB persistence + polling and rate limiting uses a bounded in-memory sliding window.

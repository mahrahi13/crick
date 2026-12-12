# VCL — GitHub থেকে Live করার গাইড (বাংলা)

এই গাইড অনুসরণ করলে আপনি পুরো প্রজেক্টটা GitHub-এ upload করে বিনাখরচায় live করতে পারবেন।

**পরিকল্পনা:** GitHub (কোড) → Vercel (ওয়েবসাইট) → Firebase Console (data/auth)।
Server (Node/Express) এখন ঐচ্ছিক — ফেজ ২+ এর ফিচারগুলোর জন্য পরে Render-এ deploy করবেন।

---

## ধাপ ১ — Firebase Console setup (সবার আগে, ৫ মিনিট)

Firebase Console-এ ঢুকুন: https://console.firebase.google.com → project **chatz-9e762**

1. **Authentication চালু করুন:**
   - Build → Authentication → Get started
   - Sign-in method → **Email/Password** → Enable → Save
2. **Admin user বানান:**
   - Authentication → Users → Add user
   - আপনার email + একটা strong password দিন → Add user
3. **Firestore database বানান:**
   - Build → Firestore Database → Create database
   - Location: **asia-south1 (Mumbai)** — বাংলাদেশের সবচেয়ে কাছে
   - Start in **production mode** → Enable
4. **Storage চালু করুন (লোগো/ছবির জন্য):**
   - Build → Storage → Get started → একই location (asia-south1)

> বিঃদ্রঃ: Firebase-এর web config (`src/config/firebase.js`-এ যা আছে) টা public key — এটা GitHub-এ upload করলেও কোনো সমস্যা নেই। আসল গোপন key হলো **service account key**, যেটা কখনোই commit করবেন না (`.gitignore`-এ এমনিই বাদ আছে)।

---

## ধাপ ২ — Admin role দেওয়া (server থেকে একবার চালান)

লোকাল মেশিনে (এই zip-এর ফোল্ডার থেকে):

```bash
# Firebase Console → Project settings → Service accounts
# → "Generate new private key" → save as vcl-admin-key.json
# (এই ফাইলটা repo ফোল্ডারের বাইরে রাখুন, কখনো GitHub-এ দিবেন না)

cd server
npm install
GOOGLE_APPLICATION_CREDENTIALS=/path/to/vcl-admin-key.json \
  node scripts/seedFirstAdmin.js your-admin-email@gmail.com
```

এরপর `/admin-login` থেকে সেই email/password দিয়ে ঢুকলেই ADMIN হিসেবে সব পেজ পাবেন।
একবার admin হয়ে গেলে বাকি scorer/user সব অ্যাপের User Management পেজ থেকে বানাতে পারবেন।

---

## ধাপ ৩ — GitHub-এ upload

```bash
cd vcl
git init
git add .
git commit -m "VCL - village cricket live platform"
```

GitHub.com → New repository → নাম দিন (যেমন `vcl`) → Public/Private → Create।
GitHub যে push command দেখাবে সেটা কপি করে চালান:

```bash
git remote add origin https://github.com/আপনার-ইউজারনেম/vcl.git
git branch -M main
git push -u origin main
```

> `node_modules`, `.env`, `vcl-admin-key.json` — এগুলো `.gitignore`-এ বাদ আছে, upload হবে না। এটাই ঠিক।

---

## ধাপ ৪ — Vercel-এ website live করা (২ মিনিট)

1. https://vercel.com → **Sign up with GitHub**
2. **Add New → Project** → আপনার `vcl` repo খুঁজে **Import** করুন
3. Settings-এ Vite অটো-ডিটেক্ট হবে:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. **Deploy** চাপুন

২-৩ মিনিটে আপনার সাইট live: `https://vcl-xxxx.vercel.app`

**SPA routing ঠিক রাখতে:** Vercel → Project Settings → এই একটা ফাইল repo-তে যোগ করুন
`vercel.json` (root-এ):

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

নাহলে `/live/xyz` বা `/scorecard/xyz` লিংক সরাসরি খুললে 404 দেখাবে।

---

## ধাপ ৫ — Firestore security rules deploy

রুলস ছাড়া public পেজ কাজ করবে না (fail-soft বার্তা দেখাবে)।

**সহজ উপায় (Firebase CLI):**

```bash
npm install -g firebase-tools
firebase login
firebase use chatz-9e762
firebase deploy --only firestore:rules
```

`firestore.rules` ফাইলটা repo-তেই আছে — এই command সেটাই upload করবে।

**অথবা console থেকে:** Firestore → Rules → `firestore.rules`-এর কনটেন্ট কপি-পেস্ট → Publish।

---

## ধাপ ৬ (ঐচ্ছিক, পরে) — Server deploy (Render)

Express server লাগবে যখন Cloud Run ব্যাকএন্ড ফিচারগুলো ব্যবহার করবেন:

1. https://render.com → **Get Started** → GitHub দিয়ে sign in
2. **New + → Web Service** → repo connect করুন
3. Settings:
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
4. **Environment variable** যোগ করুন (গোপন, Vercel-এর মতো UI-তেই বসান):
   - `GOOGLE_APPLICATION_CREDENTIALS` বা Render-এর **Secret File** ফিচারে
     `vcl-admin-key.json`-এর কনটেন্ট বসান

Free tier-এ যথেষ্ট।

---

## Live হয়ে গেলে পরীক্ষার চেকলিস্ট

| পেজ | URL | কী দেখবেন |
| --- | --- | --- |
| হোম | `/` | ব্র্যান্ড ল্যান্ডিং পেজ |
| লাইভ তালিকা | `/live` | LIVE NOW / SCHEDULED তালিকা |
| অ্যাডমিন লগইন | `/admin-login` | আপনার admin email দিয়ে ঢুকুন |
| স্কোরিং | `/admin/matches` → match খুলুন | বল-বাই-বল স্কোরিং + offline queue |
| OBS overlay | `/overlay/<matchId>` | OBS-এ Browser source হিসেবে দিন (1920×1080) |
| স্কোরকার্ড | `/scorecard/<matchId>` | পূর্ণ ব্যাটিং/বোলিং টেবিল |
| পয়েন্ট টেবিল | `/admin/points` | NRR সহ standings |
| প্লেয়ার stats | `/admin/stats` | টপ-20 ব্যাটিং/বোলিং র‍্যাংক |

---

## সাধারণ সমস্যা (Troubleshooting)

**`/live` পেজে "deploy firestore.rules" বার্তা** → ধাপ ৫ করেননি।
**Login কাজ করছে না** → ধাপ ১-এ Email/Password চালু হয়নি, বা admin user বানান হয়নি।
**কোনো match দেখাচ্ছে না** → admin পেজ থেকে আগে Tournament → Teams → Players → Match বানান।
**Vercel-এ সরাসরি লিংক 404** → `vercel.json` যোগ করেননি (ধাপ ৪)।
**রুলস deploy করতে permission error** → `firebase login` সেই Google account দিয়ে করুন যেটা Firebase project-এর owner।

শুভকামনা — আপনার খেলা, আপনার সম্প্রচার!

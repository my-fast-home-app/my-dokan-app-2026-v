# Dokan - Customer Ledger & Management App

## English

### About The Project

Dokan is a comprehensive customer ledger and management application built with Next.js, Firebase, and Tailwind CSS. It provides a robust solution for small businesses to manage their customers, track work, handle payments, and maintain detailed financial records. The application features separate, feature-rich dashboards for both admins and customers, ensuring a tailored and secure user experience. With integrations like Telegram for real-time notifications, bKash for payments, and Genkit for AI-powered reminders, Dokan is a modern tool designed to streamline business operations.

### Key Features

#### Admin Panel
- **Dashboard:** Get a quick overview of key metrics like total customers, total billed, total paid, and total due amount.
- **Customer Management:** Add, edit, and delete customer profiles with details like name, phone, address, and photo.
- **Work Tracking:** Create and manage work entries for each customer, including title, description, amount, date, and status (e.g., "Work Submitted", "Work Started", "Work Completed").
- **Payment Management:** Record and manage all payments made by customers, including cash and bKash transactions.
- **Push Notifications:** Send custom push notifications to all customers who have enabled them.
- **Monthly Reports:** View a monthly summary of business activity with charts showing daily billed vs. paid amounts.
- **Personal Accounts:** A separate module for managing personal income and expenses.
- **Shopping List:** A simple tool to create and manage a personal shopping list.
- **Blood Donor List:** Manage a list of potential blood donors, including their contact details and availability.
- **AI Reminders:** Use AI (Genkit) to generate personalized payment reminder messages for customers.

#### Customer Panel
- **Secure Login:** Customers can log in using their phone number and a password.
- **Dashboard:** View a personal dashboard with a summary of total billed, paid, and due amounts.
- **History:** Access detailed history of all work done and payments made.
- **Online Payments:** Pay outstanding dues directly through an integrated bKash payment gateway.
- **Notifications:** Receive push notifications sent by the admin.
- **Password Management:** Customers can change their account password.

### Tech Stack

- **Framework:** Next.js (with App Router)
- **Database:** Firebase Firestore
- **Authentication:** Firebase Authentication (Email/Password)
- **Styling:** Tailwind CSS with ShadCN UI components
- **Push Notifications:** Firebase Cloud Messaging (FCM)
- **AI Functionality:** Google Genkit
- **Deployment:** Vercel (with CRON jobs for reminders)
- **Integrations:**
  - **Telegram API:** For real-time admin notifications.
  - **bKash Payment Gateway:** For online payments.
  - **ImgBB API:** For hosting customer photos.

### Setup & Configuration

To run this project locally, you need to configure your environment variables. Create a `.env` file in the root of the project and add the necessary credentials. An example is provided below:

```env
# Firebase Configuration (copy from your Firebase project settings)
NEXT_PUBLIC_FIREBASE_API_KEY=YOUR_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=YOUR_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=YOUR_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID=YOUR_APP_ID
NEXT_PUBLIC_FIREBASE_VAPID_KEY=YOUR_FCM_VAPID_KEY

# Firebase Admin SDK (generate from Firebase Console and paste as a single-line JSON)
FIREBASE_ADMIN_SDK_CONFIG={"type":"service_account", ...}

# Telegram Bot for Notifications
TELEGRAM_BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
TELEGRAM_CHAT_ID=YOUR_TELEGRAM_CHAT_ID

# ImgBB API for Photo Uploads
NEXT_PUBLIC_IMGBB_API_KEY=YOUR_IMGBB_API_KEY
IMGBB_SECRET_DELETION_KEY=YOUR_IMGBB_DELETION_KEY

# bKash Payment Gateway Credentials
BKASH_BASE_URL=https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized
BKASH_APP_KEY=YOUR_BKASH_APP_KEY
BKASH_APP_SECRET=YOUR_BKASH_APP_SECRET
BKASH_USERNAME=YOUR_BKASH_USERNAME
BKASH_PASSWORD=YOUR_BKASH_PASSWORD

# App URL (for production callbacks)
APP_URL=http://localhost:9002
```

---

## বাংলা

### প্রকল্প সম্পর্কে

"দোকান" একটি আধুনিক গ্রাহক লেজার এবং ব্যবস্থাপনা অ্যাপ্লিকেশন, যা Next.js, Firebase এবং Tailwind CSS দিয়ে তৈরি করা হয়েছে। এটি ছোট ব্যবসার জন্য গ্রাহক পরিচালনা, কাজের হিসাব রাখা, পেমেন্ট গ্রহণ এবং বিস্তারিত আর্থিক রেকর্ড সংরক্ষণের একটি শক্তিশালী সমাধান। অ্যাপ্লিকেশনটিতে অ্যাডমিন এবং গ্রাহকদের জন্য আলাদা, ফিচার-সমৃদ্ধ ড্যাশবোর্ড রয়েছে, যা প্রতিটি ব্যবহারকারীর জন্য একটি উপযুক্ত এবং সুরক্ষিত অভিজ্ঞতা নিশ্চিত করে। রিয়েল-টাইম নোটিফিকেশনের জন্য টেলিগ্রাম, পেমেন্টের জন্য বিকাশ এবং AI-চালিত রিমাইন্ডারের জন্য Genkit-এর মতো ইন্টিগ্রেশনসহ, "দোকান" ব্যবসায়িক কার্যক্রমকে সহজ করার জন্য ডিজাইন করা একটি আধুনিক টুল।

### মূল ফিচারসমূহ

#### অ্যাডমিন প্যানেল
- **ড্যাশবোর্ড:** মোট গ্রাহক, মোট বিল, মোট জমা এবং মোট বকেয়ার মতো গুরুত্বপূর্ণ তথ্যের একটি দ্রুত চিত্র দেখুন।
- **গ্রাহক ব্যবস্থাপনা:** গ্রাহকের প্রোফাইল (নাম, ফোন, ঠিকানা, ছবি) যোগ, সম্পাদনা এবং মুছে ফেলুন।
- **কাজের হিসাব:** প্রতিটি গ্রাহকের জন্য কাজের এন্ট্রি তৈরি এবং পরিচালনা করুন, যেখানে কাজের শিরোনাম, বিবরণ, টাকার পরিমাণ, তারিখ এবং স্ট্যাটাস (যেমন: "কাজ জমা দেয়া হয়েছে", "কাজ শুরু করা হয়েছে", "কাজ সম্পন্ন করা হয়েছে") অন্তর্ভুক্ত থাকে।
- **পেমেন্ট ব্যবস্থাপনা:** গ্রাহকদের দ্বারা করা সমস্ত পেমেন্ট (ক্যাশ এবং বিকাশ) রেকর্ড এবং পরিচালনা করুন।
- **পুশ নোটিফিকেশন:** যে সকল গ্রাহক নোটিফিকেশন চালু করেছেন, তাদের কাছে কাস্টম পুশ নোটিফিকেশন পাঠান।
- **মাসিক রিপোর্ট:** চার্টসহ মাসিক ব্যবসায়িক কার্যক্রমের সারসংক্ষেপ দেখুন, যেখানে দৈনিক বিল এবং জমার পরিমাণ দেখানো হয়।
- **ব্যক্তিগত হিসাব:** ব্যক্তিগত আয় এবং ব্যয় পরিচালনার জন্য একটি পৃথক মডিউল।
- **বাজারের তালিকা:** ব্যক্তিগত কেনাকাটার তালিকা তৈরি এবং পরিচালনা করার একটি সহজ টুল।
- **রক্তদাতার তালিকা:** সম্ভাব্য রক্তদাতাদের একটি তালিকা পরিচালনা করুন, যেখানে তাদের যোগাযোগের বিবরণ এবং প্রাপ্যতা অন্তর্ভুক্ত থাকে।
- **AI রিমাইন্ডার:** গ্রাহকদের জন্য ব্যক্তিগতকৃত পেমেন্ট রিমাইন্ডার বার্তা তৈরি করতে AI (Genkit) ব্যবহার করুন।

#### গ্রাহক প্যানেল
- **নিরাপদ লগইন:** গ্রাহকরা তাদের ফোন নম্বর এবং পাসওয়ার্ড ব্যবহার করে লগইন করতে পারেন।
- **ড্যাশবোর্ড:** মোট বিল, জমা এবং বকেয়ার সারসংক্ষেপসহ একটি ব্যক্তিগত ড্যাশবোর্ড দেখুন।
- **হিস্টোরি:** করা সমস্ত কাজ এবং পেমেন্টের বিস্তারিত ইতিহাস দেখুন।
- **অনলাইন পেমেন্ট:** সমন্বিত বিকাশ পেমেন্ট গেটওয়ের মাধ্যমে সরাসরি বকেয়া পরিশোধ করুন।
- **নোটিফিকেশন:** অ্যাডমিনের পাঠানো পুশ নোটিফিকেশন গ্রহণ করুন।
- **পাসওয়ার্ড পরিচালনা:** গ্রাহকরা তাদের অ্যাকাউন্টের পাসওয়ার্ড পরিবর্তন করতে পারেন।

### ব্যবহৃত প্রযুক্তি

- **ফ্রেমওয়ার্ক:** Next.js (অ্যাপ রাউটার সহ)
- **ডাটাবেস:** Firebase Firestore
- **অথেনটিকেশন:** Firebase Authentication (ইমেইল/পাসওয়ার্ড)
- **স্টাইলিং:** Tailwind CSS (ShadCN UI কম্পোনেন্ট সহ)
- **পুশ নোটিফিকেশন:** Firebase Cloud Messaging (FCM)
- **AI ফাংশনালিটি:** Google Genkit
- **ডিপ্লয়মেন্ট:** Vercel (রিমাইন্ডারের জন্য CRON জব সহ)
- **ইন্টিগ্রেশন:**
  - **Telegram API:** রিয়েল-টাইম অ্যাডমিন নোটিফিকেশনের জন্য।
  - **bKash Payment Gateway:** অনলাইন পেমেন্টের জন্য।
  - **ImgBB API:** গ্রাহকের ছবি হোস্ট করার জন্য।

### সেটআপ ও কনফিগারেশন

এই প্রকল্পটি স্থানীয়ভাবে চালানোর জন্য, আপনাকে আপনার এনভায়রনমেন্ট ভ্যারিয়েবলগুলো কনফিগার করতে হবে। প্রজেক্টের রুটে একটি `.env` ফাইল তৈরি করুন এবং প্রয়োজনীয় ক্রেডেনশিয়ালগুলো যোগ করুন। নিচে একটি উদাহরণ দেওয়া হলো:

```env
# Firebase কনফিগারেশন (আপনার Firebase প্রজেক্ট সেটিংস থেকে অনুলিপি করুন)
NEXT_PUBLIC_FIREBASE_API_KEY=YOUR_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=YOUR_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID=YOUR_PROJECT_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=YOUR_STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=YOUR_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID=YOUR_APP_ID
NEXT_PUBLIC_FIREBASE_VAPID_KEY=YOUR_FCM_VAPID_KEY

# Firebase অ্যাডমিন SDK (Firebase কনসোল থেকে তৈরি করে এক লাইনের JSON হিসাবে পেস্ট করুন)
FIREBASE_ADMIN_SDK_CONFIG={"type":"service_account", ...}

# নোটিফিকেশনের জন্য টেলিগ্রাম বট
TELEGRAM_BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
TELEGRAM_CHAT_ID=YOUR_TELEGRAM_CHAT_ID

# ছবি আপলোডের জন্য ImgBB API
NEXT_PUBLIC_IMGBB_API_KEY=YOUR_IMGBB_API_KEY
IMGBB_SECRET_DELETION_KEY=YOUR_IMGBB_DELETION_KEY

# বিকাশ পেমেন্ট গেটওয়ে ক্রেডেনশিয়াল
BKASH_BASE_URL=https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized
BKASH_APP_KEY=YOUR_BKASH_APP_KEY
BKASH_APP_SECRET=YOUR_BKASH_APP_SECRET
BKASH_USERNAME=YOUR_BKASH_USERNAME
BKASH_PASSWORD=YOUR_BKASH_PASSWORD

# অ্যাপ URL (প্রোডাকশন কলব্যাকের জন্য)
APP_URL=http://localhost:9002
```

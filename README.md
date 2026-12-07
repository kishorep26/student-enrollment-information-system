# Student Enrollment Information System (SEIS)

[![Vercel](https://img.shields.io/badge/Vercel-Deployed-brightgreen?logo=vercel)](https://seis-beta.vercel.app) [![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Release](https://img.shields.io/github/v/release/kishorep26/student-enrollment-information-system)](https://github.com/kishorep26/student-enrollment-information-system/releases) [![CI](https://github.com/kishorep26/student-enrollment-information-system/workflows/CI/badge.svg)](https://github.com/kishorep26/student-enrollment-information-system/actions)

A comprehensive web-based platform for managing student course enrollments with real-time analytics and administrative oversight.

## Overview

SEIS is a Next.js application that streamlines the course enrollment process for educational institutions. The platform features role-based access control with distinct interfaces for students and administrators, enabling efficient enrollment management and data-driven decision making through interactive analytics.

## Key Features

**Student Interface**
- Course enrollment management with semester-based enrollment caps (maximum 3 courses)
- Customizable course alert notifications
- Real-time enrollment status tracking
- Personal enrollment dashboard with course overview

**Administrator Interface**
- Comprehensive enrollment analytics across all courses
- Interactive data visualizations powered by D3.js
- Real-time enrollment monitoring and reporting
- Administrative dashboard with course management capabilities

## Technology Stack

- **Frontend**: Next.js 16 (App Router, Turbopack), React 19
- **Backend**: Firebase JS SDK 13 (Authentication, Firestore), Next.js API routes (Firebase Auth and Firestore admin calls over Google's REST APIs, tokens verified with `jose`) and a daily Vercel Cron job
- **Styling**: Tailwind CSS 4, daisyUI 5
- **Data Visualization**: D3.js 7
- **Tooling**: ESLint 10 (flat config, eslint-config-next), Prettier 3

- ## Screenshots

![SEIS Dashboard](https://htbuikuqbwstckwscktq.supabase.co/storage/v1/object/public/images/projects/SEIS.png)

## Prerequisites

- Node.js 26 (see `.nvmrc`)
- Firebase account with a configured project
- npm or yarn

## Installation

1. Clone the repository
```bash
git clone https://github.com/kishorep26/student-enrollment-information-system.git
cd student-enrollment-information-system
```

2. Install dependencies
```bash
npm install
```

3. Configure environment variables

Create a `.env.local` file in the root directory:
```env
NEXT_PUBLIC_apiKey=your-firebase-api-key
NEXT_PUBLIC_authDomain=your-auth-domain
NEXT_PUBLIC_projectId=your-project-id
NEXT_PUBLIC_storageBucket=your-storage-bucket
NEXT_PUBLIC_messagingSenderId=your-messaging-sender-id
NEXT_PUBLIC_appId=your-app-id
NEXT_PUBLIC_collection=your-enrollment-collection
NEXT_PUBLIC_collection_alerts=your-alerts-collection
NEXT_PUBLIC_collection_summaire=your-summaries-collection

# Server only (never NEXT_PUBLIC_): the Firebase service account key JSON, and a random
# secret that Vercel Cron sends to /api/cron/summarize
FIREBASE_SERVICE_ACCOUNT='{"type":"service_account",...}'
CRON_SECRET=a-long-random-string
```

4. Run the development server
```bash
npm run dev
```

5. Lint and build
```bash
npm run lint
npm run build
```

Access the application at `http://localhost:3000`

## Firebase Configuration

### Required Services

1. **Authentication**: Enable Email/Password authentication method
2. **Firestore Database**: Create three collections with the following structure:

**Collections Structure:**
- **Enrollment Collection**: Stores student course enrollments (course IDs as document names)
- **Alerts Collection**: Manages course notification preferences
- **Summaries Collection**: Contains date-based enrollment counts for analytics visualization

Each collection should contain documents with course IDs as document names. The enrollment and alerts collections start empty, while the summaries collection requires date fields with enrollment counts for visualization purposes.

## Deployment

The application is designed to be deployed on Vercel (Node.js 26.x, set through `engines` in `package.json`; build command `next build`). Ensure all environment variables are configured in your Vercel project settings before deployment.

Server-side work runs on Vercel, so the Firebase project can stay on the free Spark plan (Cloud Functions would need the paid Blaze plan):

- `POST /api/admin/grant` grants the admin role (see below).
- `GET /api/cron/summarize` records the daily enrollment counts; `vercel.json` schedules it once a day and Vercel sends `CRON_SECRET` with the call.

Both use `FIREBASE_SERVICE_ACCOUNT` (Firebase console, Project settings, Service accounts, Generate new private key), stored as a sensitive Vercel environment variable.

## Administrator Accounts

Public sign-up only creates student accounts. Admin access is the `admin` custom claim on a Firebase Auth user:

- **First admin (one-off bootstrap):** create the account through normal sign-up, then run with the project owner's credentials:
  ```bash
  FIREBASE_SERVICE_ACCOUNT="$(cat service-account.json)" npm run grant-admin -- admin@example.com
  ```
- **Further admins:** an existing admin uses **Grant Admin Access** on the Admin Dashboard. `/api/admin/grant` verifies the caller's Firebase ID token and rejects callers whose token does not already carry `admin: true`.

The new admin must sign out and back in for the claim to take effect. Server tests: `npm test`.

1. Push your code to GitHub
2. Import project in Vercel
3. Configure environment variables in Vercel dashboard
4. Deploy automatically on push to main branch

### Environment Variables Required

### Administrator Account
- Granted by an existing administrator (see Administrator Accounts)
- Access to analytics dashboard
- Enrollment data visualization
- Course overview

The application is optimized for deployment on Vercel. Ensure all environment variables are properly configured in your Vercel project settings before deployment.

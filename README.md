# ZEORA CRM

Enterprise Customer Relationship Management (CRM) SaaS platform built with **React**, **TypeScript**, **Tailwind CSS**, **Vite**, **Recharts**, **Firebase Authentication**, and **Cloud Firestore**.

## Modules Implemented
1. **Authentication** — Google Sign-In (`signInWithPopup`), Email/Password Login & Registration, Forgot Password reset, Email Verification gate, and atomic multi-tenant workspace onboarding.
2. **Main Dashboard** — 8 live KPIs calculated from Firestore records, date range filter, 6 Recharts visualizations (Revenue Overview, Lead Sources, Deal Pipeline, Lead Conversion, Sales Performance, Customer Growth), recent feeds, and one-click labeled Demo Dataset loader.
3. **Leads** — Full CRUD, search/filter/sort, CSV import/export, bulk selection & assignment, automated lead scoring, interaction timeline drawer, and duplicate-safe **Convert Lead → Company + Contact + Deal**.
4. **Contacts** — Full CRUD, CSV import/export, tags, company linking, follow-up tracking, and detail drawer.
5. **Companies** — Full CRUD, account profiles, linked contacts, deals, and timeline drawer.
6. **Deals** — Full CRUD, weighted pipeline calculations, conversion %, stage/owner filters, and Closed Won automation trigger.
7. **Sales Pipeline (Kanban)** — Drag-and-drop 6-stage Kanban board persisted to Firestore with owner filter and quick stage selector.
8. **Tasks** — Full CRUD, status filter tabs, due dates, overdue detection, and quick completion toggle.
9. **Calendar & Meetings** — Month, Week, and Day views, meeting/call/demo CRUD, and overdue follow-ups sidebar.
10. **Activities** — Chronological customer interaction timeline and logger.
11. **Communications** — Logged interaction history and reusable email/call templates (note: external email sending requires connecting an SMTP/API provider).
12. **Campaigns** — Full CRUD with budget/spend tracking, linked lead counts, conversion rate, and clearly labeled estimated attribution.
13. **Customer Support** — Full CRUD tickets, categories, priority, internal comments, resolution notes, and status analytics chart.
14. **Reports & Analytics** — 7 report views (Sales, Leads, Customers, Campaigns, Team, Support, Activities) with charts, CSV export, and print-friendly layout.
15. **Team Management** — Member roster, RBAC role updates, activation toggle, pending invitations, and permissions matrix.
16. **Automation Engine** — Event-driven workflow rules builder, enable/disable toggles, manual test triggers, and execution logs.
17. **Settings & Profile** — Organization profile, currency, notification preferences, Light/Dark theme, full JSON backup export, Demo data load/clear, user profile & avatar picker, and private PII preferences.

## Firebase Setup & Collections
- **Database Config**: Loaded from `firebase-applet-config.json` with explicit `firestoreDatabaseId`.
- **Collections**: `organizations`, `organizations/{orgId}/members`, `users`, `users/{userId}/private/info`, `leads`, `contacts`, `companies`, `deals`, `tasks`, `activities`, `meetings`, `campaigns`, `tickets`, `notifications`, `automation_rules`, `automation_logs`, `settings`, `comm_templates`, `team_invites`.
- **Security Rules**: Enforced in `firestore.rules` with multi-tenant `organizationId` isolation, verified-email requirement, RBAC checks, PII isolation, and strict key/type/size/timestamp validation. Please review and test rules in the Firebase Rules Simulator before broad production rollout.

## Enabling Email/Password Authentication (Optional)
Google Sign-In works immediately out of the box. To also enable Email/Password sign-in and registration:
1. Open the [Firebase Console](https://console.firebase.google.com/) and select project `river-root-fn50x`.
2. Go to **Authentication → Sign-in method**.
3. Enable **Email/Password** and click **Save**.

## Local Testing & Build
```bash
npm install
npm run dev
npm run lint
npm run build
```

## Deployment
Build the production bundle with `npm run build` (outputs to `dist/`). You can deploy to Firebase Hosting (`firebase deploy --only hosting,firestore:rules`) or any static host serving `dist/`.

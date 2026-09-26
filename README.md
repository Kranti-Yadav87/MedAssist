# REC MedAssist — free demo mode

This version deploys only Firebase Hosting and Firestore. It does **not** deploy Cloud Functions, so it works on Firebase's Spark (no-card) plan.

## What this mode is for

- A college demonstration, project review, or testing workflow.
- Login with fixed **demo phone numbers and access codes**; no SMS is sent.
- Student/staff registration, manual admin approval, and medical-request handling.

It does not send real SMS messages. The mobile-number interface is a demo UI; Firebase Email/Password provides the underlying free authentication. College-ID uniqueness and server-side administrator claims are not available in this no-cost mode, so do not use it for a public production launch.

## Deploy free of cost

1. In Firebase Console → **Authentication** → **Sign-in method**, enable **Email/Password**. Do not enable “Email link”.
2. In Firebase Console → **Firestore Database**, create a database in **Production mode** and select the closest available region.
3. In Firebase Console → **Authentication** → **Settings**, add the Hosting domains after the first deploy.
5. From this project folder, install and log in to the Firebase CLI:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use rec-medassist
   firebase deploy --only hosting,firestore
   ```

6. Firebase will print a `web.app` URL. Open it and use either built-in demo credential: `+918787260787` / `112233`.

## Create the demo administrator

1. Register your own test number once as a Student.
2. Firebase Console → **Firestore Database** → `users` collection → open the document whose ID is your Firebase Auth UID.
3. Edit only these fields:

   ```text
   role: "Admin"
   approvalStatus: "approved"
   ```

4. Sign out of the app, then sign in again and select **Admin**.

Firestore Console changes bypass the deployed rules, which is why this one-time setup works.

## Security boundaries

- A signed-in member can create only their own pending Student/Staff profile.
- A member can submit requests only after approval.
- A normal member cannot read other users or edit any request.
- The demo administrator's Firestore profile controls admin access. This is suitable for a closed demo, not a public production system.

## Upgrade later for real OTP

The `functions/` directory contains the hardened production backend. When real SMS and public use are required, move to Firebase Blaze, restore Functions deployment in `firebase.json`, and use the production server-side admin setup.

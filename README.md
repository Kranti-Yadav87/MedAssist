# REC MedAssist

REC MedAssist is a Firebase Hosting application for verified phone-number sign-in, approved student/staff access, medical requests, and administrator review.

## Production deployment

1. Install the Firebase CLI and log in: `npm install -g firebase-tools && firebase login`.
2. Install the Cloud Functions dependencies: `npm --prefix functions install`.
3. In Firebase Console, enable **Phone** in Authentication, add every production Hosting domain to **Authorized domains**, and configure the billing account required for Cloud Functions.
4. Deploy the backend and access rules: `firebase deploy`.
5. Create or select the initial Firebase Authentication user for the administrator. Grant that user's UID the `admin` custom claim and set their profile through `node functions/set-admin.mjs <uid> <service-account.json>`. The service-account JSON must stay outside this repository and must never be committed.
6. Ask the administrator to sign out and sign in again, then test registration, approval, a normal request, and an emergency request.

## Security model

- Browser clients cannot write `users`, `user_ids`, or `medical_requests` directly.
- Profile creation, unique college-ID reservation, request creation, user review, and request status transitions run only in Cloud Functions.
- Administrator privileges are Firebase Auth custom claims; a `role` field in Firestore alone cannot grant admin access.
- Firestore data is readable only by its owner or a user with the administrator claim.

## Before go-live

- Configure Firebase App Check for the web app, then change each callable function's `enforceAppCheck` option to `true` and deploy again. This requires an App Check provider key configured for the final Hosting domain.
- Restrict the Firebase web API key to the production site in Google Cloud Console. A Firebase web config key is public by design; it is not a secret and must be protected by Firebase rules, Auth, App Check, and API restrictions.
- Store any service-account JSON only in a managed secret store or a secure local path; do not place it in the project.
- Set up Firebase/Google Cloud alerts for Auth SMS quota, Functions errors, and billing.

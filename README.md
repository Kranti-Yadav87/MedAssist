# REC MedAssist — Firebase Phone OTP test build

This working copy uses Firebase Authentication Phone sign-in end-to-end. The app does not generate, simulate, print, or bypass OTPs.

## Faculty presentation without SMS billing

1. Firebase Console → Authentication → Sign-in method → enable **Phone**.
2. Under **Phone numbers for testing**, add a test number in E.164 format (for India, `+91` plus 10 digits) and its six-digit verification code. Use a fictional number that is not assigned to a real person.
3. Do not share the test number/code publicly. Test numbers can authenticate like real users and must not be given privileged roles.
4. For the most reliable browser demonstration, deploy the site to Firebase Hosting and add its `web.app` domain under Authentication → Settings → Authorized domains. Firebase web phone auth has hosted-domain/reCAPTCHA requirements; localhost can be restricted.
5. If testing locally, use `http://localhost:<port>/index.html?firebaseTestMode=1` and the matching `register.html?firebaseTestMode=1`. This enables Firebase's documented test-only reCAPTCHA bypass only on localhost and only when the explicit query flag is present. It does not make real phone numbers work without SMS. If Firebase rejects localhost, use the Hosting test URL.
6. Enter the test phone number, request OTP, and enter the exact code configured in Firebase Console. Firebase validates it; the application does not know or store the code.

## Create the first administrator (one-time console action)

Public registration creates only a pending Student account. No phone number, email address, browser storage value, or role selector can grant Admin/Staff/MedicalOfficer access.

1. Add a dedicated Firebase test phone number for the administrator in Authentication → Phone numbers for testing.
2. Sign in once using that number so Firebase creates its Authentication user.
3. Firebase Console → Authentication → Users: copy that user's UID.
4. Firestore → `users` collection: create a document whose document ID is that exact UID. Set `uid` to the same UID, `name`, `phone` to the full E.164 number, `role` to `Admin`, and `approvalStatus` to `approved`.
5. Sign out and sign in again, selecting Admin. Never use a public student test number for the administrator.
6. Admin can approve/reject student registrations in the existing user-management screen. To provision Staff or the single Medical Officer account, use Firestore Console on that verified user's `users/{UID}` document and set `role` to `Staff` or `MedicalOfficer` and `approvalStatus` to `approved`. Never let a public registrant choose these roles.

## Deploy rules and Hosting

From this folder, use Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase use rec-medassist
firebase deploy --only firestore:rules,hosting
```

This deploy intentionally does not include Cloud Functions, so it remains compatible with the no-billing Hosting/Firestore presentation setup.

## Before public launch

- Upgrade the Firebase project to Blaze/pay-as-you-go for real SMS verification; test phone numbers remain free and do not send SMS.
- Remove the `firebaseTestMode=1` development query flag from all public links. The code only honors it on localhost, but it should not be part of production links.
- Configure SMS region policy, authorized domains, reCAPTCHA, usage alerts and budget alerts.
- The Firebase web `apiKey` in `firebase-config.js` is public client configuration, not a private credential; Firebase Auth needs it in the browser, so moving or renaming it cannot make it secret. Restrict its use in Google Cloud Console to the app's authorized HTTP referrers and the Firebase APIs this app uses. Include localhost only for development.
- A Gemini API key was previously committed in frontend code and may remain in Git history. Revoke/rotate that key in its provider console; the current frontend sends Gemini requests to the Cloudflare Worker, where the replacement key must be stored as a Worker secret, never in browser code.
- Review Firebase API-key restrictions, privacy notice/consent for phone authentication, and the Firestore rules in the Firebase Rules Playground.
- Do not treat Firebase fictional test phone numbers as real identity verification; they are for controlled development/presentation only. Keep a dedicated test number for each privileged role and never reuse a public Student test number for Admin/MO/Staff.

## Important

This is a prepared source-code working copy, not a claim that it has been deployed to your Firebase project. Apply the included Firestore rules and test the full workflow with your configured Firebase test numbers before presenting.

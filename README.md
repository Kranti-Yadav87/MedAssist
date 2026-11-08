# REC MedAssist

REC MedAssist uses Firebase Phone Authentication and Firestore for account access and campus medical requests. There are no demo accounts or client-side OTP bypasses; sign-in and registration require a real Firebase-verified phone session.

## Configure Firebase

1. Enable Phone as a sign-in provider in Firebase Authentication.
2. Add the deployed app domain under Authentication → Settings → Authorized domains, and configure SMS region policy and reCAPTCHA.
3. Configure the Firebase web client settings in `firebase-init.js`. These values identify the Firebase project and are public client configuration, not private credentials. Restrict the API key to the app's authorized HTTP referrers and the Firebase APIs in use.
4. Apply the included Firestore rules and test account registration, approval, requests, and Medical ID access with authorized accounts.

The service worker does not cache `firebase-init.js`; keep its script URL cache-busted on app pages so project initialization cannot be stuck on an obsolete cached response.

## Provision privileged accounts

Public registration creates pending Student accounts only. To provision an administrator or campus staff member, first create a Firebase Authentication account for their verified phone number. Then create or update the matching `users/{UID}` document in Firestore with the verified profile fields, the approved role (`Admin`, `Staff`, or `MedicalOfficer`), and `approvalStatus: "approved"`. Do not manually set `medicalDataSeparated` on an existing account; the Medical Officer portal sets it only after moving any legacy health fields into the protected medical profile. New accounts with no health fields can be marked separated. Never let public registrants select a privileged role.

Role access is enforced by Firestore as well as by the portal UI. Only the Medical Officer and the record owner can read `medical_profiles` and `clinical_reviews`. Admin and Staff see operational requests only after `clinicalDataSeparated` is true; new requests are created in that state. The Medical Officer portal migrates older request/profile fields into the protected collections and marks completed records as separated. Deploy the updated Firestore rules and indexes before using the updated app, then sign in once as Medical Officer and wait for the “Role Access Ready” confirmation before opening Admin or Staff views. Until migration completes, older unseparated records are intentionally hidden from Admin and Staff.

## AI service

The browser sends authenticated requests to the separately hosted Cloudflare Worker configured in `gemini-service.js`. Store the Gemini API key as a Worker secret; never add it to frontend code. The Worker must permit the deployed app origin in its CORS policy. Worker source and secrets are not part of this repository.

## Configure live campus information

Inventory, dispensary operations, campus contacts, and local response-time claims are not fabricated in the client. Medicine inventory is not shown until a verified, role-protected live stock source is configured. Add verified campus information through an authorized data source before displaying it to users. National emergency numbers remain available for immediate help.

The public sign-in page and student dashboard provide Google Maps searches for nearby government and private hospitals; these map searches do not require a manually maintained hospital list or a Maps API key. Verify map results and service availability before travelling. If a curated directory is needed, add only institution-verified facility details through a role-protected backend.

Students can request a callback from campus medical staff through a Doctor Consultation request. The request uses the student's Firebase-verified account contact and is restricted by Firestore rules to the requester and authorized response roles. Do not put a campus phone number in frontend code, a public Firestore document, or a `tel:` link if it must remain private: a direct browser call always exposes its destination. A truly masked call requires a server-side voice relay provider (for example, Twilio or Exotel), with provider credentials and the destination number kept server-side. The relay is not configured in this repository.

## Deploy Firestore rules and Hosting

From this folder, use Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase use rec-medassist
firebase deploy --only firestore:rules,hosting
```

This deploy intentionally does not include Cloud Functions.

## Security notes

- A Firebase web API key is required by Firebase client SDKs and is not a private key. Restrict it in Google Cloud Console; moving it into another publicly served file does not make it secret.
- A Gemini API key was previously committed in frontend code and may remain in Git history. Revoke or rotate that key in its provider console.
- Review Firestore rules in the Firebase Rules Playground and configure privacy notice/consent for phone authentication.

This repository is source code; these instructions do not imply that any changes have been deployed.

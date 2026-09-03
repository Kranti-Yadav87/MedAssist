#!/usr/bin/env node
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { readFile } from "node:fs/promises";

const [uid, serviceAccountPath] = process.argv.slice(2);
if (!uid || !serviceAccountPath) {
  console.error("Usage: node functions/set-admin.mjs <firebase-auth-uid> <service-account.json>");
  process.exit(1);
}

const serviceAccount = JSON.parse(await readFile(serviceAccountPath, "utf8"));
if (!getApps().length) initializeApp({ credential: cert(serviceAccount) });

const auth = getAuth();
const db = getFirestore();
const existingClaims = (await auth.getUser(uid)).customClaims || {};
await auth.setCustomUserClaims(uid, { ...existingClaims, admin: true });
await db.collection("users").doc(uid).set({
  approvalStatus: "approved",
  role: "Admin",
  approvedAt: FieldValue.serverTimestamp()
}, { merge: true });
console.log(`Admin access granted to ${uid}. Ask the user to sign out and sign in again.`);

# NABD Patient App

The Expo app is the patient-facing mobile client. It uses the same live API as the web portal and supports Arabic/RTL and English/LTR.

## Current screens

- Patient sign-in with device secure storage and session revalidation.
- Home summary from the patient's appointments, prescriptions, and notifications.
- Appointment history and cancellation.
- Doctor search, workplace/branch selection, live availability, and appointment creation.
- Consent-scoped health record: conditions, allergies, visits, prescriptions, and lab results.
- Medication list and dose logging for configured schedules.
- Authorized care conversations with live refresh, read receipts, and text messaging.
- Patient profile, emergency contact, locale, and sign-out.

The app does not currently deliver push notifications, video visits, or payment flows. Medication dose logging records a patient action; it does not schedule an alarm. Only a patient account can sign in; doctor, organization, and platform workspaces remain on web.

## Run locally

From the repository root:

```sh
npm install
npm run dev
```

Set `EXPO_PUBLIC_API_URL` for the mobile process when testing a local API. Use `http://localhost:4000` for the iOS simulator, `http://10.0.2.2:4000` for the standard Android emulator, or the computer's LAN address for a physical phone. The built app defaults to the same-origin API proxy at `https://nabd-sable.vercel.app`.

Start Expo from this workspace with `npm run start -w @nabd/mobile`. Run `npm run typecheck -w @nabd/mobile` before making a build.

## Create device builds

`eas.json` provides internal preview and production build profiles. The public website's rolling preview APK is a test-signed ARM64 Release build for smaller downloads; it is not a store-signed production binary.

```sh
npx eas-cli build --platform android --profile preview
npx eas-cli build --platform ios --profile preview
```

Before the first build, sign in to Expo and link this app to an EAS project (`npx eas-cli login`, then `npx eas-cli init`). EAS will ask for Android/iOS signing credentials. Store distribution also requires the owner's Google Play Console and Apple Developer/App Store Connect accounts, store metadata, privacy disclosures, and review approval. These accounts and credentials are intentionally not stored in the repository.

The Android application ID and iOS bundle ID are `com.nabd.health`; change them before store release if that identifier is already owned by another app.

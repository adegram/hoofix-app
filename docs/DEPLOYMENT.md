# Putting Hoofix live

Do the steps in order. After step 1 you have a working demo on the internet to show people. Steps 2 to 4 make it real. Steps 5 to 7 put it in the App Store and Google Play.

**Start these first, because they take the longest:** company registration, a D-U-N-S number (free, needed for company accounts at Apple and Google), the Termii sender name, and Paystack business approval.

## What you need

| Account | What for | Cost |
| --- | --- | --- |
| [Render](https://render.com) (or any host that runs Docker) | Server, website, database | Monthly, see their pricing |
| A domain name | `hoofix.com` or similar | Yearly |
| [Termii](https://termii.com) | Login codes by text | Per text |
| [Paystack](https://paystack.com) | Card and transfer payments | A fee per payment |
| [Expo](https://expo.dev) | Builds the store apps in the cloud, so no Mac tools needed | Free tier, then paid |
| [Apple Developer Program](https://developer.apple.com/programs/) | App Store | US$99 a year |
| [Google Play Console](https://play.google.com/console) | Google Play | US$25 once |

Prices change. Check each site before you pay.

## 1. Put the demo online

1. On Render choose **New > Blueprint** and pick this repository. It reads `render.yaml` and sets up the server and database.
2. It asks for a few settings. For now fill in only `PUBLIC_URL` and `PUBLIC_SITE_URL`, both with the address Render gives you, such as `https://hoofix.onrender.com`. Leave the rest blank.
3. When it finishes, open the address for the website and add `/app/` for the app.
4. Open `/api/health`. The `ip` shown should be your own internet address (search "what is my IP"). If it isn't, raise `TRUST_PROXY_HOPS` by one and check again. This matters: the limits on login attempts count by address.

The demo has sample Fixers who reply by themselves, login codes on screen and pretend payments. **Never let real customers use it.**

**Another host:** build the `Dockerfile`, give it a Postgres database and the settings in `server/.env.example`. The `PUBLIC_*` settings are used while building, so pass them as build arguments. To try it on your own computer: `docker compose up --build`.

Run **one** copy of the server. Live updates are kept in memory, so two copies would miss each other's messages. When you outgrow one, add the Socket.IO Redis adapter first.

## 2. Use your own domain

1. Add the domain in Render and copy the records it gives you to your domain provider.
2. Change `PUBLIC_URL` and `PUBLIC_SITE_URL` to `https://yourdomain.com` and redeploy.

## 3. Texts and payments

**Termii:** ask for a sender name (approval can take days), then set `TERMII_API_KEY` and `TERMII_SENDER_ID`. The `dnd` route is needed to reach numbers that block marketing texts. Only Nigerian numbers get codes.

**Paystack:** start with the *test* secret key in `PAYSTACK_SECRET_KEY`. In Paystack, under Settings > API Keys & Webhooks, set the webhook to:

```
https://yourdomain.com/api/payments/webhook
```

Pay for a test job with Paystack's test card. Check the job shows as paid and the Fixer's balance goes up. Swap to the live key only after that. Without a Paystack key the app offers cash only.

## 4. Go live for real

Use a **new, empty database**. Don't reuse the demo's: it has sample people in it.

1. Set `DEMO_MODE` to `false`. The server refuses to start without Termii, on purpose.
2. Set `ADMIN_PHONES` to your team's numbers, such as `+2348012345678`, separated by commas. They log in at `/admin`.
3. Set `SUPPORT_EMAIL`, `PUBLIC_SUPPORT_EMAIL` and `PUBLIC_COMPANY`.
4. Turn on daily database backups, and restore one once to be sure it works.
5. Have a Nigerian lawyer read `/privacy` and `/terms`. They are careful drafts, not legal advice. You hold ID photos and locations, so ask about the Nigeria Data Protection Act and registering with the NDPC. Ask too whether holding Fixers' balances needs a licence or a licensed partner.
6. Do one real job end to end with a small amount: sign up both people, approve the Fixer in `/admin`, book, start with the code, pay, rate, withdraw.

**Every day someone must open `/admin`** to approve Fixers, pay withdrawals, answer reports and make refunds. Withdrawals and refunds are done by hand in your bank or Paystack, then marked there.

## 5. Build the phone apps

First settle the app's permanent ID in `mobile/app.config.ts`. It is `com.hoofix.app`. After the first upload it can never change.

```bash
cd mobile && npm ci
```
```bash
npx eas-cli login
```
```bash
npx eas-cli init
```

Paste the project ID and your Expo account name into `EAS_PROJECT` and `EXPO_ACCOUNT` at the top of `app.config.ts`.

Then add these in the project's **Environment variables** on expo.dev, for *development*, *preview* and *production*:

| Name | Value |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | `https://yourdomain.com` |
| `GOOGLE_MAPS_ANDROID_KEY` | From Google Cloud, with *Maps SDK for Android* on, limited to `com.hoofix.app`. Without it Android shows a simple drawn map. |
| `GOOGLE_SERVICES_JSON` | As a **file**: `google-services.json` from a Firebase project with an Android app called `com.hoofix.app`. Needed for Android notifications. |

For Android notifications, also add the Firebase service account key with `npx eas-cli credentials` (Android > Google Service Account > Push Notifications). For iPhone, let the build create the push key when it offers.

**Try it on real phones before you submit:**

```bash
npx eas-cli build --profile preview --platform all
```

Install from the link it gives you. The app has so far only been run in a browser, so check these with two phones: login text, photos and camera, the map, notifications with the app closed, a call, a payment, and the keyboard on small screens.

**Store versions:**

```bash
npx eas-cli build --profile production --platform all
```

## 6. App Store

1. In App Store Connect create the app with your bundle ID. Copy the text from [STORE-LISTING.md](STORE-LISTING.md).
2. Send the build with `npx eas-cli submit --platform ios`, then try it through TestFlight.
3. Screenshots must come from the real app on an iPhone in the sizes Apple asks for.
4. **Reviewer login.** Set `REVIEW_LOGINS` on the server to spare numbers and codes, such as `+2348000000991:482913,+2348000000992:615204`. Set one up as a Client and one as an approved Fixer, and give Apple both. Choose your own codes, and remove them after approval.
5. Have several real approved Fixers online. Reviewers reject apps that look empty.
6. Answer App Privacy with the table in the listing file. Payments are for work done in person, so Apple's in-app purchase does not apply.

## 7. Google Play

1. Prefer an **organisation** account. A new *personal* account must first run a closed test with at least 12 people for 14 days in a row ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)).
2. Create the app and upload the first `.aab` file by hand. After that `npx eas-cli submit --platform android` works.
3. Fill in Data safety from the listing file. The account deletion page is `https://yourdomain.com/delete-account`.
4. Give the same reviewer logins under *App access*.
5. Go from internal testing to closed testing to production.

When both are live, set `PUBLIC_APP_STORE_URL` and `PUBLIC_PLAY_URL` and redeploy. The website then shows the store buttons.

## Updates

- **Server and website:** push to `main`. Database changes run by themselves at start. Add new ones to the end of the list in `server/src/db.ts`; never edit old ones.
- **Apps:** raise `version` in `app.config.ts`, build and submit again. Older apps stay on people's phones, so keep the server working with them.

## Known limits

- Location is shared only while the Fixer has the app open.
- Calls are ordinary calls, so each side sees the other's number once a job is agreed.
- ID checks are done by a person looking at a photo. There is no automatic NIN check.
- Photos are kept in the database. Move them to file storage once it grows past a few gigabytes.
- If a client pays by transfer after a job is cancelled, it shows under Refunds for your team to return.

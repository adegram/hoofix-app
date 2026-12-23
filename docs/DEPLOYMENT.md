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
| [Firebase](https://firebase.google.com) | Delivers notifications to Android phones | Free |
| [Apple Developer Program](https://developer.apple.com/programs/) | App Store | US$99 a year |
| [Google Play Console](https://play.google.com/console) | Google Play | US$25 once |

Prices change. Check each site before you pay.

To build the apps you also need a Mac with [Xcode](https://apps.apple.com/app/xcode/id497799835) (iPhone) and [Android Studio](https://developer.android.com/studio) (Android). Both are free. Android Studio also runs on Windows and Linux.

## 1. Put the demo online

1. On Render choose **New > Blueprint** and pick this repository. It reads `render.yaml` and sets up the server and database.
2. It asks for a few settings. For now fill in only `PUBLIC_URL` and `PUBLIC_SITE_URL`, both with the address Render gives you, such as `https://hoofix.onrender.com`. Leave the rest blank.
3. When it finishes, open the address for the website and add `/app/` for a version of the app that runs in the browser.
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

There are two apps: `ios/` in Swift and `android/` in Kotlin. Both use the ID `com.hoofix.app`. Settle that before your first upload, because it can never change afterwards.

### iPhone

1. Open `ios/Hoofix.xcodeproj` in Xcode.
2. Click the blue **Hoofix** at the top left, then **Signing & Capabilities**, and pick your team. A free Apple account is enough to try the app on your own iPhone. The store and notifications need the paid one.
3. In `ios/Config/Release.xcconfig` set `HOOFIX_SERVER` to your address. Keep the odd `$()` between the slashes: `https:/$()/yourdomain.com`.
4. Press **Run** to open it in the iPhone simulator. While developing it talks to a server on your own computer (`ios/Config/Debug.xcconfig`).

### Android

1. Open the `android/` folder in Android Studio and let it finish loading.
2. In `android/gradle.properties` set `hoofix.server.release` to `https://yourdomain.com`.
3. Press **Run** to open it in the Android emulator. While developing it talks to a server on your own computer (`hoofix.server.debug`).
4. For the real map, make a key in Google Cloud with *Maps SDK for Android* switched on, limited to `com.hoofix.app`. Put it in `android/local.properties` as `GOOGLE_MAPS_ANDROID_KEY=...`. That file never goes to GitHub. Without a key the app shows a simple drawn map.

### Notifications

The server sends notifications straight to Apple and Google. Turn a key file into one line for the server's settings with `base64 -i the-file | tr -d '\n'`.

| Server setting | Where it comes from |
| --- | --- |
| `APNS_KEY` | developer.apple.com > Certificates, Identifiers & Profiles > Keys. Make a key with *Apple Push Notifications service*, for both sandbox and production. You can download the `.p8` file only once. |
| `APNS_KEY_ID`, `APNS_TEAM_ID` | Shown next to the key, and under Membership. |
| `FIREBASE_SERVICE_ACCOUNT` | Firebase > Project settings > Service accounts > Generate new private key. |

Android also needs `google-services.json` from the same Firebase project (add an Android app called `com.hoofix.app`). Put it in `android/app/`. It stays out of GitHub.

**These keys can send messages to all your users. Keep them only in the server's settings.**

### Try both on real phones before you submit

So far both apps have only been tested in the iPhone simulator and the Android emulator, with a pretend payment page, no real texts or notifications, and a drawn map on Android. Check these on an iPhone and an Android phone: the login text, taking photos with the camera, the map, notifications with the app closed, a call, a payment, and the keyboard on a small screen.

## 6. App Store

1. In App Store Connect create the app with your bundle ID. Copy the text from [STORE-LISTING.md](STORE-LISTING.md).
2. In Xcode choose **Any iOS Device** at the top, then **Product > Archive**, then **Distribute App**. Try that version through TestFlight.
3. Screenshots must come from the real app on an iPhone in the sizes Apple asks for.
4. **Reviewer login.** Set `REVIEW_LOGINS` on the server to spare numbers and codes, such as `+2348000000991:482913,+2348000000992:615204`. Set one up as a Client and one as an approved Fixer, and give Apple both. Choose your own codes, and remove them after approval.
5. Have several real approved Fixers online. Reviewers reject apps that look empty.
6. Answer App Privacy with the table in the listing file. Payments are for work done in person, so Apple's in-app purchase does not apply.

## 7. Google Play

1. Prefer an **organisation** account. A new *personal* account must first run a closed test with at least 12 people for 14 days in a row ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)).
2. In Android Studio choose **Build > Generate Signed App Bundle**. The first time, it helps you make an upload key. **Back up that key file and its password** somewhere safe and never put them in GitHub. Create the app in Play Console and upload the `.aab` file.
3. Fill in Data safety from the listing file. The account deletion page is `https://yourdomain.com/delete-account`.
4. Give the same reviewer logins under *App access*.
5. Go from internal testing to closed testing to production.

When both are live, set `PUBLIC_APP_STORE_URL` and `PUBLIC_PLAY_URL` and redeploy. The website then shows the store buttons.

## Updates

- **Server and website:** push to `main`. Database changes run by themselves at start. Add new ones to the end of the list in `server/src/db.ts`; never edit old ones.
- **iPhone:** raise `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` in `ios/Config/Shared.xcconfig`, then archive and upload again.
- **Android:** raise `versionName` and `versionCode` in `android/app/build.gradle.kts`, then build and upload again.
- **Both:** a change to one app doesn't reach the other. Make it in both, and test both. Older versions stay on people's phones, so keep the server working with them.

## Known limits

- Location is shared only while the Fixer has the app open.
- Calls are ordinary calls, so each side sees the other's number once a job is agreed.
- ID checks are done by a person looking at a photo. There is no automatic NIN check.
- Photos are kept in the database. Move them to file storage once it grows past a few gigabytes.
- If a client pays by transfer after a job is cancelled, it shows under Refunds for your team to return.

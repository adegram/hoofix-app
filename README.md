# Hoofix

People who are good with their hands, and the people who need them. Clients book electricians, hairdressers, carpenters, painters and more, or post a job, name a price and choose from the offers. The two sides are called **Clients** and **Fixers**, and one account can be both.

| Folder | What it is |
| --- | --- |
| `ios/` | The iPhone app (Swift, SwiftUI). |
| `android/` | The Android app (Kotlin, Jetpack Compose). |
| `mobile/` | The first version of the app (React Native). It now only gives the website a browser version at `/app/`. |
| `server/` | The API, live updates, payments and database (Node 24, Fastify, Postgres). |
| `website/` | The public website and the team's admin page at `/admin` (Astro). |
| `e2e/` | Tests that use the browser version, and the helper the phone app tests need. |
| `design/` | The first prototype, and the scripts that draw the icons and pictures. |
| `shared/` | The list of trades and areas. Edit it here, then run `node shared/build.mjs`. |
| `docs/` | [Deployment guide](docs/DEPLOYMENT.md) and [store listing](docs/STORE-LISTING.md). |

## Run it on your computer

You need [Node 24](https://nodejs.org). No database to install: a small one is built in.

```bash
for d in server website mobile e2e; do (cd $d && npm ci); done
(cd website && npm run build) && (cd mobile && EXPO_WEB_BASE=/app npm run build:web)
cd server && DEMO_MODE=true npm start
```

Open http://localhost:8080 for the website and http://localhost:8080/app/ for the app. In demo mode the Fixers are samples who answer by themselves, login codes appear on screen and payments are pretend.

**iPhone app:** with the server running, open `ios/Hoofix.xcodeproj` in Xcode and press Run.

**Android app:** with the server running, open the `android/` folder in Android Studio and press Run. To try a payment in the emulator, start the server with `PUBLIC_URL=http://10.0.2.2:8080`, which is how the emulator reaches your computer.

To use a real phone on the same Wi-Fi, change the server address in `ios/Config/Debug.xcconfig` or `android/gradle.properties` to your computer's network address.

### Where things are in the phone apps

Both apps are laid out the same way, so a screen in one is easy to find in the other.

| Folder | iPhone | Android |
| --- | --- | --- |
| Core: server, login, live updates, moving between screens | `ios/Hoofix/Core` | `android/app/src/main/java/com/hoofix/app/core` |
| Design: colours, icons, buttons, fields | `ios/Hoofix/Design` | `.../design` |
| Screens | `ios/Hoofix/Screens` | `.../screens` |

## Test it

```bash
cd server && npm test        # rules, money, privacy: 40 tests
cd e2e && npm test           # five journeys in a real browser (needs Google Chrome)
```

The phone apps have five journeys each. Start the helper with `node e2e/phones.mjs`, then:

```bash
cd ios && xcodebuild test -project Hoofix.xcodeproj -scheme Hoofix -destination 'platform=iOS Simulator,name=iPhone 17'
cd android && ./gradlew connectedDebugAndroidTest   # with an emulator running
```

GitHub runs the server and browser tests on every push, runs the server tests again on real Postgres, and checks that both phone apps build.

## How the money works

- The client and Fixer agree a price in the app before anyone travels.
- Paid by card or transfer: Paystack collects it, Hoofix keeps its fee (10%, `PLATFORM_FEE_PERCENT`) and the rest goes on the Fixer's balance.
- Paid in cash: the Fixer keeps the cash and the fee comes off their balance.
- Fixers ask to withdraw in the app. Your team sends the bank transfer and marks it paid in `/admin`.

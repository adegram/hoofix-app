# Hoofix

People who are good with their hands, and the people who need them. Clients book electricians, hairdressers, carpenters, painters and more, or post a job, name a price and choose from the offers. The two sides are called **Clients** and **Fixers**, and one account can be both.

| Folder | What it is |
| --- | --- |
| `mobile/` | The iPhone and Android app (Expo, React Native). The same code also runs in a browser at `/app/`. |
| `server/` | The API, live updates, payments and database (Node 24, Fastify, Postgres). |
| `website/` | The public website and the team's admin page at `/admin` (Astro). |
| `e2e/` | Tests that use the real app in a real browser. |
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

To run it on a phone, make a development build (step 5 of the deployment guide), put your computer's network address in `mobile/.env` as `EXPO_PUBLIC_API_URL`, then `cd mobile && npm start`.

## Test it

```bash
cd server && npm test        # rules, money, privacy: 36 tests
cd e2e && npm test           # five journeys in a real browser (needs Google Chrome)
```

GitHub runs both on every push, and runs the server tests again on real Postgres.

## How the money works

- The client and Fixer agree a price in the app before anyone travels.
- Paid by card or transfer: Paystack collects it, Hoofix keeps its fee (10%, `PLATFORM_FEE_PERCENT`) and the rest goes on the Fixer's balance.
- Paid in cash: the Fixer keeps the cash and the fee comes off their balance.
- Fixers ask to withdraw in the app. Your team sends the bank transfer and marks it paid in `/admin`.

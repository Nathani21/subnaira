<img src="assets/images/icon.png" alt="Subnaira icon" width="96" />

# Subnaira

![Tests](https://github.com/Nathani21/subnaira/actions/workflows/tests.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)

**Every subscription you pay, in Naira.** A mobile app for people in Nigeria who pay for Netflix, Spotify, iCloud or ChatGPT in dollars alongside DStv, data plans and the gym in Naira. It converts dollar charges at your exchange rate, shows what everything really costs per month, and reminds you the day before each renewal.

Built with Expo (React Native + TypeScript) for Android and iPhone from one codebase. Everything stays on the phone: no account, no server.

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Home: monthly total, exchange rate and upcoming charges" width="250" />
  <img src="docs/screenshots/bubbles.jpg" alt="Bubbles: each subscription sized by monthly cost, with quick facts" width="250" />
  <img src="docs/screenshots/add.jpg" alt="Adding a subscription" width="250" />
</p>

## Features

- **Monthly total in Naira.** Weekly, monthly, quarterly and yearly charges are all spread over a month, and dollar subscriptions are converted at the rate you set
- **Soonest charge first.** "Tomorrow", "In 3 days"… for every subscription
- **Bubbles view.** Each subscription is a bubble sized by what it costs you per month (green for Naira, blue for dollars), so the expensive ones stand out, with quick facts like how much of your spending is in dollars and what it adds up to in a year
- **Renewal reminders.** A notification before each charge, e.g. *"Netflix renews tomorrow: $15.49 (about ₦23,235)"*. Choose how many days before and what time in Settings
- **Add, edit and delete** subscriptions, with friendly validation that never throws away what you typed
- **Demo data** to try the app in one tap

## How it's built

| | |
|---|---|
| App | Expo SDK 58, React Native, TypeScript (strict), Expo Router |
| Storage | AsyncStorage, one versioned JSON document, validated on every read and write |
| Charts | Circle packing with `d3-hierarchy`, drawn with `react-native-svg` |
| Reminders | `expo-notifications` local notifications (no push server needed) |
| Tests | Jest (`jest-expo`), 425 tests |
| CI | GitHub Actions: type check + tests on every pull request |
| Review | Every change goes through a pull request reviewed by CodeRabbit; `main` is protected |

### Project structure

```
src/
  lib/          Pure logic, no React Native imports, fully unit-tested
  data/         The only code that talks to the phone (storage, notifications)
  hooks/        React hooks that connect the two
  components/   UI pieces (forms, cards, the bubble chart)
  app/          Screens (Expo Router), which only compose the pieces above
__tests__/      Jest tests for src/lib and src/data/storage
```

Keeping the logic in `src/lib` means the money, date and reminder rules are tested without a phone, and screens stay small.

### Engineering decisions

- **Money is always whole kobo or cents, never decimals.** ₦1,550.50 is stored as `155050`. Typed amounts are parsed digit by digit, so `0.1 + 0.2` problems can't happen. All rounding goes through one helper, and values are kept within JavaScript's safe-integer range
- **Dates are plain `YYYY-MM-DD` strings,** with "today" passed in, so date logic is testable and has no time-zone bugs. Monthly charges keep their day: 31 Jan → 28 Feb → 31 Mar
- **Saved data is never trusted.** It's checked field by field when loaded; bad data is reported, never silently replaced, so a bug can't wipe someone's subscriptions
- **Reminders are planned, then scheduled.** A pure function plans the next 5 charges per subscription (up to 60 in total, under iOS's limit); the app re-plans whenever it opens or the data changes
- **Formatting is hand-written** instead of `Intl`, so ₦ amounts look the same on every phone and in tests

## Run it yourself

You need [Node.js](https://nodejs.org) (LTS) and the **Expo Go** app on your phone.

```bash
git clone https://github.com/Nathani21/subnaira.git
cd subnaira
npm install
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

```bash
npm test            # run the tests
npm run typecheck   # TypeScript check
```

## Roadmap

- [x] Subscriptions in Naira and dollars, monthly total, exchange rate
- [x] Bubbles view
- [x] Add, edit, delete
- [x] Renewal reminders
- [x] Date picker
- [x] Settings (reminder day and time)
- [ ] Free-trial calendar with reminders before a trial turns paid
- [ ] Service logos
- [ ] Bubble themes, including seasonal ones
- [ ] Play Store and App Store release

## License

[MIT](LICENSE)
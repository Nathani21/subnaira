<img src="assets/images/icon.png" alt="Subnaira icon" width="96" />

# Subnaira

![Tests](https://github.com/Nathani21/subnaira/actions/workflows/tests.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)

[![Download for Android](https://img.shields.io/badge/Download_for_Android-beta-15803d?style=for-the-badge&logo=android&logoColor=white)](https://github.com/Nathani21/subnaira/releases)

**Every subscription you pay, in Naira.** A mobile app for people in Nigeria who pay for ChatGPT, iCloud or other services in dollars alongside Netflix, DStv, data plans and the gym in Naira. It converts dollar charges at your exchange rate, shows what everything really costs per month, puts every charge on a calendar, and sends a reminder before upcoming renewals, especially before a free trial turns into a bill.

Built with Expo (React Native + TypeScript). It runs on Android today; the same code is meant for iPhone too, but hasn't been tested there yet. Everything stays on the phone: no account, no server ([privacy policy](PRIVACY.md)).

<p align="center">
  <img src="docs/screenshots/home.jpg" alt="Home: monthly total, exchange rate and upcoming charges" width="250" />
  <img src="docs/screenshots/calendar.jpg" alt="Calendar: a dot on every charge day, and what's due on the day you tap" width="250" />
  <img src="docs/screenshots/bubbles.jpg" alt="Bubbles: each subscription sized by monthly cost, with quick facts" width="250" />
</p>
<p align="center">
  <img src="docs/screenshots/add.jpg" alt="Adding a subscription as a free trial" width="250" />
  <img src="docs/screenshots/settings.jpg" alt="Settings: reminder day and time, and the monthly roundup" width="250" />
</p>

## Try it on Android

You need Android 7 or newer on an ARM device, which covers almost every phone. It won't install on most emulators or on some Chromebooks.

1. On your phone, open the [releases page](https://github.com/Nathani21/subnaira/releases) and download `subnaira.apk` from the newest version (about 28 MB)
2. Open the file and allow installs from your browser when Android asks. It warns you because the app isn't on the Play Store yet
3. Add a subscription, or tap **Try demo subscriptions**, and turn on reminders

To update, install a newer version over the old one; your subscriptions stay. Found a problem? Write to nooblabs.apps@gmail.com.

## Features

- **Monthly total in Naira.** Weekly, monthly, quarterly and yearly charges are all spread over a month, and dollar subscriptions are converted at the rate you set
- **Soonest charge first.** "Tomorrow", "In 3 days"… for every subscription
- **Free trials.** Mark a subscription as a free trial and it shows *"Free trial · ends Tue 15 Dec"*. The reminder before it ends says *"Your Netflix free trial ends tomorrow. Cancel now if you don't want to pay ₦6,500."* Added one after its reminder time had already passed? A catch-up reminder comes about an hour later, unless the trial is over by then
- **Calendar.** A month view with a green dot on every payment day and a red dot where a free trial ends. Tap a day to see what's due
- **Bubbles view.** Each subscription is a bubble sized by what it costs you per month (green for Naira, blue for dollars), so the expensive ones stand out. Names that don't fit become a short monogram ("MD" for Mobile data), and quick facts show how much of your spending is in dollars and what it adds up to in a year
- **Share without showing amounts.** The Share button on Bubbles makes a picture with percentages only (*"47% is ChatGPT Plus"*) and opens the phone's share menu. The picture is made on the phone, and nothing is sent until you choose where
- **Renewal reminders.** A notification before upcoming charges, e.g. *"ChatGPT Plus renews tomorrow: $20 (about ₦30,000)"*. Choose how many days before and what time in Settings. Reminders are planned ahead (the next five renewals of each subscription, up to 60 in all) and topped up whenever you open the app, so open it now and then to keep them coming
- **Monthly roundup.** On the last day of each month: what your subscriptions came to that month, plus one true (and slightly cheeky) line, e.g. *"November: ₦42,235 on subscriptions 💸 · 55% of it was in dollars. The exchange rate sends its regards 📉"*. It's an estimate worked out from the subscriptions you have saved, not a record of payments from your bank. Can be switched off
- **Add, edit and delete** subscriptions, with friendly validation that never throws away what you typed
- **Demo data** with five common Nigerian subscriptions, to try the app in one tap

## How it's built

| | |
|---|---|
| App | Expo SDK 58, React Native, TypeScript (strict), Expo Router |
| State | Shared providers for saved data, settings and notification planning, so a change on any screen shows everywhere at once |
| Storage | AsyncStorage, one versioned JSON document (upgraded automatically from older versions), validated on every read and write |
| Charts | Circle packing with `d3-hierarchy`, drawn with `react-native-svg` |
| Sharing | `react-native-view-shot` turns the picture into a PNG, `expo-sharing` opens the share menu |
| Notifications | `expo-notifications` local notifications (no push server needed): renewal reminders and the monthly roundup, each kind scheduled and cancelled by name |
| Tests | Jest (`jest-expo`), 624 tests |
| CI | GitHub Actions: type check + tests on every pull request |
| Review | Every change goes through a pull request reviewed by CodeRabbit; `main` is protected |

### Project structure

```
src/
  lib/          Pure logic, no React Native imports, fully unit-tested
  data/         The only code that talks to the phone (storage, notifications)
  hooks/        Shared state providers and React hooks that connect the two
  components/   UI pieces (forms, cards, the calendar, the bubble chart)
  app/          Screens (Expo Router), which only compose the pieces above
__tests__/      Jest tests for src/lib and src/data/storage
```

Keeping the logic in `src/lib` means the money, date, calendar and notification rules are tested without a phone, and screens stay small.

### Engineering decisions

- **Money is always whole kobo or cents, never decimals.** ₦1,550.50 is stored as `155050`. Typed amounts are parsed digit by digit, so `0.1 + 0.2` problems can't happen. All rounding goes through one helper, each converted charge is rounded before totals are added up, and values are kept within JavaScript's safe-integer range
- **Dates are plain `YYYY-MM-DD` strings,** with "today" passed in, so date logic is testable and has no time-zone bugs. Monthly charges keep their day: 31 Jan → 28 Feb → 31 Mar. The calendar, Home, reminders and the roundup all use the same charge-date function, so they never disagree
- **Saved data is never trusted.** It's checked field by field when loaded; bad data is reported, never silently replaced, so a bug can't wipe someone's subscriptions. A failed save leaves your saved data unchanged and says so
- **Notifications are planned, then scheduled.** Pure functions plan the next charges per subscription (up to 60 in total, under iOS's limit) and the next three monthly roundups; the app re-plans whenever it opens, comes back to the foreground, or the data or settings change. Reminders and roundups are named, so re-planning one never cancels the other
- **Formatting is hand-written** instead of `Intl`, so ₦ amounts look the same on every phone and in tests. Text handling avoids regex features the phone's JavaScript engine (Hermes) doesn't support
- **No third-party logos.** Bubbles use monograms worked out from the name instead: no trademark issues, works offline, and nothing about your subscriptions leaves the phone

## Run it yourself

You need [Node.js](https://nodejs.org) (LTS) and the **Expo Go** app (for SDK 58) on your phone.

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

To build your own APK, use [EAS Build](https://docs.expo.dev/build/introduction/) (needs a free Expo account; in your own copy, first remove `owner` and `extra.eas` from `app.json`):

```bash
npx eas-cli@latest build --platform android --profile preview
```

## Roadmap

- [x] Subscriptions in Naira and dollars, monthly total, exchange rate
- [x] Bubbles view
- [x] Add, edit, delete
- [x] Renewal reminders
- [x] Date picker
- [x] Settings (reminder day and time)
- [x] Free trials, with their own reminder
- [x] Calendar
- [x] Monthly roundup notification
- [x] Bubble monograms (instead of service logos)
- [x] Monogram badges on Home and the Calendar
- [x] Sharing the bubbles as an image, with percentages instead of amounts
- [x] Android beta, installed from GitHub
- [ ] Play Store release
- [ ] iPhone version

## License

[MIT](LICENSE)
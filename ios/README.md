# Worshiply for iPhone

A small Swift app around the Worshiply site. It opens https://worshiply.pages.dev full screen, so **pushing to `main` updates
the app too**. Only changes inside this folder need a new version on TestFlight. No third-party code.

## What the phone adds

| Feature | How |
|---|---|
| Adhan reminders with the app closed | The site works out 60 days of times (`assets/js/app.js`); `Reminders.swift` gives iOS the next 60 reminders and tops them up when the app opens, or in the background when iOS allows |
| Home Screen and Lock Screen widgets | `WorshiplyWidget`, from the same saved times |
| Qibla compass | True north from the phone, with a tap you can feel when you face the Qibla |
| Calendar | "Add to calendar" opens the iPhone's own new-event screen |
| Works offline | The site's service worker, after the first visit |
| Also | One location question, printing, share sheet, hold the app icon for Prayer times, Qibla and AI Planner |

There is **no prayer maths in Swift** on purpose: change it in `assets/js/core.js` and the widget and reminders follow.

`bridge.js` runs before each page and connects browser features (notifications, location, compass, print) to `Bridge.swift`.
Pages can check `MH.app` for wording that differs in the app. "Continue with Google" is hidden there, because Google blocks its
sign-in page inside apps; email and password work.

## Run it

1. Install **Xcode 27** (Mac App Store). Apple only accepts uploads from Xcode 26 or later, and older versions don't run on macOS 27.
2. Open `ios/Worshiply.xcodeproj`, pick an iPhone at the top, press Run.
3. To try local changes to the site: Product > Scheme > Edit Scheme > Run > Arguments, add the environment variable
   `WORSHIPLY_URL` = `http://localhost:8000/`. This works in test builds only.

Tests: Product > Test opens the app and taps through it.

## Put it on TestFlight

Build 1 (version 1.0) was uploaded on 31 December 2026. For every later upload:

1. Raise **Build** (`CURRENT_PROJECT_VERSION`) by one. Apple refuses a number it has already had.
2. In Xcode choose the team under **Signing & Capabilities** for `Worshiply` and `WorshiplyWidget` (don't commit the team ID).
3. Pick **Any iOS Device**, then Product > Archive > Distribute App > TestFlight.

Already set up, only needed again for a new account: the App IDs `app.worshiply` and `app.worshiply.widget`, both ticked for the
App Group `group.app.worshiply` on developer.apple.com (building from the command line didn't add the group by itself), and the listing on
appstoreconnect.apple.com. If signing or a new listing suddenly fails, the account owner probably has a new Apple agreement to accept.

The listing is called **Worshiply: Prayer & Mosque**, because "Worshiply" alone was taken. Under the icon it still says Worshiply.

The bundle ID can't be changed once an app is uploaded.

## Before the App Store (not needed for TestFlight)

- **Move to worshiply.app first**, if we buy it. Settings are saved per web address, so changing it later resets everyone's app.
  Change `home` in `WebViewController.swift`; the address is already in `WKAppBoundDomains`.
- Apple doesn't accept demo features. Donations open the mosque's own page. Chat must be open and looked after, with reports
  answered within a day, or its link left out of the app.
- Tips to our own team inside the app may have to use Apple's payments.

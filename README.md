<p align="center">
  <a href="https://faarisaahmed.github.io/mc2/"><img src="docs/readme/banner.jpg" alt="Worshiply: prayer times, Qibla, events for every age, day planner, and mosques near you" width="100%"></a>
</p>

<p align="center">
  <a href="https://faarisaahmed.github.io/mc2/"><img src="https://img.shields.io/badge/Open_the_live_site-0f5132?style=for-the-badge&logoColor=white" alt="Open the live site"></a>
  &nbsp;
  <a href="#run-it-locally"><img src="https://img.shields.io/badge/Run_it_locally-c8a24a?style=for-the-badge" alt="Run it locally"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/build-none_needed-0a3622?style=flat-square&labelColor=1d1d1f" alt="No build step">
  <img src="https://img.shields.io/badge/stack-HTML_·_CSS_·_JavaScript-0a3622?style=flat-square&labelColor=1d1d1f" alt="Plain HTML, CSS and JavaScript">
  <img src="https://img.shields.io/badge/prayer_times-verified_vs_Aladhan-c8a24a?style=flat-square&labelColor=1d1d1f" alt="Prayer times verified against Aladhan">
  <img src="https://img.shields.io/badge/hosted_on-GitHub_Pages-0a3622?style=flat-square&labelColor=1d1d1f" alt="Hosted on GitHub Pages">
</p>

<br>

**Worshiply** gives a mosque one clean, simple home for everything its community needs: accurate prayer times, the Qibla, events sorted by age and interest, a day planner that fits every salah into your schedule, a community chat, a map of nearby mosques, an Islamic calendar, and donations. It is designed for every age, from grandparents to kids.

It starts with the **[Muslim Center of Greater Princeton (MCGP)](https://themuslimcenter.org)** in West Windsor, NJ.

> Most mosques don't have an organized app. People miss prayers and events (the ones that help them grow closer to Allah and to their community) because the information is scattered across flyers, group chats, and websites. Worshiply puts it in one place and personalizes it for each person.

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/home-dark.jpg">
  <img src="docs/readme/home-light.jpg" alt="Worshiply home page showing a countdown to the next prayer and today's prayer times" width="100%">
</picture>

<br>

## Contents

- [Highlights](#highlights)
- [A closer look](#a-closer-look)
- [All features](#all-features)
- [Accuracy](#accuracy)
- [What works today](#what-works-today)
- [Run it locally](#run-it-locally)
- [Editing content](#editing-content)
- [Project structure](#project-structure)
- [Design](#design)
- [Accessibility](#accessibility)
- [Privacy](#privacy)
- [Roadmap](#roadmap)
- [Team](#team)
- [Credits](#credits)

## Highlights

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>Accurate prayer times</h3>
      Calculated in the browser for any location. Checked against the Aladhan API for every day of a year, in 10 cities, with every method. Hanafi Asr by default.
    </td>
    <td width="33%" valign="top">
      <h3>Events for every age</h3>
      Adults, Teens, Kids, Young adults, and Seniors, filtered by interest and ranked by what suits you. Add any event to your own calendar.
    </td>
    <td width="33%" valign="top">
      <h3>A planner built around salah</h3>
      Type your day in plain words. Worshiply fits each prayer into its valid window, flags conflicts, and suggests events you have time for.
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <h3>Qibla, anywhere</h3>
      Exact bearing to the Kaaba, plus a live phone compass that tells you which way to turn.
    </td>
    <td width="33%" valign="top">
      <h3>Mosques near you</h3>
      Real mosques from OpenStreetMap on a calm map, with directions and each mosque's next prayer.
    </td>
    <td width="33%" valign="top">
      <h3>Simple for everyone</h3>
      One-question-per-screen setup, larger text in one tap, automatic dark mode, and big touch targets.
    </td>
  </tr>
</table>

## A closer look

<table>
  <tr>
    <td width="50%"><img src="docs/readme/prayer.jpg" alt="Prayer times page"><p align="center"><b>Prayer times</b><br><sub>Countdown, school of thought, and a monthly timetable</sub></p></td>
    <td width="50%"><img src="docs/readme/qibla.jpg" alt="Qibla compass page"><p align="center"><b>Qibla</b><br><sub>58.1° from West Windsor, matching Aladhan</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/events.jpg" alt="Events page with age tabs and interest filters"><p align="center"><b>Events</b><br><sub>Sorted by age group and interest</sub></p></td>
    <td width="50%"><img src="docs/readme/planner.jpg" alt="AI Planner placing the five prayers around school and family time"><p align="center"><b>AI Planner</b><br><sub>Tap what you're doing; every prayer is fitted in</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/calendar.jpg" alt="Islamic calendar with Hijri and Gregorian dates"><p align="center"><b>Islamic calendar</b><br><sub>Hijri and Gregorian dates, fasting guidance</sub></p></td>
    <td width="50%" align="center"><img src="docs/readme/phone-home.jpg" alt="Worshiply on a phone in dark mode" width="46%"><p align="center"><b>On your phone</b><br><sub>Built for phones first, light or dark</sub></p></td>
  </tr>
</table>

## All features

| Feature | What it does |
|---|---|
| **Prayer times** | Fajr, Sunrise, Dhuhr, Asr, Maghrib, and Isha for any location, with a live countdown, a monthly timetable, printing, and optional adhan notifications. |
| **School of thought** | Hanafi by default (Asr when shadow = 2×), or Shafi'i, Maliki, and Hanbali (shadow = 1×). Seven Fajr and Isha methods: ISNA, MWL, Egypt, Umm al-Qura, Karachi, Tehran, and Jafari. |
| **Qibla finder** | Great-circle bearing to the Kaaba and a live phone compass (iOS and Android) that says "turn left" or "turn right", and vibrates when you face the Qibla (Android and the iPhone app; iPhones don't allow vibration from websites). Shows the distance to Makkah. |
| **Events** | Adults, Teens, and Kids tabs (from the team's original sketch), plus Young adults and Seniors. Interest filters, a "Best for me" ranking, search, and `.ics` export. |
| **AI Planner** | Pick a day, tap what you're doing (work, doctor, family), and set the time with big plus and minus buttons, or type it. Every prayer is placed in its valid window, Jumu'ah included, and matching events are suggested. If the day isn't working, "I'm tired", "It's too much" or your own words get a suggested change to accept or refuse. A day can repeat weekly, print, or go to a phone's calendar. |
| **Chat** | Rooms for everyone, questions for the imam, events and rides, youth, sisters and volunteers. Opens read-only; writing takes a deliberate tap and a "Send this message?" step. Every message is checked for links, contact details, scams, insults and spam first. |
| **Mosques near you** | Live map of real mosques from OpenStreetMap, with Worshiply mosques pinned in gold. Distance, directions, and each mosque's next prayer. |
| **Add your mosque** | Two choices: "I help run it" (full application) or "I pray there" (a one-minute suggestion). Both wait for the Worshiply team; nothing is public until someone approves it. Approving a suggestion puts the mosque on the map without giving the sender its page. |
| **Accounts** | Optional sign-in with Google or email. Your settings follow you to every device, and you can sign up for events and volunteer shifts. |
| **Team dashboard** | The Worshiply team signs in to see what's waiting, applications by week, live mosques, events and sign-ups, and what needs attention. |
| **Mosque dashboard** | Mosque teams update iqamah and Jumu'ah times, events, and announcements, and see who signed up. Owners manage the mosque's info and invite editors. |
| **Announcements** | News, urgent notices, and janazah announcements on the home page and the mosque's page, between the dates the mosque picks. |
| **Islamic calendar** | Gregorian and Hijri side by side, Islamic holidays, sunnah fasts (and the days fasting is not allowed), and prayer times for any day. |
| **Donations** | Give once, monthly, or every Friday to a chosen cause, plus a zakat calculator using the gold or silver nisab. |
| **Personal settings** | Location, school of thought, age, and interests, asked one simple question at a time. Change them any time in Settings. |
| **Text size and theme** | One button cycles normal, large, and extra-large text. Light and dark follow your device automatically, or can be fixed in Settings. |

## Accuracy

Prayer times are the part that matters most, so every number was checked against outside references.

**Prayer times**
- Calculated in the browser with the standard astronomical method most prayer apps use: sun declination and the equation of time, twilight angles for Fajr and Isha, and shadow length for Asr. See `prayerTimes()` in `assets/js/core.js`.
- Checked against the [Aladhan API](https://aladhan.com/prayer-times-api) for **every day of 2027**: 10 cities (West Windsor, Los Angeles, Toronto, London, Oslo, Cairo, Makkah, Karachi, Jakarta, Sydney) × all 7 methods with Hanafi Asr, plus ISNA with standard Asr. 175,200 times in all.
  - Fajr, Sunrise, Dhuhr, and Maghrib **matched to the minute every day**. Isha matched too, apart from two Aladhan quirks: it labels summer Isha in Oslo (about midnight) with the wrong date, and on Eid al-Fitr it still uses the Ramadan Isha gap.
  - Umm al-Qura Isha is 90 minutes after Maghrib, and 120 minutes in Ramadan, as Aladhan does.
  - Asr was within a minute of Aladhan 99% of the time, up to 5 minutes apart at high latitudes. An independent high-precision check (NOAA solar equations) found Worshiply was the closer one: never more than 0.83 minutes from the precise time, against up to 5 minutes for Aladhan.
- High latitudes use the angle-based rule, the same default Aladhan uses.
- The site shows **adhan (start) times**. Iqamah is set by each mosque, so the site reminds people to confirm with their masjid.

**Hijri date**
- Uses the browser's built-in Umm al-Qura calendar (`Intl`, `islamic-umalqura`) with an arithmetic fallback for older browsers.
- Checked against Aladhan: 24 Oct 2026 = 13 Jumada al-Ula 1448.
- Local moon sighting can differ by a day, so Settings has a ±2 day adjustment.

**Qibla**
- Great-circle bearing to the Kaaba (21.4225° N, 39.8262° E). Matches Aladhan's Qibla API to two decimal places (58.12° from West Windsor).

<details>
<summary><b>Islamic dates, fasting, quotes, and zakat</b></summary>

<br>

**Holidays:** Islamic New Year, Ashura, Mawlid (labelled "observed by many"), Isra' & Mi'raj, Mid-Sha'ban, Ramadan, Laylat al-Qadr (27th, with a note to seek the odd nights), Eid al-Fitr, Hajj, the Day of Arafah, and Eid al-Adha.

**Fasting:** Ramadan is obligatory. Mondays and Thursdays, the White Days (13 to 15), Arafah, Ashura (9th and 10th), and six days of Shawwal are recommended. No fasting on the two Eids or the Days of Tashreeq (11 to 13 Dhu al-Hijjah). The White Day on 13 Dhu al-Hijjah is correctly overridden by Tashreeq.

**Quotes:**

| Quote | Source |
|---|---|
| "The example of those who spend their wealth in the way of Allah is like a seed which grows seven spikes…" | Qur'an, Al-Baqarah 2:261 |
| "Whoever builds a mosque for Allah, Allah will build for him something like it in Paradise." | Sahih al-Bukhari 450, Sahih Muslim 533 |
| The Prophet ﷺ disliked sleeping before Isha and talking after it. | Sahih al-Bukhari 568 |

**Zakat:** 2.5% of net zakatable wealth held for one lunar year, if at or above the nisab (85 g gold or 595 g silver). Metal prices change daily, so the calculator asks for today's price instead of guessing, and suggests asking a scholar about personal situations.

</details>

## What works today

Nothing on the site is pretend. Here is what each part does and where its information comes from.

| Part | Status |
|---|---|
| Prayer times, Hijri dates, Qibla, fasting guidance | **Real**, verified (see [Accuracy](#accuracy)) |
| Mosque map | **Real** mosques from OpenStreetMap (free Overpass API) |
| City search and "Find me automatically" | **Real** (browser location and OpenStreetMap Nominatim) |
| MCGP info, services, education, contacts, events, Friday khutbah times | **Real**, copied from [themuslimcenter.org](https://themuslimcenter.org) and its flyers on 1 January 2027. The khutbah times are for 1 January to 19 February and stop showing after that, so update them then. |
| Programs without a published time | **Left out.** MCGP lists some programs (halaqas, Family Friday Night, Hunger Van shifts) with no day or time, so they aren't on the calendar. Events with a detail still to check say "Confirm with the mosque." Once a mosque's team takes over in the dashboard, they add their own. |
| Accounts, mosque dashboard, iqamah times, announcements, RSVPs | **Real** (Firebase Auth and Firestore). What a mosque team saves is live for everyone within seconds. |
| Booking the hall or rooms (`book.html`) | **Real** for mosques managed on Worshiply: their team lists spaces in the dashboard, signed-in visitors send requests, and the team approves or declines them in the Bookings tab. Other mosques, MCGP included for now, handle bookings themselves, so the page links to their booking page and phone number. |
| AI Planner | **Real, open to everyone.** Claude Haiku reads what someone writes and suggests changes when the day isn't working (`server/assistant.js`), up to 40 requests a day per network and 400 for the whole site. After that, or with the AI turned off, rules in the browser handle short phrases and the quick fixes. Either way prayers are placed by `planner.js`, never by the AI. |
| Chat | **Real, and closed until the team opens it** (dashboard, Chat tab). Three shared rooms for people signed in with a verified email. Only the server can add a message (`server/chat.js`), after the same checks the page runs (`moderation.js`) and daily limits. Two reports hide a message, the team is emailed, and the Chat tab keeps, removes or blocks. Messages are deleted after 90 days. No private messages, and nobody answers as an imam. |
| Donations | **Real, on the mosque's own pages.** Each button opens the mosque's own payment page (for MCGP, the ones linked from its site). Worshiply never takes a payment, a fee or card details. |
| Tips for the team (`support.html`) | **Not open yet.** The page says so until the team's Buy Me a Coffee (or similar) link is in `team.supportUrl` in `data.js`; then it shows a "Leave a tip" button. Payment happens on that site, never on Worshiply. |
| Languages | **English only for now.** The site is built for translation (right-to-left included), and a language appears in the menu once its translation file exists and a fluent speaker has checked it. |
| For mosques page, privacy policy, terms | **Real.** `join.html` explains what a mosque gets, how joining works and pricing (free during early access), then holds the application form. `privacy.html` and `terms.html` are linked from the footer and the Account page; update them when what we store changes. |
| Add your mosque | **Real.** Applications are sent to the Worshiply team (Firebase Firestore) for review. A copy stays in your browser so the mosque shows on your map as "pending", and you can withdraw it. |
| Install as an app | **Real.** Phones and computers can install Worshiply from the browser. After one visit, every page except the map opens offline. Adhan reminders still need the app open. |
| iPhone app | **In testing on TestFlight** ([`ios/`](ios/README.md)), not on the App Store yet. The same site, plus adhan reminders with the app closed, widgets, a true-north compass and the iPhone calendar. |

## Run it locally

No build step, no framework, and no `npm install`.

```bash
git clone https://github.com/faarisaahmed/mc2.git
cd mc2
python3 -m http.server 8000
# open http://localhost:8000
```

Use a local server rather than opening the files directly, because location and some browser features need `http://`. The phone compass needs HTTPS (GitHub Pages provides it) and a phone with a compass sensor.

**Deploying:** push to `main`. GitHub Pages serves the repository root and updates within a minute or two.

## Editing content

Almost everything you would want to change lives in **`assets/js/data.js`**: mosques, events, donation causes, services, and contacts.

<details>
<summary><b>Add a one-time event</b></summary>

```js
{ id: "bake-sale", title: "Youth Bake Sale", date: "2026-11-21", start: "12:00", end: "15:00",
  ages: [0, 120], audience: "all", interests: ["youth", "service"],
  cost: "Free entry", place: "MCGP lobby", desc: "Support the youth trip!" }
```
</details>

<details>
<summary><b>Add a weekly event</b></summary>

```js
recur: { days: [6], from: "2026-11-01", to: "2027-01-31" }   // days: 0=Sun … 6=Sat; add every: 2 for every other week
```
</details>

<details>
<summary><b>Tie an event to a prayer</b> (it moves with the prayer time)</summary>

```js
after: "isha", mins: 60          // starts ~20 min after Isha, lasts 60 min; add offset: 15 to change the gap
```
</details>

<details>
<summary><b>Field reference</b></summary>

| Field | Meaning |
|---|---|
| `ages: [min, max]` | Ages the event is for. `[0, 120]` means all ages. |
| `audience` | `all`, `sisters`, `brothers`, or `girls` |
| `interests` | Any of `faith`, `learning`, `youth`, `sports`, `family`, `sisters`, `service`, `social`, `business` |
| `end` | Leave it out if the mosque only gave a start time; the page then shows just the start |
| `routine: true` | Daily or weekly things that would crowd the calendar and the mosque page |
| `sample: true` | Shows the "Confirm with the mosque" note |
</details>

## Project structure

```
.
├── index.html            Home
├── prayer.html           Prayer times
├── qibla.html            Qibla compass
├── calendar.html         Islamic calendar
├── events.html           Events by age and interest   (?age=kids, ?interest=sports)
├── planner.html          AI Planner                      (?add=<eventKey>&date=YYYY-MM-DD)
├── community.html        Chat
├── map.html              Mosques near you (Leaflet)
├── join.html             Add your mosque (sends applications to Firestore)
├── donate.html           Donations and zakat calculator
├── support.html          Tips for the Worshiply team (the tip link is in data.js)
├── mosque.html           Mosque profile page (iqamah, announcements, events)
├── account.html          Sign in, synced settings, notifications, your sign-ups
├── admin.html            Team and mosque dashboards (role-based)
├── firestore.rules       Database security rules: who can read and write what
├── ios/                  The iPhone app (Swift), see ios/README.md
├── manifest.webmanifest  App name, icons and shortcuts for installing
├── sw.js                 Service worker: saves the site's files so pages open offline
├── assets/
│   ├── css/site.css      All styles (design tokens at the top)
│   ├── js/boot.js        Applies saved theme and text size before the page paints
│   ├── js/core.js        Shared engine: settings, prayer math, Hijri, Qibla, icons, nav, setup
│   ├── js/data.js        Mosques, events, interests, age groups   ← edit content here
│   ├── js/planner.js     Day planner engine (schedule parser and prayer placement)
│   ├── js/moderation.js  Chat safety checks
│   ├── js/content.js     Live mosque content from the database, cached for offline
│   ├── js/db.js          Accounts and database (loads Firebase only when needed)
│   └── img/              Logo (icon.svg) and app icons (PNG)
└── docs/readme/          Images used in this README
```

Every page is plain HTML that loads `data.js` and `core.js`, then runs its own small script. The only external library is [Leaflet](https://leafletjs.com) 1.9.4 on the map page, with Esri's Light and Dark Gray Canvas tiles (no key needed), which swap with the theme.

## Design

- **Colors:** the masjid's green and gold. Tokens live at the top of `site.css`: `--green #0f5132`, `--green-deep #0a3622`, `--gold #c8a24a`.
- **Type:** [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) for everything, with [Amiri](https://fonts.google.com/specimen/Amiri) for Arabic text and ﷺ.
- **Layout:** a thin top bar with six grouped sections (Prayer holds Times, Qibla, and Calendar; Mosques holds the Map and Add yours), large headline tiles, and an "eyebrow, headline, subhead, then two actions" pattern.
- **Icons:** one consistent set of simple line icons, and no emoji, so the site looks the same on every device.
- **Light and dark:** every color is a token, redefined for dark mode. `boot.js` applies a forced theme before the page draws, so there is no flash.

## Accessibility

- Larger text in one tap on every page, remembered for next time
- Step-by-step setup with one question per screen and big Back and Next buttons
- A "What would you like to do?" row of six large buttons on the home page
- Automatic dark mode, easier on the eyes at Fajr and Isha
- Touch targets of 44px or more and plain-language labels
- Visible keyboard focus, `aria-pressed` toggles, `aria-live` countdowns, and labelled form fields
- Honors reduced-motion settings
- Works at phone width (tested at 390px) with no sideways scrolling
- Printable monthly timetable

## Privacy

The visitor-facing version is [privacy.html](privacy.html); keep the two in step. No analytics, ads, or tracking, and an account is optional. Without one, settings, planner drafts, and chat messages are stored only in your browser's `localStorage`. If you create an account, your name, email, synced settings, and event sign-ups are stored in Worshiply's database (Google Firebase); only you can read your profile, and only the mosque's team sees who signed up for its events. You can delete your account and this data from the Account page. Network requests go only to map services (Esri tiles, OpenStreetMap Overpass and Nominatim) and, when you type to the AI Planner, to our server and Anthropic, and only when you use those features. The one exception is **Add your mosque**: submitting it sends the application, including your name and email, to the Worshiply team's database (Google Firebase). Nobody can read applications from the site; only the team sees them, to verify the mosque. To work offline, the app saves the site's own files (pages, styles, scripts, fonts) on your device; it never saves your location searches or map tiles.

## Roadmap

1. **Real AI planner.** Done: Claude reads typed requests through a small server that holds the API key, with the built-in engine as the offline fallback. Next: higher limits as more people use it.
2. **Mosque dashboard.** Done: iqamah and Jumu'ah times, events, announcements, sign-ups, and team roles. Next: emailed invites, and push notifications that arrive with the app closed.
3. **Real chat.** A moderated backend with sign-in, reporting, and imam-verified answers.
4. **Real payments.** Connect each mosque's own provider (Stripe, PayPal, LaunchGood).
5. **Installable app.** Done: installable, with offline prayer times. The iPhone app with closed-app adhan reminders is built ([`ios/`](ios/README.md)). Next: TestFlight, then the App Store and an Android version.

## Team

Worshiply was designed and built by:

- **Faaris Ahmed**, repository owner
- **Marium Anwar**
- **Zoya Anwar**
- **Mariam Padela**
- **Tarik Tasgetiren**
- **Nasir Munir**

## Credits

- Built for and around the **Muslim Center of Greater Princeton**, 2030 Old Trenton Rd, West Windsor Township, NJ 08550 · [themuslimcenter.org](https://themuslimcenter.org) · (609) 336-7602
- Mosque data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors · Map tiles © Esri · Map library [Leaflet](https://leafletjs.com)
- Verification data from the [Aladhan API](https://aladhan.com)
- Fonts: Plus Jakarta Sans and Amiri (Google Fonts)

<br>

<p align="center"><sub>Worshiply is a student and community project, not an official MCGP product. Always confirm prayer and event times with your mosque.</sub></p>

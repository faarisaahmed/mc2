# Worshiply server code (Cloud Functions)

**Live** on the Firebase project, which is on the Blaze (pay-as-you-go) plan. A change here does nothing until the owner
runs `firebase deploy --only functions`; pushing to `main` only updates the website.

## What it does

| Function | When it runs | What it does |
|---|---|---|
| `chat` | Someone sends, deletes or reports a chat message, or the team moderates (callable function) | The only way anything in the chat changes. Checks sign-in, verified email, blocks, daily limits and the wording (`assets/js/moderation.js`, copied in on deploy), then saves. Emails the team's inbox about each newly reported message, up to 20 a day. Limits are at the top of `chat.js` |
| `eraseChat` | Someone deletes their account (`users/{uid}` is deleted) | Deletes all their chat messages |
| `purgeChat` | Every day at 3:30 AM New York time | Deletes messages and reports older than 90 days, and old counters |
| `emailAdminInvite` | The top admin invites a site admin (`adminInvites/{email}`) | Emails a Worshiply-branded invite with a one-tap "Accept the invite" button |
| `emailApplicationUpdate` | A reviewer asks an "Add your mosque" applicant for more info, or declines | Emails the applicant the reviewer's note; replies go to the sending inbox |
| `emailEventReminders` | Every day at 6 PM New York time (Cloud Scheduler) | Emails each person the events they signed up for or volunteer at tomorrow, one email each. Skipped for people who turned off "Event reminders by email" on the Account page. Needs the `rsvps.date` index in `firestore.indexes.json` |
| `moveSignups` | An event is changed or deleted | Keeps sign-ups with their event: moving a one-off event moves its upcoming sign-ups to the new date; deleting an event, or dropping a date from a repeating one, removes those sign-ups. Each person gets one email saying what changed (same email setting as reminders) |
| `emailBookingUpdate` | A mosque approves, declines or cancels a request to book its hall or a room (`mosques/{m}/bookings/{id}`) | Emails the person who asked, with the mosque's reply. Replies go to the mosque's public email if it has one |
| `assistant` | A mosque team member sends a message in the dashboard's Assistant tab (callable function) | Answers questions about that mosque's events with Claude (`claude-haiku-5-5`) and proposes changes. It can't save anything: the person confirms each change in the browser. See "Calendar assistant" below |
| `planner` | Someone uses smart mode on the AI Day Planner (callable function) | Claude reads what they wrote about their day and returns their activities as structured data. Prayer times and events are still placed by `assets/js/planner.js` in the browser |
| `emailMosqueInvite` | Someone is invited to a mosque team (`mosques/{m}/invites/{email}`), including the owner invite when an application is approved | Same, naming the mosque and the role |

The button is a Firebase email sign-in link: it signs the person in (creating their account if needed, with the email
already verified) and lands on `account.html`, where they accept or decline. Emails go out through a Gmail account
using an app password; the address and password are stored as Firebase secrets, never in this repo.

`email.js` builds the emails. To look at them: `node preview.js`, then open the `preview-*.html` files.

## Turning it on

1. **Blaze plan:** Firebase console, Settings, Usage and billing, Modify plan, Blaze. Add a budget alert (for example $1).
   At Worshiply's size this should stay inside the free allowance.
2. **Sending account:** use a Gmail account for Worshiply with 2-Step Verification on. Create an app password at
   https://myaccount.google.com/apppasswords (name it "Worshiply").
3. **Secrets** (from the repo root, logged in to the Firebase CLI as the project owner):
   ```bash
   firebase functions:secrets:set SMTP_USER   # the Gmail address
   firebase functions:secrets:set SMTP_PASS   # the 16-letter app password
   ```
4. **Deploy:**
   ```bash
   cd server && npm install && cd ..
   firebase deploy --only functions
   ```
5. **Switch the site over:** set `SERVER_EMAILS = true` in `assets/js/db.js`, bump `VERSION` in `sw.js`, commit and push.
6. **Check:** invite another email you own from the dashboard and confirm the branded email arrives.

Gmail allows about 500 emails a day, far more than invites need. To send from a custom domain later, swap the
transport in `index.js` for a service like Resend.

## Notes

- `firebase deploy` with no `--only` deploys the database rules and the functions together. Use `--only firestore` or
  `--only functions` so only what you meant to change goes live.
- Functions run with full database access (they skip `firestore.rules`), so keep them small and review changes carefully.

## Calendar assistant (test)

`assistant.js`. The Anthropic API key is a Firebase secret, so it never reaches the browser or this repo.

Who can use it: signed-in people on that mosque's team (or site admins), who also enter the test code. Five wrong codes
lock that person out for the day, even if they then enter the right one. Each person gets 40 messages a day and the
assistant 400 site-wide, counted apart from the planner's 400 (`LIMITS` in
`assistant.js`); counters live in `assistantUsage/`, which only the server can read or write.

What it can do: read the mosque's events (`list_events`) and propose adds, changes and removals (`propose_changes`).
Proposals are checked here (real dates, end after start, a known event id) and shown as cards; the person saves each
one from their own account, so `firestore.rules` still apply. Replies have emoji stripped as a last guard.

Turning it on:
```bash
firebase functions:secrets:set ANTHROPIC_API_KEY    # from console.anthropic.com, ideally a key made just for this
firebase functions:secrets:set ASSISTANT_PASSCODE   # a long random code to share with testers, e.g. 4 random words
cd server && npm install && cd ..
firebase deploy --only functions:assistant,functions:planner
```
Set a monthly spend limit for that key in the Anthropic Console as well. To change the code, set the secret again
and redeploy; everyone has to enter the new one. To turn the assistant off, `firebase functions:delete assistant`.

### AI Planner (`planner`)

Open to everyone: no account and no code. The limits are what cap the cost: 40 requests a day per network and 400 for the
whole site (`LIMITS`). A network is the visitor's own address, from `X-Forwarded-For` (for IPv6, its first half), stored
only as a hash. The page can call it from the addresses in `cors`, but that only stops other websites, not scripts.

Claude's job is narrow on purpose: turn free text into a list of the person's activities, or suggest small changes to a day
that isn't working, using structured outputs so the reply always fits the schema. It never states prayer times or events; the
browser's planner engine adds those, so they're always right. If the AI fails, is over its limit or is turned off by the
visitor, the page falls back to the built-in planner. To stop it, `firebase functions:delete planner`.

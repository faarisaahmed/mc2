/* Worshiply Cloud Functions. Needs the Blaze (pay-as-you-go) plan; see README.md for turning it on.

   Invite emails: when an admin creates an invite in the dashboard (admin.html), this sends the invitee a
   Worshiply-branded email with a one-tap sign-in link. Covers site-admin invites (adminInvites/{email}) and
   mosque team invites (mosques/{m}/invites/{email}), including the owner invite made when an application is approved.
   The site stops sending Firebase's plain "Sign in to Worshiply" email once SERVER_EMAILS is true in assets/js/db.js. */
const { onDocumentWritten, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const { logger } = require("firebase-functions");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const nodemailer = require("nodemailer");
const { inviteEmail, applicationEmail, reminderEmail, changeEmail, bookingEmail } = require("./email");

initializeApp();
const SITE = "https://faarisaahmed.github.io/mc2/";
// Sending account (a Gmail address and its app password). Kept as secrets so they aren't in this public repo.
const SMTP_USER = defineSecret("SMTP_USER");
const SMTP_PASS = defineSecret("SMTP_PASS");

// Send on a new invite, or when an admin re-sends one (the dashboard writes a new "created" time).
function isNewInvite(event) {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return null;
  if (before && before.created && after.created && before.created.isEqual(after.created)) return null;
  return after;
}

async function inviterName(uid) {
  if (!uid) return "";
  try {
    const u = await getAuth().getUser(uid);
    return u.displayName || "";
  } catch (e) { return ""; }
}

async function send(to, mail, replyTo) {
  const t = nodemailer.createTransport({ service: "gmail", auth: { user: SMTP_USER.value(), pass: SMTP_PASS.value() } });
  await t.sendMail({ from: { name: "Worshiply", address: SMTP_USER.value() }, to, subject: mail.subject, html: mail.html, text: mail.text, replyTo: replyTo || SMTP_USER.value() });
}

async function signInLink(email) {
  return getAuth().generateSignInWithEmailLink(email, {
    url: SITE + "account.html?invited=" + encodeURIComponent(email),
    handleCodeInApp: true
  });
}

const opts = { secrets: [SMTP_USER, SMTP_PASS], region: "us-central1", maxInstances: 2 };

exports.emailAdminInvite = onDocumentWritten({ document: "adminInvites/{email}", ...opts }, async event => {
  const inv = isNewInvite(event);
  if (!inv) return;
  const email = event.params.email;
  const mail = inviteEmail({ kind: "admin", inviter: await inviterName(inv.invitedBy), perms: inv.perms, link: await signInLink(email), email });
  await send(email, mail);
  logger.info("Sent site admin invite");
});

exports.emailMosqueInvite = onDocumentWritten({ document: "mosques/{mosque}/invites/{email}", ...opts }, async event => {
  const inv = isNewInvite(event);
  if (!inv) return;
  const email = event.params.email;
  let mosqueName = inv.mosqueName;
  if (!mosqueName) {
    const m = await getFirestore().doc("mosques/" + event.params.mosque).get();
    mosqueName = (m.exists && m.data().name) || "your mosque";
  }
  const mail = inviteEmail({ kind: "mosque", inviter: await inviterName(inv.invitedBy), mosqueName, role: inv.role, link: await signInLink(email), email });
  await send(email, mail);
  logger.info("Sent mosque invite", { mosque: event.params.mosque });
});

// "Add your mosque": tell the applicant when a reviewer asks for more info or declines, with the reviewer's note.
// (Approval needs no email here: approving creates an owner invite, and emailMosqueInvite sends that.)
exports.emailApplicationUpdate = onDocumentUpdated({ document: "applications/{id}", ...opts }, async event => {
  const before = event.data.before.data(), after = event.data.after.data();
  if (!after || !after.email || !["info", "rejected"].includes(after.status)) return;
  if (before.status === after.status && before.note === after.note) return;
  await send(after.email, applicationEmail({ status: after.status, mosqueName: after.name, contact: after.contact, note: after.note }));
  logger.info("Sent application update", { status: after.status });
});

/* Event reminders: every evening at 6 PM (New York time, where every mosque is today), email each person
   the events they signed up for or volunteer at tomorrow. One email per person, however many events.
   People turn this off on their Account page (users/{uid}.notify.emailEvents == false). */
const PRAYER_NAMES = { fajr: "Fajr", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
function twelveHour(hm) {
  const [h, m] = hm.split(":").map(Number);
  return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function whenText(ev) {
  if (ev.start) return "Tomorrow, " + twelveHour(ev.start) + (ev.end ? " to " + twelveHour(ev.end) : "");
  if (ev.after) return `Tomorrow, after ${PRAYER_NAMES[ev.after] || ev.after}`;
  return "Tomorrow";
}
function tomorrowIn(timeZone) {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

exports.emailEventReminders = onSchedule({ schedule: "0 18 * * *", timeZone: "America/New_York", ...opts }, async () => {
  const fs = getFirestore(), date = tomorrowIn("America/New_York");
  const snap = await fs.collectionGroup("rsvps").where("date", "==", date).get();
  if (snap.empty) return logger.info("No event reminders to send", { date });
  const byUser = new Map(), events = new Map(), mosques = new Map();
  const cached = (map, path) => { if (!map.has(path)) map.set(path, fs.doc(path).get()); return map.get(path); };
  for (const r of snap.docs) {
    const d = r.data();
    const ev = await cached(events, `mosques/${d.mosque}/events/${d.event}`);
    if (!ev.exists) continue;   // the event was deleted
    if (!dates.datesOf(ev.data(), date, date).length) continue;   // no longer on that date (moveSignups handles these)
    const m = await cached(mosques, `mosques/${d.mosque}`);
    const e = ev.data();
    if (!byUser.has(d.uid)) byUser.set(d.uid, []);
    byUser.get(d.uid).push({ title: e.title || d.title || "Event", when: whenText(e), place: e.place || "", mosqueName: (m.exists && m.data().name) || "", kind: d.kind, sort: e.start || "99" });
  }
  let sent = 0;
  for (const [uid, items] of byUser) {
    try {
      const prefs = await fs.doc("users/" + uid).get();
      if (prefs.exists && prefs.get("notify.emailEvents") === false) continue;
      const u = await getAuth().getUser(uid);
      if (!u.email) continue;
      items.sort((a, b) => a.sort.localeCompare(b.sort));
      await send(u.email, reminderEmail({ name: u.displayName || "", items, accountUrl: SITE + "account.html" }));
      sent++;
    } catch (e) { logger.warn("Reminder not sent", { error: e.message }); }
  }
  logger.info("Sent event reminders", { date, sent });
});

/* Sign-ups follow their event. Sign-up ids hold the date (<event>_<date>_<uid>), so when a mosque moves a one-off
   event (by hand or with the calendar assistant) its upcoming sign-ups move to the new date, and when an event is
   deleted or no longer happens on a date, those sign-ups are removed. Either way the people get one email.
   Only dates the event really had before and doesn't have now are touched. */
const dates = require("./assistant").dates;
exports.moveSignups = onDocumentWritten({ document: "mosques/{mosque}/events/{event}", ...opts }, async event => {
  const before = event.data.before.exists ? event.data.before.data() : null;
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!before) return;   // a new event has no sign-ups yet
  const fs = getFirestore(), { mosque, event: id } = event.params, today = dates.todayIn("America/New_York");
  const on = (ev, d) => !!ev && dates.datesOf(ev, d, d).length > 0;
  const snap = await fs.collection(`mosques/${mosque}/rsvps`).where("event", "==", id).get();
  const hit = snap.docs.filter(r => { const d = r.get("date"); return d >= today && on(before, d) && !on(after, d); });
  if (!hit.length) return;
  const moveTo = after && after.date && before.date && after.date !== before.date && after.date >= today ? after.date : null;
  const batch = fs.batch(), byUser = new Map(), title = (after || before).title || "Event";
  const m = await fs.doc(`mosques/${mosque}`).get(), mosqueName = (m.exists && m.get("name")) || "";
  for (const r of hit) {
    const d = r.data(), to = moveTo && d.date === before.date ? moveTo : null;
    if (to) {
      const dest = fs.doc(`mosques/${mosque}/rsvps/${id}_${to}_${d.uid}`);
      if (!(await dest.get()).exists) batch.set(dest, Object.assign({}, d, { date: to, title }));
    }
    batch.delete(r.ref);
    if (!byUser.has(d.uid)) byUser.set(d.uid, []);
    byUser.get(d.uid).push({ title, from: d.date, to, kind: d.kind, mosqueName });
  }
  await batch.commit();
  let sent = 0;
  for (const [uid, items] of byUser) {
    try {
      const prefs = await fs.doc("users/" + uid).get();
      if (prefs.exists && prefs.get("notify.emailEvents") === false) continue;
      const u = await getAuth().getUser(uid);
      if (!u.email) continue;
      await send(u.email, changeEmail({ name: u.displayName || "", items, accountUrl: SITE + "account.html" }));
      sent++;
    } catch (e) { logger.warn("Change email not sent", { error: e.message }); }
  }
  logger.info("Moved or removed sign-ups", { mosque, event: id, moved: moveTo ? hit.length : 0, total: hit.length, sent });
});

// Calendar assistant for mosque teams (a test feature): see assistant.js.
// Booking requests (book.html): when the mosque approves, declines or cancels one, email the person who asked.
// Replies go to the mosque's public email when it has one.
exports.emailBookingUpdate = onDocumentUpdated({ document: "mosques/{mosque}/bookings/{id}", ...opts }, async event => {
  const before = event.data.before.data(), after = event.data.after.data();
  if (!after || !after.email || before.status === after.status || !["approved", "declined"].includes(after.status)) return;
  const m = await getFirestore().doc("mosques/" + event.params.mosque).get();
  const md = m.exists ? m.data() : {};
  const replyTo = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(md.email || "") ? md.email : undefined;
  await send(after.email, bookingEmail({
    status: after.status, wasApproved: before.status === "approved", name: after.name, mosqueName: md.name || "The mosque",
    spaceName: after.spaceName || "Your space", date: after.date, start: after.start, end: after.end, purpose: after.purpose,
    reply: after.reply || "", bookUrl: SITE + "book.html?id=" + encodeURIComponent(event.params.mosque), repliesToMosque: !!replyTo
  }), replyTo);
  logger.info("Sent booking update", { mosque: event.params.mosque, status: after.status });
});

/* A space's public `busy` list is the times of its approved bookings from today on. The person who booked can't write to
   it (firestore.rules), so when a booking is approved, cancelled or deleted, by either side or with the person's whole
   account, work the list out again from the bookings. In a transaction, so two changes at once can't undo each other. */
exports.updateBusyTimes = onDocumentWritten({ document: "mosques/{mosque}/bookings/{id}", region: "us-central1", maxInstances: 2 }, async event => {
  const approved = s => s.exists && s.get("status") === "approved" ? s.get("space") : null;
  const was = approved(event.data.before), is = approved(event.data.after);
  if (was === is) return;   // no time was taken or freed
  const db = getFirestore(), at = "mosques/" + event.params.mosque, today = dates.todayIn("America/New_York");
  for (const id of [was, is].filter(Boolean)) {
    await db.runTransaction(async t => {
      const space = await t.get(db.doc(`${at}/spaces/${id}`));
      if (!space.exists) return;
      const booked = await t.get(db.collection(at + "/bookings").where("space", "==", id).where("status", "==", "approved"));
      const busy = [...new Set(booked.docs.map(d => d.data()).filter(b => b.date >= today).map(b => `${b.date} ${b.start}-${b.end}`))].sort().slice(0, 300);
      if (busy.join() !== (space.get("busy") || []).join()) t.update(space.ref, { busy, updated: FieldValue.serverTimestamp() });
    });
  }
});

exports.assistant = require("./assistant").assistant;
exports.planner = require("./assistant").planner;

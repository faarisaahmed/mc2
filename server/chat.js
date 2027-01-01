/* Community chat (community.html). Browsers can read messages but never write one: everything that changes the chat
   goes through this server, so nobody can skip the checks by editing the page.

   Who can do what
   - Read: signed in with a verified email, while the chat is open (firestore.rules). The team can read while it's closed.
   - Write, report, delete your own: the same people, through the `chat` function below, unless the team blocked them.
   - Moderate: the top admin and site admins who manage mosques. A moderator's own report hides a message at once.

   Where it's kept (all written only here)
   - chatRooms/{room}/messages/{id}  uid, name, text, at, and team: true for the Worshiply team
   - chatConfig/main                 open: true or false. Missing means closed.
   - chatReports/{room}_{id}         a copy of a reported message for the team: how many people, hidden or not, status
   - chatReporters/{room}_{id}       who reported it. Not even moderators can read this.
   - chatBlocked/{uid}               people who can't post
   - chatUsage/{uid}, chatUsage/site_{day}   daily counters, and the person's last few messages (to spot repeats)
   Messages, reports and copies are deleted after 90 days; deleting an account deletes its messages straight away. */
const crypto = require("crypto"), fs = require("fs"), path = require("path");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentDeleted } = require("firebase-functions/v2/firestore");
const { logger } = require("firebase-functions");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { getAuth } = require("firebase-admin/auth");
const { chatReportEmail } = require("./email");

// The same checks the page runs. firebase.json copies the site's file next to this one on every deploy; the site's own
// copy comes first, so a leftover copy on a computer is never used by mistake.
const checks = [path.join(__dirname, "../assets/js/moderation.js"), path.join(__dirname, "moderation.js")].find(f => fs.existsSync(f));
const { check, checkName, LIMITS: PACE } = require(checks);

const ROOMS = { general: "Everyone", events: "Events and plans", volunteer: "Volunteers" };
const LIMITS = { day: 60, newDay: 10, site: 3000, reports: 20, emails: 20, hideAt: 2, keepDays: 90 };
const TOP_HASH = "6999570343bf5ae6c1bd50b98aa56ab6ad563b513d3a13ebd88e8849fcaea5fc";   // same as firestore.rules
const DAY = 86400000;
const today = () => new Date().toISOString().slice(0, 10);
const no = (code, reason) => ({ ok: false, code, reason });
const message = (db, room, id) => db.doc(`chatRooms/${room}/messages/${id}`);

async function isModerator(db, uid, token) {
  const email = String(token.email || "").toLowerCase();
  if (token.email_verified === true && crypto.createHash("sha256").update(email).digest("hex") === TOP_HASH) return true;
  const a = await db.doc(`admins/${uid}`).get();
  return a.exists && a.get("perms.mosques") === true;
}

async function send({ db, uid, mod, data, isNew }) {
  const { room } = data, text = String(data.text || "").slice(0, 2000).replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const name = String(data.name || "").trim().replace(/\s+/g, " ").slice(0, 40), badName = checkName(name);
  if (badName) return no("name", badName);
  const fresh = await isNew(), d = today();
  return db.runTransaction(async t => {
    const mine = db.doc(`chatUsage/${uid}`), site = db.doc(`chatUsage/site_${d}`), profile = db.doc(`users/${uid}`);
    const [conf, blocked, u, s, p] = await t.getAll(db.doc("chatConfig/main"), db.doc(`chatBlocked/${uid}`), mine, site, profile);
    if (!(conf.exists && conf.get("open") === true) && !mod) return no("closed", "The chat is closed right now.");
    if (blocked.exists) return no("blocked", "You can't post in the chat. If you think that's a mistake, email worshiplygroup@gmail.com.");
    const now = Date.now(), recent = ((u.exists && u.get("recent")) || []).filter(m => now - m.at < PACE.window);
    const r = check(text, { mine: recent, trap: data.website });
    if (!r.ok) return r;
    const sent = u.exists && u.get("day") === d ? u.get("sent") || 0 : 0;
    if (sent >= (fresh ? LIMITS.newDay : LIMITS.day)) return no("slow", fresh ? "New accounts can send a few messages on their first day. Please come back tomorrow." : "You've reached today's limit. Please come back tomorrow.");
    if (((s.exists && s.get("sent")) || 0) >= LIMITS.site) return no("slow", "The chat is very busy today. Please come back tomorrow.");
    const ref = db.collection(`chatRooms/${room}/messages`).doc();
    t.set(ref, Object.assign({ uid, name, text, at: FieldValue.serverTimestamp() }, mod ? { team: true } : {}));
    t.set(mine, { day: d, sent: sent + 1, recent: recent.concat({ text, at: now }).slice(-PACE.max) }, { merge: true });
    t.set(site, { day: d, sent: FieldValue.increment(1) }, { merge: true });
    // Deleting an account deletes this profile, which is what tells eraseChat to clear the person's messages.
    if (!p.exists) t.set(profile, { updated: FieldValue.serverTimestamp() });
    return { ok: true, id: ref.id };
  });
}

async function removeOwn({ db, uid, data }) {
  const ref = message(db, data.room, data.id), m = await ref.get();
  if (m.exists && m.get("uid") !== uid) throw new HttpsError("permission-denied", "You can only delete your own messages.");
  if (m.exists) await ref.delete();
  return { ok: true };
}

async function report({ db, uid, mod, data, notify }) {
  const key = `${data.room}_${data.id}`, d = today();
  const out = await db.runTransaction(async t => {
    const ref = message(db, data.room, data.id), rep = db.doc(`chatReports/${key}`), who = db.doc(`chatReporters/${key}`);
    const mine = db.doc(`chatUsage/${uid}`), site = db.doc(`chatUsage/site_${d}`);
    const [m, r, w, u, s] = await t.getAll(ref, rep, who, mine, site);
    if (!m.exists) return { ok: true };   // already gone
    if (m.get("uid") === uid) return no("own", "This is your own message. You can delete it instead.");
    const by = (w.exists && w.get("by")) || [];
    const used = u.exists && u.get("reportDay") === d ? u.get("reports") || 0 : 0;
    if (!by.includes(uid)) {
      if (used >= LIMITS.reports && !mod) return no("slow", "You've reported a lot today. Please email worshiplygroup@gmail.com so we can look into it.");
      by.push(uid);
      t.set(mine, { reportDay: d, reports: used + 1 }, { merge: true });
    }
    // Two people are enough to hide a message until the team looks, except one the team already checked or wrote.
    const checked = r.exists && r.get("status") === "kept";
    const hide = mod || (by.length >= LIMITS.hideAt && !checked && !m.get("team"));
    t.set(who, { by, at: FieldValue.serverTimestamp() });
    t.set(rep, { room: data.room, id: data.id, uid: m.get("uid"), name: m.get("name"), text: m.get("text"), team: !!m.get("team"), sent: m.get("at"),
      count: by.length, hidden: hide, status: checked && !hide ? "kept" : "open", at: r.exists ? r.get("at") : FieldValue.serverTimestamp() });
    if (hide) t.delete(ref);
    const tell = !r.exists && ((s.exists && s.get("emails")) || 0) < LIMITS.emails;
    if (tell) t.set(site, { day: d, emails: FieldValue.increment(1) }, { merge: true });
    return { ok: true, tell, mail: { room: ROOMS[data.room], name: m.get("name"), text: m.get("text"), hidden: hide } };
  });
  if (out.tell) await notify(chatReportEmail(out.mail)).catch(e => logger.warn("Report email not sent", { error: e.message }));
  return out.ok ? { ok: true } : out;
}

async function deleteAll(db, query) {
  for (let n = 0; n < 200; n++) {
    const snap = await query.limit(300).get();
    if (snap.empty) return;
    const b = db.batch(); snap.docs.forEach(d => b.delete(d.ref)); await b.commit();
  }
}
const wipe = (db, uid) => Promise.all(Object.keys(ROOMS).map(r => deleteAll(db, db.collection(`chatRooms/${r}/messages`).where("uid", "==", uid))));
async function erase(db, uid) { await Promise.all([wipe(db, uid), db.doc(`chatUsage/${uid}`).delete()]); }

// The dashboard's Chat tab.
const MODERATE = {
  async open({ db, data }) { await db.doc("chatConfig/main").set({ open: data.open === true, updated: FieldValue.serverTimestamp() }); },
  async keep({ db, data }) {
    await db.runTransaction(async t => {
      const rep = db.doc(`chatReports/${data.room}_${data.id}`), r = await t.get(rep);
      if (!r.exists || r.get("status") !== "open") return;
      const author = await t.get(db.doc(`users/${r.get("uid")}`));   // gone if they deleted their account: don't bring it back
      if (r.get("hidden") && author.exists) t.set(message(db, data.room, data.id), Object.assign({ uid: r.get("uid"), name: r.get("name"), text: r.get("text"), at: r.get("sent") }, r.get("team") ? { team: true } : {}));
      t.update(rep, { status: "kept", hidden: false });
    });
  },
  async remove({ db, data }) {
    const b = db.batch();
    b.delete(message(db, data.room, data.id));
    b.set(db.doc(`chatReports/${data.room}_${data.id}`), { status: "removed", hidden: true }, { merge: true });
    await b.commit();
  },
  async block({ db, uid, data }) {
    if (data.uid === uid) throw new HttpsError("invalid-argument", "You can't block yourself.");
    await db.doc(`chatBlocked/${data.uid}`).set({ uid: data.uid, name: String(data.name || "").slice(0, 40), at: FieldValue.serverTimestamp() });
    await wipe(db, data.uid);
    const open = await db.collection("chatReports").where("uid", "==", data.uid).get();
    await Promise.all(open.docs.filter(r => r.get("status") === "open").map(r => r.ref.update({ status: "removed", hidden: true })));
  },
  async unblock({ db, data }) { await db.doc(`chatBlocked/${data.uid}`).delete(); }
};

const isId = s => typeof s === "string" && /^[A-Za-z0-9]{1,128}$/.test(s);
// One request. `ctx` carries everything from outside, so the tests can run this against a local database.
async function handle({ db, uid, token, data, isNew, notify }) {
  if (!uid) throw new HttpsError("unauthenticated", "Please sign in first.");
  if (!token || token.email_verified !== true) throw new HttpsError("permission-denied", "Please verify your email first.");
  data = data || {};
  const act = data.action, needsRoom = !["open", "block", "unblock"].includes(act);
  if (needsRoom && !Object.hasOwn(ROOMS, data.room)) throw new HttpsError("invalid-argument", "That room doesn't exist.");
  if (needsRoom && act !== "send" && !isId(data.id)) throw new HttpsError("invalid-argument", "That message doesn't exist.");
  if (["block", "unblock"].includes(act) && !isId(data.uid)) throw new HttpsError("invalid-argument", "That person doesn't exist.");
  const mod = await isModerator(db, uid, token), ctx = { db, uid, mod, data, isNew, notify };
  if (act === "send") return send(ctx);
  if (act === "delete") return removeOwn(ctx);
  if (act === "report") return report(ctx);
  if (!Object.hasOwn(MODERATE, act)) throw new HttpsError("invalid-argument", "Unknown action.");
  if (!mod) throw new HttpsError("permission-denied", "Only the Worshiply team can do that.");
  await MODERATE[act](ctx);
  return { ok: true };
}

async function purge(db) {
  const old = Timestamp.fromMillis(Date.now() - LIMITS.keepDays * DAY), yesterday = new Date(Date.now() - DAY).toISOString().slice(0, 10);
  await Promise.all([...Object.keys(ROOMS).map(r => `chatRooms/${r}/messages`), "chatReports", "chatReporters"].map(c => deleteAll(db, db.collection(c).where("at", "<", old))));
  await deleteAll(db, db.collection("chatUsage").where("day", "<", yesterday));
}

// index.js passes in how to email the team, so the sending account stays in one place.
function make({ secrets, notify }) {
  const region = "us-central1";
  return {
    chat: onCall({ region, secrets, maxInstances: 5, memory: "256MiB", timeoutSeconds: 30,
      cors: ["https://faarisaahmed.github.io", "https://worshiply.pages.dev", /^http:\/\/localhost(:\d+)?$/] }, req => handle({
      db: getFirestore(), uid: req.auth && req.auth.uid, token: req.auth && req.auth.token, data: req.data, notify,
      isNew: async () => Date.now() - Date.parse((await getAuth().getUser(req.auth.uid)).metadata.creationTime) < DAY
    })),
    eraseChat: onDocumentDeleted({ document: "users/{uid}", region, maxInstances: 2 }, e => erase(getFirestore(), e.params.uid)),
    purgeChat: onSchedule({ schedule: "30 3 * * *", timeZone: "America/New_York", region, maxInstances: 1 }, () => purge(getFirestore()))
  };
}
module.exports = { make, handle, erase, purge, ROOMS, LIMITS };

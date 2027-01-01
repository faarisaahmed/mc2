/* Invite emails: plain functions that build the subject, HTML and text. No dependencies, so they can be
   previewed locally with `node preview.js` without installing anything. */

const GREEN = "#0a3622", GOLD = "#c8a24a", INK = "#1f2a24", MUTED = "#5b6b62", BG = "#f6f3ea";

const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const PERMS = { mosques: "manage every mosque on Worshiply", applications: "review requests to add new mosques" };

// The shared frame: green header, white card, footer line.
function frame(eyebrow, bodyHtml, footer) {
  return `<!doctype html><html><body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:${GREEN};padding:22px 28px;color:#ffffff;font-size:20px;font-weight:700">Worshiply</td></tr>
  <tr><td style="padding:28px">
    <p style="margin:0 0 6px;color:${GOLD};font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">${eyebrow}</p>
    ${bodyHtml}
  </td></tr>
  <tr><td style="padding:18px 28px;border-top:1px solid #ece7da;font-size:12px;line-height:1.6;color:${MUTED}">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
const para = (html, muted) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6${muted ? `;color:${MUTED}` : ""}">${html}</p>`;
const quote = text => `<div style="margin:0 0 16px;padding:14px 16px;border-radius:12px;background:${BG};font-size:15px;line-height:1.6;white-space:pre-line">${esc(text)}</div>`;

// "Add your mosque" updates. status: "info" (we need something from them) or "rejected".
function applicationEmail({ status, mosqueName, contact, note }) {
  const hi = para(`Assalamu alaikum${contact ? " " + esc(contact.split(" ")[0]) : ""},`);
  let subject, body, text;
  if (status === "info") {
    subject = `A question about adding ${mosqueName} to Worshiply`;
    body = hi + para(`Thank you for applying to add <strong>${esc(mosqueName)}</strong> to Worshiply. Before we can approve it, we need a little more from you:`)
      + quote(note || "") + para("Just reply to this email with the details, and we'll take it from there.", true);
    text = `Assalamu alaikum,\n\nThank you for applying to add ${mosqueName} to Worshiply. Before we can approve it, we need a little more from you:\n\n${note || ""}\n\nJust reply to this email with the details.`;
  } else {
    subject = `About your application for ${mosqueName}`;
    body = hi + para(`Thank you for applying to add <strong>${esc(mosqueName)}</strong> to Worshiply. We aren't able to add it right now.`)
      + (note ? quote(note) : "") + para("If something has changed or you think we got it wrong, reply to this email. JazakAllahu khairan for your patience.", true);
    text = `Assalamu alaikum,\n\nThank you for applying to add ${mosqueName} to Worshiply. We aren't able to add it right now.\n\n${note ? note + "\n\n" : ""}If something has changed, reply to this email.`;
  }
  return { subject, html: frame("Your application", body, "You're getting this because someone applied to add this mosque to Worshiply with this email address."), text };
}

// kind: "admin" (site admin) or "mosque" (owner/editor of one mosque)
function inviteEmail({ kind, inviter, mosqueName, role, perms, link, email }) {
  const who = inviter ? esc(inviter) : "The Worshiply team";
  let subject, lead, what;
  if (kind === "admin") {
    const can = Object.keys(PERMS).filter(k => perms && perms[k]).map(k => PERMS[k]);
    subject = "You're invited to help run Worshiply";
    lead = `${who} invited you to be a <strong>site admin</strong> on Worshiply.`;
    what = can.length ? `You'll be able to ${can.join(" and ")}.` : "The top admin will choose what you can do.";
  } else {
    subject = `You're invited to help run ${mosqueName} on Worshiply`;
    lead = `${who} invited you to be ${role === "owner" ? "an <strong>owner</strong>" : "an <strong>editor</strong>"} of <strong>${esc(mosqueName)}</strong> on Worshiply.`;
    what = role === "owner"
      ? "You'll be able to update iqamah times, events and announcements, and manage the mosque's details and team."
      : "You'll be able to update iqamah times, events and announcements.";
  }
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BG};padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
  <tr><td style="background:${GREEN};padding:22px 28px;color:#ffffff;font-size:20px;font-weight:700">Worshiply</td></tr>
  <tr><td style="padding:28px">
    <p style="margin:0 0 6px;color:${GOLD};font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">Invitation</p>
    <p style="margin:0 0 14px;font-size:18px;line-height:1.5">Assalamu alaikum,</p>
    <p style="margin:0 0 12px;font-size:16px;line-height:1.6">${lead}</p>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:${MUTED}">${esc(what)}</p>
    <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:${GREEN}">
      <a href="${esc(link)}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">Accept the invite</a>
    </td></tr></table>
    <p style="margin:24px 0 0;font-size:14px;line-height:1.6;color:${MUTED}">The button signs you in to Worshiply as <strong>${esc(email)}</strong> and accepts the invite, with no password needed, even if you don't have an account yet. The link works once.</p>
  </td></tr>
  <tr><td style="padding:18px 28px;border-top:1px solid #ece7da;font-size:12px;line-height:1.6;color:${MUTED}">Not expecting this? You can ignore this email; nothing happens unless you accept.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Assalamu alaikum,\n\n${lead.replace(/<[^>]+>/g, "")}\n${what}\n\nAccept the invite: ${link}\n\nThe link signs you in as ${email} and accepts the invite (no password needed, even without an account). It works once.\n\nNot expecting this? Ignore this email.`;
  return { subject, html, text };
}

// The evening before: one email listing every event this person signed up for tomorrow.
// items: [{ title, when, place, mosqueName, kind: "going" | "volunteer" }]
function reminderEmail({ name, items, accountUrl }) {
  const first = name ? " " + esc(name.split(" ")[0]) : "";
  const subject = items.length === 1 ? `Tomorrow: ${items[0].title}` : `Tomorrow: ${items.length} events you signed up for`;
  const rows = items.map(i => `<div style="margin:0 0 12px;padding:14px 16px;border-radius:12px;background:${BG}">
    <div style="font-size:16px;font-weight:700;line-height:1.4">${esc(i.title)}</div>
    <div style="font-size:15px;line-height:1.6;color:${MUTED}">${esc(i.when)}${i.place ? " · " + esc(i.place) : ""}</div>
    <div style="font-size:15px;line-height:1.6;color:${MUTED}">${esc(i.mosqueName)}${i.kind === "volunteer" ? " · you're volunteering" : ""}</div></div>`).join("");
  const body = para(`Assalamu alaikum${first},`) + para(items.length === 1 ? "A reminder about tomorrow:" : "A reminder about tomorrow's events:") + rows
    + para("Plans changed? Cancel from the event's page so the mosque knows.", true);
  const footer = `You're getting this because you signed up on Worshiply. <a href="${esc(accountUrl)}" style="color:${MUTED}">Turn off event reminder emails</a> on your Account page.`;
  const text = `Assalamu alaikum${name ? " " + name.split(" ")[0] : ""},\n\nA reminder about tomorrow:\n\n` + items.map(i => `${i.title}\n${i.when}${i.place ? " · " + i.place : ""}\n${i.mosqueName}${i.kind === "volunteer" ? " (volunteering)" : ""}`).join("\n\n")
    + `\n\nPlans changed? Cancel from the event's page so the mosque knows.\nTurn off these emails: ${accountUrl}`;
  return { subject, html: frame("Event reminder", body, footer), text };
}

// When a mosque moves or cancels an event someone signed up for.
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function longDate(ymd) {
  const [y, m, d] = ymd.split("-").map(Number), dt = new Date(Date.UTC(y, m - 1, d));
  return `${DAY_NAMES[dt.getUTCDay()]}, ${MONTHS[m - 1]} ${d}`;
}
function changeEmail({ name, items, accountUrl }) {
  const first = name ? " " + esc(name.split(" ")[0]) : "";
  const line = i => i.to ? `Moved from ${longDate(i.from)} to ${longDate(i.to)}. Your sign-up moved with it.`
    : `${longDate(i.from)} is cancelled. We've removed your sign-up.`;
  const subject = items.length === 1 ? (items[0].to ? `Moved: ${items[0].title}` : `Cancelled: ${items[0].title}`) : `Changes to ${items.length} events you signed up for`;
  const rows = items.map(i => `<div style="margin:0 0 12px;padding:14px 16px;border-radius:12px;background:${BG}">
    <div style="font-size:16px;font-weight:700;line-height:1.4">${esc(i.title)}</div>
    <div style="font-size:15px;line-height:1.6;color:${MUTED}">${esc(line(i))}</div>
    <div style="font-size:15px;line-height:1.6;color:${MUTED}">${esc(i.mosqueName)}${i.kind === "volunteer" ? " · you're volunteering" : ""}</div></div>`).join("");
  const body = para(`Assalamu alaikum${first},`) + para(items.length === 1 ? "The mosque changed an event you signed up for:" : "The mosque changed events you signed up for:") + rows
    + para("Can't make the new date? Cancel from the event's page so the mosque knows.", true);
  const footer = `You're getting this because you signed up on Worshiply. <a href="${esc(accountUrl)}" style="color:${MUTED}">Turn off event emails</a> on your Account page.`;
  const text = `Assalamu alaikum${name ? " " + name.split(" ")[0] : ""},\n\nThe mosque changed an event you signed up for:\n\n`
    + items.map(i => `${i.title}\n${line(i)}\n${i.mosqueName}${i.kind === "volunteer" ? " (volunteering)" : ""}`).join("\n\n")
    + `\n\nCan't make the new date? Cancel from the event's page so the mosque knows.\nTurn off these emails: ${accountUrl}`;
  return { subject, html: frame("Event changed", body, footer), text };
}

// A mosque's answer to a request to book its hall or a room (book.html). status: "approved" or "declined";
// wasApproved: it had been approved, so declining now cancels it.
function twelveHour(hm) {
  const [h, m] = hm.split(":").map(Number);
  return `${(h % 12) || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function bookingEmail({ status, wasApproved, name, mosqueName, spaceName, date, start, end, purpose, reply, bookUrl, repliesToMosque }) {
  const first = name ? " " + esc(name.split(" ")[0]) : "";
  const when = `${longDate(date)}, ${twelveHour(start)} to ${twelveHour(end)}`;
  const what = `<div style="margin:0 0 16px;padding:14px 16px;border-radius:12px;background:${BG}">
    <div style="font-size:16px;font-weight:700;line-height:1.4">${esc(spaceName)} · ${esc(mosqueName)}</div>
    <div style="font-size:15px;line-height:1.6;color:${MUTED}">${esc(when)}${purpose ? " · " + esc(purpose) : ""}</div></div>`;
  let subject, lead, after, eyebrow;
  if (status === "approved") {
    eyebrow = "Booking approved";
    subject = `Approved: your booking at ${mosqueName}`;
    lead = `Good news: ${esc(mosqueName)} approved your request.`;
    after = "If your plans change, cancel from the booking page so the time is free for others.";
  } else if (wasApproved) {
    eyebrow = "Booking cancelled";
    subject = `Cancelled: your booking at ${mosqueName}`;
    lead = `${esc(mosqueName)} had to cancel your booking. We're sorry for the trouble.`;
    after = "You can ask for another date on the booking page.";
  } else {
    eyebrow = "Booking request";
    subject = `About your booking request at ${mosqueName}`;
    lead = `${esc(mosqueName)} isn't able to host this one.`;
    after = "You can ask for another date or space on the booking page.";
  }
  const body = para(`Assalamu alaikum${first},`) + para(lead) + what
    + (reply ? para(`A note from ${esc(mosqueName)}:`) + quote(reply) : "")
    + para(`${after} <a href="${esc(bookUrl)}" style="color:${GREEN};font-weight:700">Open the booking page</a>`, true)
    + (repliesToMosque ? para(`To reply to ${esc(mosqueName)}, just reply to this email.`, true) : "");
  const text = `Assalamu alaikum${name ? " " + name.split(" ")[0] : ""},\n\n${lead.replace(/<[^>]+>/g, "")}\n\n${spaceName} · ${mosqueName}\n${when}${purpose ? " · " + purpose : ""}\n\n`
    + (reply ? `A note from ${mosqueName}:\n${reply}\n\n` : "") + `${after}\n${bookUrl}` + (repliesToMosque ? `\n\nTo reply to ${mosqueName}, just reply to this email.` : "");
  return { subject, html: frame(eyebrow, body, "You're getting this because you asked to book a space through Worshiply."), text };
}

// To the team: someone reported a chat message (chat.js).
function chatReportEmail({ room, name, text, hidden }) {
  const url = "https://faarisaahmed.github.io/mc2/admin.html?tab=chat";
  const state = hidden ? "It's hidden until you decide." : "It's still showing. A second report hides it.";
  const body = para(`Someone reported a message from <strong>${esc(name)}</strong> in <strong>${esc(room)}</strong>. ${state}`) + quote(text)
    + `<p style="margin:0 0 14px"><a href="${url}" style="display:inline-block;background:${GREEN};color:#ffffff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:999px">Review it</a></p>`;
  return { subject: "A chat message was reported", html: frame("Chat report", body, "You're getting this because this inbox belongs to the Worshiply team."), text: `Someone reported a message from ${name} in ${room}. ${state}\n\n${text}\n\nReview it: ${url}` };
}

module.exports = { chatReportEmail, inviteEmail, applicationEmail, reminderEmail, changeEmail, bookingEmail };

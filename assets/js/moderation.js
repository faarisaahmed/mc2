/* Chat safety checks, used twice: by the page (community.html, as window.MHMod) so people get an answer straight away,
   and by the server (server/chat.js), which has the final say because a visitor can change what runs in their browser.
   A change here reaches the server only when the functions are deployed again. */
(function () {
  "use strict";
  // Undo common disguises ("fr33 m0ney", "s-c-a-m", accents, zero-width characters) before looking at words.
  const SWAP = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };
  const clean = s => s.normalize("NFKD").replace(/[\u0300-\u036f\u200b-\u200f\u2060\ufeff]/g, "").replace(/[\u2018\u2019]/g, "'").toLowerCase();
  const plain = s => clean(s).replace(/[a-z0-9@$!]*[a-z][a-z0-9@$!]*/g, w => w.replace(/[013457@$]|!(?=[a-z])/g, c => SWAP[c]))
    .replace(/\b(?:[a-z][\s.*_-]){2,}[a-z]\b/g, w => w.replace(/[^a-z]/g, "")).replace(/([a-z])\1{2,}/g, "$1");

  // "there. Me and my brother" is a new sentence, not a web address, so a space after the dot only counts before com, net or org.
  const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\s?\.\s(?:com|net|org)\b|\b[a-z0-9-]+\s?(?:\.|\(dot\)\s?|\sdot\s)(?:com|net|org|info|biz|io|co|me|ly|xyz|top|link|shop|site|online|ru|gg|app|tv)\b/i;
  const EMAIL = /[^\s@]+\s?@\s?[^\s@]+\.[a-z]{2,}/i;
  const PHONE = /(?:\+?\d[\s().-]*){9,}\d/;
  const ID_NUMBER = /\b\d{3}-\d{2}-\d{4}\b|\b(?:\d[ -]?){15,16}\b/;
  const SCAM = /\b(gift ?cards?|(?:buy|invest in|trade|trading|sell|mine|earn) (?:\w+ )?(?:crypto|bitcoin|forex)|(?:crypto|bitcoin|forex) (?:trading|investment|profits?|signals?)|investment opportunity|double your money|wire (?:me|money|transfer)|western union|cash ?app|venmo me|zelle me|free money|click here|act now|you(?:'ve| have)? won (?:an? |the |our )?(?:\w+ )?(?:prize|gift|lottery|giveaway|jackpot|cash|money|iphone|\$ ?\d+|\d[\d,]* ?(?:dollars|usd))|loan offer|work from home (?:jobs?|opportunit\w+|and (?:earn|make))|(?:earn|make money|get paid|hiring)\b[^.!?]{0,40}\bwork from home|onlyfans|telegram me|whats ?app me|dm me|promo code)\b/;
  const RUDE = /\b(f+u+c+k\w*|shit\w*|bitch\w*|asshole|bastard|cunt|dick(?:head)?|whore|slut|retard(?:ed)?|fag\w*|nigg\w*|stfu|kys)\b/;
  const HARSH = /\b(shut up|you(?:'re| are) (?:(?:so|such|really|very|just) )*(?:an? )?(?:idiot|stupid|dumb|moron|loser|kafir|kaffir|munafiq|hypocrite)|i hate you|go to hell|i(?:'ll| will) (?:(?:hurt|kill) (?:you|him|her|them)|beat (?:you|him|her|them)\b(?! at\b))|kill yourself)\b/;
  const HURTING = /\b(kill(?:ing)? myself|end my life|want to die|suicid\w*|hurt(?:ing)? myself|self.?harm|no reason to live)\b/;

  const LIMITS = { gap: 15000, window: 600000, max: 5, length: 500 };
  const no = (code, reason) => ({ ok: false, code, reason });

  /* check(text, { mine: [{ text, at }], openedAt, trap }) -> { ok, code, reason }
       mine      this person's earlier messages, newest last
       openedAt  when they opened the writing box; a person needs a few seconds, a bot doesn't
       trap      the hidden field's value; people never see it, form-filling bots fill it in */
  function check(text, ctx) {
    ctx = ctx || {};
    const now = Date.now(), mine = ctx.mine || [], raw = (text || "").trim(), t = clean(raw), p = plain(raw);
    if (ctx.trap || (ctx.openedAt && now - ctx.openedAt < 1500)) return no("bot", "That was very fast. Please wait a moment, then try again.");
    if (!raw) return no("empty", "Write your message first.");
    // Kindness before rules: someone in distress gets help, not a refusal about wording.
    if (HURTING.test(t) || HURTING.test(p)) return no("help", "It sounds like you're carrying something very heavy. You matter, and people want to help. In the US, call or text 988 any time, day or night. In an emergency, call 911. This chat isn't private, so please talk to someone you trust or your imam today.");
    if (raw.length > LIMITS.length) return no("long", `That's a little long for the chat. Please keep it under ${LIMITS.length} letters.`);
    if (/^[^\p{L}\p{N}]+$/u.test(raw) || /^(.)\1*$/u.test(raw) || (raw.length < 25 && /^[bcdfghjklmnpqrstvwxz\s;,./[\]]{5,}$/i.test(raw))) return no("mistake", "This doesn't look like a message yet. Was it typed by accident?");
    if (ID_NUMBER.test(t)) return no("private", "That looks like a card or ID number. Never share those in a chat.");
    if (EMAIL.test(t) || PHONE.test(t)) return no("private", "To keep everyone safe, please leave out phone numbers and email addresses. Everyone can read this chat.");
    if (LINK.test(t)) return no("link", "Links aren't allowed in the chat, because that's how most scams spread. Say it in words instead.");
    if (SCAM.test(t) || SCAM.test(p)) return no("scam", "This looks like selling or asking for money, which isn't allowed here.");
    if (RUDE.test(t) || RUDE.test(p) || HARSH.test(t) || HARSH.test(p)) return no("rude", "Let's keep it kind. Please change the hurtful words and try again.");
    const letters = raw.replace(/[^A-Za-z]/g, "");
    if (letters.length > 14 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.8) return no("caps", "ALL CAPITALS can feel like shouting. Please write it in normal letters.");
    const recent = mine.filter(m => now - m.at < LIMITS.window), last = mine[mine.length - 1];
    if (recent.some(m => plain(m.text).replace(/\W/g, "") === p.replace(/\W/g, ""))) return no("repeat", "You already sent this. There's no need to send it again.");
    if (last && now - last.at < LIMITS.gap) return no("slow", "Please wait a few seconds between messages.");
    if (recent.length >= LIMITS.max) return no("slow", "You've sent quite a few messages. Please take a short break and come back in a few minutes.");
    return { ok: true };
  }
  // The name shown next to someone's messages. Returns what's wrong with it, or "".
  function checkName(name) {
    const n = (name || "").trim(), r = check(n, {});
    if (!n) return "Please add a name.";
    if (!/\p{L}{2}/u.test(n)) return "Please use your name.";
    if (n.length > 40 || (!r.ok && !["mistake", "caps"].includes(r.code))) return "Please choose a different name.";
    if (/\b(imam|shaykh|sheikh|admin|administrator|moderator|worshiply|masjidhub)\b/.test(clean(n) + " " + plain(n))) return "That name could be mistaken for an official account. Please use your own name.";
    return "";
  }

  const api = { check, checkName, LIMITS };
  if (typeof window !== "undefined") window.MHMod = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})();

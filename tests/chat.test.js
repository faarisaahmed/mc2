// The chat's safety checks: the page (community.html) and the server (server/chat.js) load this same file.
const test = require("node:test"), assert = require("node:assert/strict");
const { check, checkName, LIMITS } = require("../assets/js/moderation.js");
const code = (t, ctx) => check(t, ctx).code || "ok";

test("chat: ordinary messages go through", () => {
  for (const t of ["Salam everyone", "I'll be there. Me and my brother are coming", "The halaqa is at 7. Site is the main hall", "We won the match", "I'll beat you at ping pong", "\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u064a\u0643\u0645"]) assert.equal(code(t), "ok", t);
});
test("chat: links, contact details, scams and unkind words are refused, also in disguise", () => {
  const want = { link: ["go to scam.com", "scam dot top", "https://a.b"], private: ["call 609-555-1234", "a@b.com"], scam: ["fr33 m0ney", "gift cards", "work from home jobs"], rude: ["you are so stupid", "shut up"], caps: ["COME TO THE MASJID NOW PLEASE"], empty: ["  "], long: ["a b ".repeat(200)] };
  for (const [c, list] of Object.entries(want)) for (const t of list) assert.equal(code(t), c, t);
});
test("chat: someone in distress is given help", () => assert.match(check("I want to die").reason, /988/));
test("chat: bots, repeats and sending too fast are stopped", () => {
  const now = Date.now(), ago = ms => ({ text: "Salam from me " + ms, at: now - ms });
  assert.equal(code("Hello all", { trap: "x" }), "bot");
  assert.equal(code("Hello all", { mine: [ago(5000)] }), "slow");
  assert.equal(code("Hello all", { mine: [{ text: "hello ALL!", at: now - 60000 }] }), "repeat");
  assert.equal(code("Hello all", { mine: Array.from({ length: LIMITS.max }, (_, i) => ago(60000 * (i + 1))).reverse() }), "slow");
});
test("chat: names can't look official", () => {
  for (const n of ["Aisha K", "Yusuf", "\u0645\u062d\u0645\u062f"]) assert.equal(checkName(n), "", n);
  for (const n of ["", "J", "Imam Ali", "1mam Ali", "Worshiply Team", "ADMIN", "a@b.com", "sh1t", "x".repeat(41)]) assert.notEqual(checkName(n), "", n);
});

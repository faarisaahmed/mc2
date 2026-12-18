// Saved settings: upgrades must never reset something the visitor chose.
const test = require("node:test"), assert = require("node:assert/strict");
const { load } = require("./load.js");

test("settings saved before versions existed move to Hanafi once, and keep everything else", () => {
  const w = load({ prefs: { asr: "standard", method: "MWL", clock: "24" } });
  assert.equal(w.MH.prefs.asr, "hanafi");
  assert.equal(w.MH.prefs.method, "MWL");
  assert.equal(w.saved("prefs").clock, "24");
  assert.ok(w.saved("prefs").v >= 2, "the upgrade must be saved, or it runs again");
});

test("a visitor who chose standard Asr after that keeps it", () => {
  assert.equal(load({ prefs: { v: 2, asr: "standard" } }).MH.prefs.asr, "standard");
});

test("a new visitor gets the defaults and nothing is stored", () => {
  const w = load();
  assert.equal(w.MH.prefs.method, "ISNA");
  assert.equal(w.saved("prefs"), null);
});

test("changing a setting saves it and tells the page", () => {
  const w = load(); let told = null;
  w.MH.onPrefs(p => { told = p.clock; });
  w.MH.setPrefs({ clock: "24" });
  assert.equal(told, "24");
  assert.equal(w.saved("prefs").clock, "24");
});

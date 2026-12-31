// Announcements from the database: which ones show on a given day.
const test = require("node:test"), assert = require("node:assert/strict");
const { load } = require("./load.js");

const content = { mosques: [{ id: "mcgp", published: true }], events: [], announcements: [
  { id: "a", mosque: "mcgp", kind: "news", title: "Food drive", from: "2027-01-12", until: "2027-01-13" }] };
const showing = now => load({ now, content, files: ["data.js", "content.js"] }).MH_DATA.announcements.length === 1;

test("an announcement shows from the start of its first day to the end of its last", () => {
  assert.equal(showing("2027-01-11T23:59:00-05:00"), false);
  assert.equal(showing("2027-01-12T00:01:00-05:00"), true);
  assert.equal(showing("2027-01-13T18:59:00-05:00"), true);
  assert.equal(showing("2027-01-13T19:01:00-05:00"), true);   // already the 14th in UTC
  assert.equal(showing("2027-01-13T23:59:00-05:00"), true);
  assert.equal(showing("2027-01-14T00:01:00-05:00"), false);
});

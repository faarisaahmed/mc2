// The day planner: reading everyday sentences, and placing the five prayers around them.
const test = require("node:test"), assert = require("node:assert/strict");
const { load, hm } = require("./load.js");
const { MH, MHPlanner, MH_DATA } = load({ files: ["data.js", "core.js", "planner.js"] });
MH_DATA.events = [];   // only the schedule and prayers matter here
const WED = new Date(2027, 0, 13), FRI = new Date(2027, 0, 15);
const read = (text, day = WED) => MHPlanner.parseSchedule(text, day, MH.todayTimes(day));
const blocks = (text, day) => read(text, day).blocks.map(b => `${b.label} ${hm(b.start)}-${hm(b.end)}`);
const sleep = text => { const s = read(text).sleep; return `${s.getDate() === WED.getDate() ? "tonight" : "after midnight"} ${hm(s)}`; };

for (const [text, want] of [
  ["School 8 to 3, soccer at 4:30", ["School 08:00-15:00", "Soccer 16:30-17:30"]],
  ["work 9-5, class 7 to 9", ["Work 09:00-17:00", "Class 19:00-21:00"]],
  ["class 2-5pm", ["Class 14:00-17:00"]],
  ["shift 9-5pm", ["Shift 09:00-17:00"]],
  ["gym for 2 hours at 6pm", ["Gym 18:00-20:00"]],
  ["lunch at noon", ["Lunch 12:00-13:00"]],
  ["nap at 2", ["Nap 14:00-15:00"]]
]) test(`reads "${text}"`, () => assert.deepEqual(blocks(text), want));

test("wake-up times without am or pm are in the morning", () => {
  assert.equal(hm(read("wake up at 6").wake), "06:00");
  assert.equal(hm(read("wake up at 6pm").wake), "18:00");
});

test("bedtimes without am or pm are in the evening or just after midnight", () => {
  assert.equal(sleep("sleep at 10"), "tonight 22:00");
  assert.equal(sleep("bed at 12"), "after midnight 00:00");
  assert.equal(sleep("sleep at 1"), "after midnight 01:00");
});

test("activities can follow a meal or a prayer", () => {
  const t = MH.todayTimes(WED), at = (d, m) => hm(new Date(d.getTime() + m * 60000));
  assert.equal(hm(read("homework after dinner").blocks[0].start), at(t.maghrib, 60));
  assert.equal(hm(read("read after isha").blocks[0].start), at(t.isha, 15));
});

test("asks for a time when it can't find one", () => {
  const r = read("call mom");
  assert.equal(r.blocks.length, 0);
  assert.match(r.notes[0].t, /call mom/);
});

test("every prayer lands inside its own window and never on top of an activity", () => {
  for (const day of [WED, FRI]) {
    const items = MHPlanner.plan("School 8 to 3, soccer at 4:30, sleep at 10:30", day).items, t = MH.todayTimes(day);
    const prayers = items.filter(i => i.kind === "prayer"), busy = items.filter(i => i.kind === "busy");
    const ends = [t.sunrise, t.asr, t.maghrib, t.isha, Infinity], starts = [t.fajr, t.dhuhr, t.asr, t.maghrib, t.isha];
    assert.equal(prayers.length, 5);
    prayers.forEach((p, i) => {
      assert.ok(p.start >= starts[i] && p.end <= ends[i], `${p.label} is outside its window`);
      if (!p.conflict) assert.ok(!busy.some(b => b.start < p.end && p.start < b.end), `${p.label} overlaps an activity`);
    });
  }
});

test("Friday's Dhuhr is Jumu'ah with 50 minutes set aside", () => {
  const p = MHPlanner.plan("", FRI).items.find(i => /Jumu'ah/.test(i.label));
  assert.equal((p.end - p.start) / 60000, 50);
});

test("an activity covering a whole prayer window is flagged, not hidden", () => {
  const p = MHPlanner.plan("exam 11am to 6pm", WED).items.filter(i => i.conflict).map(i => i.label);
  assert.deepEqual(p, ["Dhuhr", "Asr"]);   // Maghrib still fits after 6pm
});

test("times are right on the days the clocks change", () => {
  assert.deepEqual(blocks("work 9am to 5pm", new Date(2027, 2, 14)), ["Work 09:00-17:00"]);
  assert.deepEqual(blocks("work 9am to 5pm", new Date(2027, 10, 7)), ["Work 09:00-17:00"]);
});

test("a night shift ends the next morning", () => {
  const spans = text => read(text).blocks.map(b => `${hm(b.start)}-${hm(b.end)} ${(b.end - b.start) / 3600000}h`);
  for (const text of ["shift 10pm to 6am", "shift 10 to 6am", "shift 10pm to 6", "shift from 10pm until 6am"]) assert.deepEqual(spans(text), ["22:00-06:00 8h"], text);
  assert.deepEqual(spans("work 7pm to 7am"), ["19:00-07:00 12h"]);
  assert.deepEqual(spans("work 11:30pm to 7:30am"), ["23:30-07:30 8h"]);
  assert.deepEqual(spans("party 8pm to midnight"), ["20:00-00:00 4h"]);
  assert.deepEqual(spans("party 8pm to 12am"), ["20:00-00:00 4h"]);
  assert.deepEqual(spans("trip 10pm to noon"), ["22:00-12:00 14h"]);
});

test("ordinary times still stay on the same day", () => {
  for (const [text, want] of [["work 9 to 5", "09:00-17:00"], ["work 9-5pm", "09:00-17:00"], ["class 2-5pm", "14:00-17:00"], ["school 8 to 3", "08:00-15:00"], ["class 11 to 1", "11:00-13:00"], ["shift 12am to 6am", "00:00-06:00"], ["gym 6am to 7am", "06:00-07:00"]])
    assert.deepEqual(blocks(text).map(b => b.split(" ").pop()), [want], text);
});

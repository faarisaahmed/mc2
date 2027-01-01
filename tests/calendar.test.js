// Calendar downloads (.ics), calendar and spreadsheet import, and repeating events.
const test = require("node:test"), assert = require("node:assert/strict");
const { load } = require("./load.js");
const { MH, MH_DATA, MH_IMPORT } = load({ files: ["data.js", "core.js", "import.js"] });
const event = o => ({ key: "e1", title: "Family Night", place: "Main hall", desc: "", start: new Date("2027-01-20T18:30:00-05:00"), end: new Date("2027-01-20T20:30:00-05:00"), ...o });
const unfold = s => s.replace(/\r\n /g, "");

test("calendar download: times are in UTC and lines end the way calendars expect", () => {
  const ics = MH.icsFor([event()]);
  assert.match(ics, /\r\nDTSTART:20270120T233000Z\r\nDTEND:20270121T013000Z\r\n/);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/(^|[^\r])\n/.test(ics), "a line ends without a carriage return");
});

test("calendar download: line breaks, commas, semicolons and backslashes are escaped", () => {
  const ics = unfold(MH.icsFor([event({ desc: "Dinner, then a talk; free\nBring a friend\r\nRoom A\\B" })]));
  assert.ok(ics.includes("DESCRIPTION:Dinner\\, then a talk\\; free\\nBring a friend\\nRoom A\\\\B\r\n"), ics);
});

test("calendar download: long Arabic text is folded at 75 bytes without breaking letters", () => {
  const desc = "صلاة التراويح ".repeat(20).trim(), ics = MH.icsFor([event({ desc })]);
  for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, `${Buffer.byteLength(line)} bytes: ${line}`);
  assert.ok(unfold(ics).includes(`DESCRIPTION:${desc}\r\n`));
});

test("a downloaded event can be imported again unchanged", () => {
  const e = event({ title: "Talk: faith, work; life", desc: "Line one\nLine two, with a \\ in it" });
  const [r] = MH_IMPORT.parse(MH.icsFor([e]), "event.ics");
  assert.equal(r.error, "");
  const { title, desc, place, date, start, end } = r.ev;
  assert.deepEqual({ title, desc, place, date, start, end }, { title: e.title, desc: e.desc, place: e.place, date: "2027-01-20", start: "18:30", end: "20:30" });
});

test("spreadsheet import: the template we offer imports cleanly", () => {
  const { MH_IMPORT: I } = load({ now: "2026-12-01T12:00:00-05:00", files: ["data.js", "core.js", "import.js"] });
  const rows = I.parse(I.TEMPLATE, "events.csv");
  assert.deepEqual(rows.map(r => [r.ev.title, r.ev.date, r.ev.start, r.ev.end, r.error]),
    [["Family Night", "2026-12-05", "18:30", "20:30", ""], ["Youth Basketball", "2026-12-12", "11:00", "13:00", ""]]);
});

test("import: dates and times people type", () => {
  const { parseDate, parseTime } = MH_IMPORT;
  assert.deepEqual(["2027-02-03", "2/3/2027", "2/3/27", "Feb 3, 2027", "Wednesday, February 3rd 2027", "2/30/2027", "soon"].map(parseDate),
    ["2027-02-03", "2027-02-03", "2027-02-03", "2027-02-03", "2027-02-03", "", ""]);
  assert.deepEqual(["7pm", "7:05 p.m.", "12am", "12 PM", "noon", "19:30", "25:00", "13pm"].map(parseTime),
    ["19:00", "19:05", "00:00", "12:00", "12:00", "19:30", "", ""]);
});

test("import: an event with no time is marked as not confirmed", () => {
  const [r] = MH_IMPORT.parse("Title,Date\nOpen house,2027-02-03", "x.csv");
  assert.equal(r.ev.sample, true);
  assert.equal(r.warn.length, 1);
});

const dates = recur => {
  const { MH, MH_DATA } = load();
  MH_DATA.events = [{ id: "x", mosque: "mcgp", title: "Class", start: "10:00", end: "11:00", ages: [0, 100], interests: [], recur }];
  return MH.occurrences(new Date(2027, 0, 1), new Date(2027, 1, 1)).map(o => MH.ymd(o.start).slice(5));
};
test("repeating events: weekly, and every two weeks on one day", () => {
  assert.deepEqual(dates({ days: [3], from: "2027-01-06", to: "2027-01-27" }), ["01-06", "01-13", "01-20", "01-27"]);
  assert.deepEqual(dates({ days: [3], from: "2027-01-06", to: "2027-01-27", every: 2 }), ["01-06", "01-20"]);
});
test("repeating events: every two weeks on two days keeps both in the same week", () => {
  assert.deepEqual(dates({ days: [1, 5], from: "2027-01-04", to: "2027-01-31", every: 2 }), ["01-04", "01-08", "01-18", "01-22"]);
});

test("an event with only a start time shows only the start", () => {
  const { MH, MH_DATA } = load();
  MH_DATA.events = [{ id: "x", title: "Talk", date: "2027-01-16", start: "14:00" }, { id: "y", title: "Class", date: "2027-01-16", start: "15:00", end: "16:00" }]
    .map(e => Object.assign({ mosque: "mcgp", ages: [0, 120], interests: [] }, e));
  const [x, y] = MH.occurrences(new Date(2027, 0, 16), new Date(2027, 0, 17));
  assert.equal(MH.timeRange(x), MH.fmtTime(x.start));
  assert.equal(MH.timeRange(y), `${MH.fmtTime(y.start)} – ${MH.fmtTime(y.end)}`);
  assert.equal(x.end - x.start, 3600000);
});

test("Friday khutbah times stop after the date the mosque gave", () => {
  const m = { jumuah: ["12:15", "13:30"], jumuahUntil: "2027-02-19" };
  assert.equal(MH.jumuahAt(m, new Date(2027, 1, 19)).length, 2);
  assert.equal(MH.jumuahAt(m, new Date(2027, 1, 26)).length, 0);
  assert.equal(MH.jumuahAt({ jumuah: ["13:00"] }, new Date(2030, 0, 4)).length, 1);
});

test("every event on the site belongs to a listed mosque and ends after it starts", () => {
  const all = MH.occurrences(new Date(2026, 8, 1), new Date(2027, 8, 1));
  assert.ok(all.length > 0);
  for (const o of all) assert.ok(o.end > o.start, `${o.key} ends before it starts`);
  // An event with no mosque belongs to the first one in the list.
  for (const e of MH_DATA.events) assert.ok(!e.mosque || MH_DATA.mosques.some(m => m.id === e.mosque), `${e.id}: unknown mosque ${e.mosque}`);
});

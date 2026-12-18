// Prayer times, Hijri dates and Qibla, compared with answers saved from the Aladhan API.
const test = require("node:test"), assert = require("node:assert/strict");
const { load } = require("./load.js");
const REF = require("./fixtures/aladhan-2027.json");
const KEYS = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
const { MH } = load();
const day = s => MH.parseYmd(s);
const mins = (a, b) => Math.round((a - b) / 60000);

for (const key of KEYS) {
  test(`${key} matches Aladhan in 10 cities, 7 methods, 6 dates`, () => {
    const off = [];
    let checked = 0;
    for (const r of REF) for (const [date, times] of Object.entries(r.times)) {
      const ours = MH.prayerTimes(day(date), r.lat, r.lng, r)[key];
      const [h, m] = times.split(" ")[KEYS.indexOf(key)].split(":").map(Number);
      // Compare clock times only: Aladhan puts Oslo's midnight Isha in June on the wrong date (README, "Accuracy").
      const raw = ours.getUTCHours() * 60 + ours.getUTCMinutes() - (h * 60 + m);
      const diff = ((raw + 720 + 1440) % 1440) - 720;
      // Asr: Aladhan itself is up to 5 minutes from the precise time far from the equator (README). The rest are exact.
      if (Math.abs(diff) > (key === "asr" ? 5 : 0)) off.push(`${r.city} ${r.method} ${r.asr} ${date}: ${diff} min`);
      checked++;
    }
    assert.equal(checked, 480);
    assert.deepEqual(off, []);
  });
}

test("prayers come in order, every day of the year in New Jersey", () => {
  for (let i = 0; i < 365; i++) {
    const d = new Date(2027, 0, 1 + i), t = MH.prayerTimes(d, 40.2813, -74.5704, { method: "ISNA", asr: "hanafi" });
    for (let k = 1; k < KEYS.length; k++) assert.ok(t[KEYS[k]] > t[KEYS[k - 1]], `${MH.ymd(d)}: ${KEYS[k]} is not after ${KEYS[k - 1]}`);
  }
});

test("Umm al-Qura Isha is 120 minutes after Maghrib in Ramadan and 90 otherwise", () => {
  const gap = s => { const t = MH.prayerTimes(day(s), 21.4225, 39.8262, { method: "Makkah", asr: "hanafi" }); return mins(t.isha, t.maghrib); };
  assert.equal(gap("2027-02-20"), 120);
  assert.equal(gap("2027-06-21"), 90);
});

test("Hanafi is the default Asr, and is later than standard", () => {
  assert.equal(MH.prefs.asr, "hanafi");
  const asr = a => MH.prayerTimes(day("2027-01-15"), 40.2813, -74.5704, { method: "ISNA", asr: a }).asr;
  assert.ok(asr("hanafi") > asr("standard"));
});

test("next prayer is always still to come, also for a place far away", () => {
  for (const loc of [{ lat: 40.2813, lng: -74.5704 }, { lat: 21.4225, lng: 39.8262 }, { lat: -33.8688, lng: 151.2093 }])
    for (let h = 0; h < 24; h++) {
      const now = new Date(2027, 0, 13, h, 30);
      const n = load({ prefs: { v: 2, loc } }).MH.nextPrayer(now);
      assert.ok(n.time > now && mins(n.time, now) < 13 * 60, `${loc.lat} at ${h}:30 gave ${n.id} ${n.time}`);
    }
});

test("Hijri date matches Aladhan, and the moon-sighting setting shifts it", () => {
  const pick = ({ day, month, year }) => [day, month, year];
  assert.deepEqual(pick(MH.hijri(day("2026-10-24"))), [13, 5, 1448]);
  assert.deepEqual(pick(load({ prefs: { v: 2, hijriAdj: -1 } }).MH.hijri(day("2026-10-24"))), [12, 5, 1448]);
});

test("Qibla from West Windsor is 58.12 degrees", () => {
  assert.equal(MH.qiblaBearing(40.2813, -74.5704).toFixed(2), "58.12");
});

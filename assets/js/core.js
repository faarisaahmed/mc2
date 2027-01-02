/* Worshiply core: preferences, prayer-time math, Hijri dates, Qibla, events, and shared page chrome.
   No build step and no API keys. Everything runs in the browser. */
(function () {
  "use strict";

  /* ---------------- Storage (fails quietly in private mode) ---------------- */
  const store = {
    get(k, fallback) { try { const v = localStorage.getItem("mh:" + k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
    set(k, v) { try { localStorage.setItem("mh:" + k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };

  /* ---------------- Preferences ---------------- */
  const DEFAULT_LOC = { lat: 40.2813, lng: -74.5704, name: "West Windsor, NJ", source: "default" };
  const PREFS_VERSION = 2;
  const DEFAULT_PREFS = {
    v: PREFS_VERSION,
    loc: DEFAULT_LOC,
    method: "ISNA",        // calculation method key, see METHODS
    asr: "hanafi",         // "hanafi" (default) or "standard" (Shafi'i, Maliki, Hanbali)
    age: null,             // ageGroups id
    gender: "any",         // any | male | female
    interests: [],
    text: "md",            // md | lg | xl
    theme: "auto",         // auto (follow the device) | light | dark
    hijriAdj: 0,           // -2..+2 days, to match local moon sighting
    clock: "12",           // 12 | 24
    lang: null,            // null = follow the device; otherwise a LANGS code
    mosque: null,          // whose iqamah times to show: null = nearest Worshiply mosque, "none" = off, or a mosque id
    onboarded: false
  };
  // Set by the iPhone app (ios/Worshiply/bridge.js); null in a browser.
  const APP = window.WorshiplyApp || null;
  if (APP) document.documentElement.classList.add("in-app");
  // One-time upgrades for saved prefs. PREFS_MIGRATIONS[n] turns version n into n + 1, so each
  // step runs once per visitor. To change stored prefs: add step PREFS_VERSION, then bump PREFS_VERSION.
  // Never rewrite an old step, and never reset a setting the visitor may have chosen.
  const PREFS_MIGRATIONS = {
    // 1 -> 2: Hanafi became the default Asr. Earlier visitors never chose it on purpose, so move them over once.
    1: p => { p.asr = "hanafi"; }
  };
  const saved = store.get("prefs", {});
  const savedV = typeof saved.v === "number" ? saved.v : 1;   // prefs saved before versioning count as v1
  if (savedV < PREFS_VERSION) {
    const hadPrefs = Object.keys(saved).length > 0;
    for (let n = savedV; n < PREFS_VERSION; n++) if (PREFS_MIGRATIONS[n]) PREFS_MIGRATIONS[n](saved);
    saved.v = PREFS_VERSION;
    if (hadPrefs) store.set("prefs", saved);  // save so the steps never run again
  }
  let prefs = Object.assign({}, DEFAULT_PREFS, saved);
  const listeners = [];
  function setPrefs(patch) {
    const langChanged = "lang" in patch && patch.lang !== prefs.lang;
    prefs = Object.assign({}, prefs, patch);
    if (langChanged) {
      applyLang();
      const lbl = document.querySelector("#mh-lang .lbl"); if (lbl) lbl.textContent = langOf().name;
    }
    store.set("prefs", prefs);
    applyDisplay();
    listeners.forEach(fn => { try { fn(prefs); } catch (e) { console.error(e); } });
  }
  function onPrefs(fn) { listeners.push(fn); }
  // Redraw without changing settings, e.g. when content.js brings newer mosque content.
  function redraw() { listeners.forEach(fn => { try { fn(prefs); } catch (e) { console.error(e); } }); }
  function applyDisplay() {
    const h = document.documentElement;
    h.classList.toggle("text-lg", prefs.text === "lg");
    h.classList.toggle("text-xl", prefs.text === "xl");
    if (prefs.theme === "light" || prefs.theme === "dark") h.setAttribute("data-theme", prefs.theme);
    else h.removeAttribute("data-theme");
  }
  applyDisplay();

  /* ---------------- Prayer times ----------------
     Standard astronomical method (sun declination + equation of time),
     the same formulas used by most prayer apps. Fajr/Isha use twilight angles
     from the chosen authority; Asr uses shadow length 1 (standard) or 2 (Hanafi). */
  const METHODS = {
    ISNA:    { t: "ISNA (North America)",            fajr: 15,   isha: 15 },
    MWL:     { t: "Muslim World League",             fajr: 18,   isha: 17 },
    Egypt:   { t: "Egyptian General Authority",      fajr: 19.5, isha: 17.5 },
    Makkah:  { t: "Umm al-Qura, Makkah",             fajr: 18.5, ishaMin: 90, ishaMinRamadan: 120 },
    Karachi: { t: "University of Islamic Sciences, Karachi", fajr: 18, isha: 18 },
    Tehran:  { t: "Institute of Geophysics, Tehran", fajr: 17.7, isha: 14, maghrib: 4.5 },
    Jafari:  { t: "Shia Ithna-Ashari (Jafari)",      fajr: 16,   isha: 14, maghrib: 4 }
  };
  const PRAYERS = [
    { id: "fajr", t: "Fajr", ar: "الفجر" },
    { id: "sunrise", t: "Sunrise", ar: "الشروق", notPrayer: true },
    { id: "dhuhr", t: "Dhuhr", ar: "الظهر" },
    { id: "asr", t: "Asr", ar: "العصر" },
    { id: "maghrib", t: "Maghrib", ar: "المغرب" },
    { id: "isha", t: "Isha", ar: "العشاء" }
  ];

  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const dsin = d => Math.sin(d * D2R), dcos = d => Math.cos(d * D2R), dtan = d => Math.tan(d * D2R);
  const darcsin = x => R2D * Math.asin(x), darccos = x => R2D * Math.acos(x);
  const darctan2 = (y, x) => R2D * Math.atan2(y, x), darccot = x => R2D * Math.atan(1 / x);
  const fixAngle = a => { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; };
  const fixHour = a => { a = a - 24 * Math.floor(a / 24); return a < 0 ? a + 24 : a; };

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPosition(jd) {
    const D = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g));
    const e = 23.439 - 0.00000036 * D;
    const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
    return { decl: darcsin(dsin(e) * dsin(L)), eqt: q / 15 - fixHour(RA) };
  }

  // Returns Date objects for the given calendar day at (lat, lng).
  function prayerTimes(date, lat, lng, opts) {
    opts = opts || prefs;
    const m = METHODS[opts.method] || METHODS.ISNA;
    const asrFactor = opts.asr === "hanafi" ? 2 : 1;
    const y = date.getFullYear(), mo = date.getMonth() + 1, d = date.getDate();
    const jDate = julian(y, mo, d) - lng / (15 * 24);

    const midDay = t => fixHour(12 - sunPosition(jDate + t).eqt);
    const sunAngleTime = (angle, t, ccw) => {
      const decl = sunPosition(jDate + t).decl;
      const T = darccos((-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat))) / 15;
      return midDay(t) + (ccw ? -T : T);
    };
    const asrTime = (factor, t) => {
      const decl = sunPosition(jDate + t).decl;
      return sunAngleTime(-darccot(factor + dtan(Math.abs(lat - decl))), t);
    };

    // Single pass from standard starting estimates, matching the PrayTimes/Aladhan reference.
    let t = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
    for (let i = 0; i < 1; i++) {
      const p = {}; for (const k in t) p[k] = t[k] / 24;
      t = {
        fajr: sunAngleTime(m.fajr, p.fajr, true),
        sunrise: sunAngleTime(0.833, p.sunrise, true),
        dhuhr: midDay(p.dhuhr),
        asr: asrTime(asrFactor, p.asr),
        sunset: sunAngleTime(0.833, p.sunset),
        maghrib: m.maghrib ? sunAngleTime(m.maghrib, p.maghrib) : sunAngleTime(0.833, p.sunset),
        isha: m.ishaMin ? NaN : sunAngleTime(m.isha, p.isha)
      };
      // Umm al-Qura: Isha is 90 min after Maghrib, 120 min in Ramadan (same as Aladhan).
      if (m.ishaMin) t.isha = t.maghrib + (m.ishaMinRamadan && hijri(date).month === 9 ? m.ishaMinRamadan : m.ishaMin) / 60;
    }

    // High latitudes: when twilight never reaches the angle, use the angle-based night portion.
    const night = fixHour(t.sunrise - t.sunset);
    if (!isFinite(t.fajr) || fixHour(t.sunrise - t.fajr) > (m.fajr / 60) * night) t.fajr = t.sunrise - (m.fajr / 60) * night;
    if (m.maghrib && (!isFinite(t.maghrib) || fixHour(t.maghrib - t.sunset) > (m.maghrib / 60) * night)) t.maghrib = t.sunset + (m.maghrib / 60) * night;
    if (!m.ishaMin && (!isFinite(t.isha) || fixHour(t.isha - t.sunset) > (m.isha / 60) * night)) t.isha = t.sunset + (m.isha / 60) * night;

    const base = Date.UTC(y, mo - 1, d);
    const out = {};
    ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].forEach(k => {
      const h = t[k] - lng / 15;        // local solar time -> UTC hours
      out[k] = new Date(Math.round((base + h * 3600000) / 60000) * 60000);
    });
    out.sunset = out.maghrib;
    return out;
  }
  function todayTimes(d) { return prayerTimes(d || new Date(), prefs.loc.lat, prefs.loc.lng); }

  // Next prayer (skips sunrise). Returns {id, t, ar, time, prevTime}.
  function nextPrayer(now) {
    now = now || new Date();
    const order = PRAYERS.filter(p => !p.notPrayer);
    // Times are for the chosen place's day, shown on the phone's clock. For a place far east or west
    // its day is shifted, so look from yesterday to two days ahead for the first time still to come.
    // "Tomorrow" means by the phone's own date.
    for (let off = -1; off <= 2; off++) {
      const d = new Date(now); d.setDate(d.getDate() + off);
      const t = todayTimes(d);
      const p = order.find(x => t[x.id] > now);
      if (p) return Object.assign({}, p, { time: t[p.id], tomorrow: ymd(t[p.id]) !== ymd(now) });
    }
    return Object.assign({}, order[0], { time: todayTimes(now).fajr });
  }

  /* ---------------- Formatting ---------------- */
  // Dates, times and numbers follow the site's language, not the phone's: an Arabic phone reading the
  // English site gets English dates. The phone's regional style is kept when it is the same language (en-GB).
  function uiLocale() {
    const site = langOf().id, dev = navigator.language || "en";
    return dev.slice(0, 2).toLowerCase() === site ? dev : site;
  }
  function fmtTime(d) {
    if (!d || isNaN(d)) return "--:--";
    const s = d.toLocaleTimeString(uiLocale(), { hour: "numeric", minute: "2-digit", hour12: prefs.clock !== "24" });
    // In right-to-left pages, "9:00 AM" would show as "AM 9:00": isolate it as left-to-right text (LRI … PDI).
    return document.documentElement.dir === "rtl" ? "⁦" + s + "⁩" : s;
  }
  // The same time as HTML, with AM/PM in its own <span class="ap"> so tight layouts can show it smaller.
  function fmtTimeHtml(d) {
    if (!d || isNaN(d)) return "--:--";
    const parts = new Intl.DateTimeFormat(uiLocale(), { hour: "numeric", minute: "2-digit", hour12: prefs.clock !== "24" }).formatToParts(d);
    const html = parts.map(p => p.type === "dayPeriod" ? `<span class="ap">${esc(p.value)}</span>` : esc(p.value)).join("");
    return document.documentElement.dir === "rtl" ? "⁦" + html + "⁩" : html;
  }
  // Times are always shown on the phone's clock. That can differ from the chosen place's own clock
  // (e.g. Makkah picked on a phone in New Jersey), so pages say which time zone they use.
  function tzName(d) {
    try { return (new Intl.DateTimeFormat(uiLocale(), { timeZoneName: "long" }).formatToParts(d || new Date()).find(p => p.type === "timeZoneName") || {}).value || ""; } catch (e) { return ""; }
  }
  function tzNote(d) { const n = tzName(d); return n ? `Times in your time zone: ${n}` : "Times in your time zone"; }
  function fmtDate(d, o) { return d.toLocaleDateString(uiLocale(), o || { weekday: "long", month: "long", day: "numeric" }); }
  function fmtCountdown(ms) {
    if (ms < 0) ms = 0;
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m ${String(sec).padStart(2, "0")}s`;
  }
  function ymd(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
  function parseYmd(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  /* ---------------- Hijri calendar ----------------
     Uses the browser's built-in Umm al-Qura calendar. Local moon sighting can
     differ by a day, so the user can shift it in Settings. */
  const HIJRI_MONTHS = ["Muharram", "Safar", "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qa'dah", "Dhu al-Hijjah"];
  const HIJRI_MONTHS_AR = ["مُحَرَّم", "صَفَر", "رَبِيع الأوَّل", "رَبِيع الثاني", "جُمادى الأولى", "جُمادى الآخرة", "رَجَب", "شَعْبان", "رَمَضان", "شَوّال", "ذو القعدة", "ذو الحجة"];
  let hijriFmt = null;
  try { hijriFmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" }); } catch (e) { /* old browser */ }
  function hijri(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + (prefs.hijriAdj || 0), 12));
    if (hijriFmt) {
      const parts = hijriFmt.formatToParts(d), get = t => parseInt((parts.find(p => p.type === t) || {}).value, 10);
      const day = get("day"), month = get("month"), year = get("year");
      if (day && month && year) return { day, month, year, name: HIJRI_MONTHS[month - 1], ar: HIJRI_MONTHS_AR[month - 1] };
    }
    return kuwaitiHijri(d);
  }
  // Arithmetic (tabular) fallback for browsers without the Umm al-Qura calendar.
  function kuwaitiHijri(d) {
    const jd = Math.floor(d.getTime() / 86400000) + 2440588;
    const l0 = jd - 1948440 + 10632, n = Math.floor((l0 - 1) / 10631);
    let l = l0 - 10631 * n + 354;
    const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
    l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
    const month = Math.floor((24 * l) / 709), day = l - Math.floor((709 * month) / 24), year = 30 * n + j - 30;
    return { day, month, year, name: HIJRI_MONTHS[month - 1], ar: HIJRI_MONTHS_AR[month - 1] };
  }
  function fmtHijri(d) { const h = hijri(d); return `${h.day} ${h.name} ${h.year} AH`; }

  const ISLAMIC_DAYS = [
    { m: 1, d: 1, t: "Islamic New Year", info: "The first day of Muharram begins the new Hijri year." },
    { m: 1, d: 10, t: "Day of Ashura", info: "Fasting this day (with the 9th or 11th) is a recommended sunnah." },
    { m: 3, d: 12, t: "Mawlid an-Nabi", info: "Observed by many Muslims as the Prophet's ﷺ birthday." },
    { m: 7, d: 27, t: "Isra' and Mi'raj", info: "Commemorates the Night Journey (commonly marked on 27 Rajab)." },
    { m: 8, d: 15, t: "Mid-Sha'ban", info: "Laylat al-Bara'ah, observed by many with night prayer." },
    { m: 9, d: 1, t: "Ramadan begins", info: "First day of fasting. Confirm locally, as it depends on moon sighting." },
    { m: 9, d: 27, t: "Laylat al-Qadr (27th night)", info: "Seek it in the odd nights of the last ten of Ramadan." },
    { m: 10, d: 1, t: "Eid al-Fitr", info: "Celebration at the end of Ramadan. Confirm locally." },
    { m: 12, d: 8, t: "Hajj begins", info: "Day of Tarwiyah, when pilgrims head to Mina." },
    { m: 12, d: 9, t: "Day of Arafah", info: "Fasting this day is highly recommended for those not on Hajj." },
    { m: 12, d: 10, t: "Eid al-Adha", info: "Festival of Sacrifice. Confirm locally." }
  ];
  function islamicDay(date) {
    const h = hijri(date);
    return ISLAMIC_DAYS.find(x => x.m === h.month && x.d === h.day) || null;
  }
  function upcomingIslamicDays(from, count) {
    const out = [], d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    for (let i = 0; i < 400 && out.length < (count || 6); i++) {
      const hit = islamicDay(d);
      if (hit) out.push(Object.assign({ date: new Date(d) }, hit));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  /* ---------------- Qibla ---------------- */
  const KAABA = { lat: 21.422487, lng: 39.826206 };
  function qiblaBearing(lat, lng) {
    const p1 = lat * D2R, p2 = KAABA.lat * D2R, dl = (KAABA.lng - lng) * D2R;
    const y = Math.sin(dl), x = Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl);
    return (Math.atan2(y, x) * R2D + 360) % 360;
  }
  function distanceKm(a, b) {
    const R = 6371, dLat = (b.lat - a.lat) * D2R, dLng = (b.lng - a.lng) * D2R;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function fmtDistance(km) { const mi = km * 0.621371; return mi < 0.2 ? `${Math.round(mi * 5280)} ft` : `${mi < 10 ? mi.toFixed(1) : Math.round(mi)} mi`; }
  function compassWord(b) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(b / 45) % 8]; }

  /* ---------------- Location ---------------- */
  function locate() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("Location isn't available in this browser."));
      navigator.geolocation.getCurrentPosition(async pos => {
        const loc = { lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4), name: "Your location", source: "gps" };
        try { loc.name = await reverseName(loc.lat, loc.lng) || loc.name; } catch (e) { /* keep generic */ }
        resolve(loc);
      }, err => reject(new Error(err.code === 1 ? "Location sharing is turned off for this site. No problem: type your city or zip code below instead." : "We couldn't find your location. Please type your city or zip code below.")), { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 });
    });
  }
  async function reverseName(lat, lng) {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${lat}&lon=${lng}`, { headers: { "Accept-Language": navigator.language || "en" } });
    const j = await r.json(), a = j.address || {};
    const city = a.city || a.town || a.village || a.suburb || a.county;
    const region = a.state_code || (a["ISO3166-2-lvl4"] || "").split("-")[1] || a.state || a.country;
    return [city, region].filter(Boolean).join(", ");
  }
  async function searchPlace(q) {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(q)}`, { headers: { "Accept-Language": navigator.language || "en" } });
    const j = await r.json();
    return j.map(x => {
      const a = x.address || {};
      const city = a.city || a.town || a.village || a.hamlet || a.suburb || x.name;
      const region = (a["ISO3166-2-lvl4"] || "").split("-")[1] || a.state || "";
      return { lat: +(+x.lat).toFixed(4), lng: +(+x.lon).toFixed(4), name: [city, region || a.country].filter(Boolean).join(", "), full: x.display_name };
    });
  }

  /* ---------------- Mosques (built-in + user-submitted applications) ---------------- */
  function allMosques() {
    const apps = store.get("applications", []).map(a => Object.assign({ pending: true }, a));
    return MH_DATA.mosques.map(m => Object.assign({ hub: true }, m)).concat(apps);
  }

  /* ---------------- Iqamah (set by each mosque in its dashboard) ---------------- */
  const NEAR_KM = 40;
  // The mosque whose iqamah times the visitor sees: the one they picked, or the nearest Worshiply mosque.
  function myMosque() {
    if (prefs.mosque === "none") return null;
    if (prefs.mosque) { const m = MH_DATA.mosques.find(x => x.id === prefs.mosque); if (m) return m; }
    const near = MH_DATA.mosques.filter(m => typeof m.lat === "number")
      .map(m => ({ m, km: distanceKm(prefs.loc, m) })).filter(x => x.km <= NEAR_KM).sort((a, b) => a.km - b.km)[0];
    return near ? near.m : null;
  }
  // Adhan times at the mosque itself, worked out the way its dashboard shows them (drawTimes in admin.html). The
  // visitor's own method and Asr school must not change these, or people would see different iqamah times for one mosque.
  function mosqueTimes(m, date) { return prayerTimes(date || new Date(), m.lat, m.lng, { method: m.method || "ISNA", asr: "standard" }); }
  // iqamah values: "HH:MM", or "+N" minutes after the mosque's adhan. Returns a Date, or null if not set.
  function iqamahAt(m, prayerId, date) {
    const v = m && (m.iqamah || {})[prayerId]; if (!v) return null;
    const day = date || new Date();
    if (v[0] === "+") { const a = mosqueTimes(m, day)[prayerId]; return a && !isNaN(a) ? new Date(a.getTime() + (+v.slice(1)) * 60000) : null; }
    return atTime(day, v);
  }
  function hasIqamah(m) { return !!(m && m.iqamah && Object.keys(m.iqamah).length); }
  // Jumu'ah khutbah times on a given day, as Dates.
  function jumuahAt(m, date) {
    const day = date || new Date();
    if (!m || (m.jumuahUntil && ymd(day) > m.jumuahUntil)) return [];
    return (m.jumuah || []).map(v => atTime(day, v));
  }

  /* ---------------- Events ---------------- */
  const prayerCache = {};
  function timesAt(date, mosque) {
    const key = ymd(date) + mosque.id;
    if (!prayerCache[key]) prayerCache[key] = prayerTimes(date, mosque.lat, mosque.lng, { method: "ISNA", asr: "standard" });
    return prayerCache[key];
  }
  function atTime(date, hhmm) { const [h, m] = hhmm.split(":").map(Number); const d = new Date(date); d.setHours(h, m, 0, 0); return d; }
  function roundTo5(d) { return new Date(Math.ceil(d.getTime() / 300000) * 300000); }

  // Expand one-off and recurring events into concrete occurrences between [from, to).
  function occurrences(from, to) {
    const out = [];
    MH_DATA.events.forEach(ev => {
      const mosque = MH_DATA.mosques.find(m => m.id === ev.mosque) || MH_DATA.mosques[0];
      const days = [];
      if (ev.date) days.push(parseYmd(ev.date));
      else if (ev.recur) {
        const start = parseYmd(ev.recur.from), end = parseYmd(ev.recur.to);
        const d = new Date(Math.max(start, new Date(from.getFullYear(), from.getMonth(), from.getDate())));
        const lim = new Date(Math.min(end, to));
        while (d <= lim) {
          if (ev.recur.days.includes(d.getDay())) {
            // Full weeks since the start date. Days are rounded first: clock changes make some 23 or 25 hours long.
            const wk = Math.floor(Math.round((d - start) / 86400000) / 7);
            if (!ev.recur.every || wk % ev.recur.every === 0) days.push(new Date(d));
          }
          d.setDate(d.getDate() + 1);
        }
      }
      days.forEach(day => {
        let start, end;
        if (ev.after) {
          const pt = timesAt(day, mosque)[ev.after];
          start = roundTo5(new Date(pt.getTime() + (ev.offset != null ? ev.offset : 20) * 60000));
          end = new Date(start.getTime() + ev.mins * 60000);
        } else {
          start = atTime(day, ev.start);
          end = ev.end ? atTime(day, ev.end) : new Date(start.getTime() + 60 * 60000);   // calendars need an end; pages show only the start
        }
        if (end > from && start < to) out.push(Object.assign({}, ev, { start, end, openEnd: !!ev.openEnd || (!ev.after && !ev.end), key: ev.id + ymd(day), mosque }));
      });
    });
    return out.sort((a, b) => a.start - b.start);
  }
  function timeRange(e) { return fmtTime(e.start) + (e.openEnd ? "" : ` – ${fmtTime(e.end)}`); }
  function ageRange(groupId) { const g = MH_DATA.ageGroups.find(a => a.id === groupId); return g ? [g.min, g.max] : null; }
  function fitsAge(ev, groupId) {
    const r = ageRange(groupId); if (!r) return true;
    return ev.ages[0] <= r[1] && ev.ages[1] >= r[0];
  }
  function fitsAudience(ev, p) {
    p = p || prefs;
    if (ev.audience === "brothers") return p.gender !== "female";
    if (ev.audience === "sisters") return p.gender !== "male";
    if (ev.audience === "girls") return p.gender !== "male" && (!p.age || p.age === "kids" || p.age === "teens" || p.gender === "female");
    return true;   // "all", or anything unknown
  }
  // 0-100 relevance score for the current profile.
  function matchScore(ev, p) {
    p = p || prefs;
    let s = 40;
    if (p.age) s += fitsAge(ev, p.age) ? 25 : -40;
    if (!fitsAudience(ev, p)) s -= 50;
    const hits = (p.interests || []).filter(i => ev.interests.includes(i)).length;
    if ((p.interests || []).length) s += Math.min(35, hits * 18) - (hits ? 0 : 10);
    return Math.max(0, Math.min(100, s));
  }
  function ageLabel(ev) {
    const [a, b] = ev.ages;
    if (a <= 0 && b >= 100) return "All ages";
    if (b >= 100) return `Ages ${a}+`;
    return `Ages ${a}–${b}`;
  }
  // Events that ask for volunteers: open for volunteer sign-ups, or described as a volunteer shift.
  function isVolunteer(ev) { return !!ev.volunteer || /volunteer/i.test(`${ev.title} ${ev.cost || ""}`); }
  function audienceLabel(ev) { return { sisters: "Sisters", brothers: "Brothers", girls: "Girls" }[ev.audience] || ""; }
  function interestName(id) { const i = MH_DATA.interests.find(x => x.id === id); return i ? i.t : id; }

  // Simple .ics export so people can add an event to their own calendar.
  function icsFor(list) {
    const z = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    // RFC 5545 text: escape backslash first, then , ; and line breaks.
    const esc = s => String(s || "").replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r\n|\r|\n/g, "\\n");
    // Fold lines longer than 75 bytes (UTF-8), never splitting a character.
    const enc = new TextEncoder();
    const fold = line => {
      let out = "", n = 0;
      for (const ch of line) {
        const b = enc.encode(ch).length;
        if (n + b > 75) { out += "\r\n "; n = 1; }
        out += ch; n += b;
      }
      return out;
    };
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Worshiply//Worshiply//EN"];
    list.forEach(e => {
      lines.push("BEGIN:VEVENT", `UID:${e.key || Math.random()}@masjidhub`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(e.start)}`, `DTEND:${z(e.end)}`,
        `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.place)}`, `DESCRIPTION:${esc(e.desc)}`, "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n") + "\r\n";
  }
  // Ways to pass one event occurrence on: a link that opens it on events.html, a Google Calendar
  // "add event" link, a WhatsApp message, and plain text for the phone's share sheet.
  // These are links the visitor chooses to open; Worshiply itself sends nothing anywhere.
  function eventLinks(e) {
    const z = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const m = e.mosque || MH_DATA.mosques[0];
    const isAddress = /\d/.test(e.place || "") && (e.place || "").includes(",");
    const placeShort = !e.place || e.place === m.short ? m.short : isAddress ? e.place : `${e.place}, ${m.short}`;
    const where = isAddress ? e.place : [e.place && e.place !== m.short ? e.place : "", m.name, m.address].filter(Boolean).join(", ");
    const url = new URL(`events.html?ev=${encodeURIComponent(e.key)}`, location.href).href;
    const when = `${fmtDate(e.start, { weekday: "short", month: "short", day: "numeric" })} · ${timeRange(e)}`;
    const note = e.sample ? "Confirm the details with the mosque." : "";
    const text = [e.title, `${when} · ${placeShort}`, note].filter(Boolean).join("\n");
    const g = new URLSearchParams({ action: "TEMPLATE", text: e.title, details: [e.desc, note, url].filter(Boolean).join("\n\n"), location: where });
    return {
      url, text,
      google: `https://calendar.google.com/calendar/render?${g}&dates=${z(e.start)}/${z(e.end)}`,
      whatsapp: `https://wa.me/?text=${encodeURIComponent(text + "\n" + url)}`
    };
  }
  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // Adds events to the person's own calendar: straight into the phone's calendar in the iPhone app, a file elsewhere.
  function saveCalendar(name, list, done) {
    if (!APP) { download(name, icsFor(list), "text/calendar"); return toast(done); }
    APP.send("calendar", { events: list.map(e => ({ title: e.title, place: e.place || "", notes: e.desc || "", start: e.start.getTime() / 1000, end: e.end.getTime() / 1000 })) }).then(r => {
      if (r === "saved") toast("Added to your calendar");
      else if (r === "denied") toast("Allow calendars for Worshiply in your iPhone's Settings first.");
      else if (r === "failed") toast("Couldn't add that to your calendar.");
    }, () => toast("Couldn't open your calendar."));
  }

  // "Add to calendar" and "Share" menus for one event card. `extra` is more HTML placed after the two
  // buttons (e.g. a "Plan my day" link). `part` splits them in two rows: "cal" is only Add to calendar, "rest" is
  // everything else. Wire a list of these up once with bindEventMenus.
  function eventActions(e, extra, part) {
    const l = eventLinks(e), k = e.key, cal = part !== "rest", rest = part !== "cal";
    return `<div class="ev-actions">
      ${cal ? `<button type="button" class="btn sm ghost" data-menu="cal-${k}" aria-expanded="false" aria-controls="cal-${k}">${icon("calendar")} Add to calendar</button>` : ""}
      ${rest ? `<button type="button" class="btn sm ghost" data-menu="share-${k}" aria-expanded="false" aria-controls="share-${k}">${icon("share")} Share</button>
      ${rsvpButton(e)}` : ""}
      ${extra || ""}
      ${cal ? `<div class="pop-menu" id="cal-${k}" role="group" aria-label="Add to calendar" hidden>
        <a href="${esc(l.google)}" target="_blank" rel="noopener">${icon("globe")} Google Calendar</a>
        <button type="button" data-ics="${k}">${icon("calendar")} ${APP ? "My iPhone calendar" : "Apple, Outlook and others (.ics file)"}</button>
      </div>` : ""}
      ${rest ? `<div class="pop-menu" id="share-${k}" role="group" aria-label="Share" hidden>
        <a href="${esc(l.whatsapp)}" target="_blank" rel="noopener">${icon("chat")} WhatsApp</a>
        <button type="button" data-copy="${k}">${icon("link")} Copy link</button>
        ${navigator.share ? `<button type="button" data-share="${k}">${icon("share")} More apps…</button>` : ""}
      </div>` : ""}
    </div>`;
  }
  // "I'm going" / "Volunteer" for events the mosque opened for sign-ups (needs an account; see db.js).
  // mh:rsvps holds this device's signed-in person's sign-ups, as "<event>_<date>" keys.
  function rsvpKey(e) { return `${e.id}_${ymd(e.start)}`; }
  function rsvpButton(e) {
    if (!e.rsvp && !e.volunteer) return "";
    const on = store.get("rsvps", []).includes(rsvpKey(e)), vol = !e.rsvp && e.volunteer;
    const label = on ? (vol ? "Signed up" : "You're going") : (vol ? "Volunteer" : "I'm going");
    return `<button type="button" class="btn sm${on ? "" : " ghost"}" data-rsvp="${e.key}" aria-pressed="${on}">${icon(on ? "check" : vol ? "hand" : "plus")} ${label}</button>`;
  }
  // One menu open at a time; Escape or a click elsewhere closes it.
  function closeMenus(except) {
    document.querySelectorAll(".pop-menu:not([hidden])").forEach(m => {
      if (m === except) return;
      m.hidden = true;
      const b = document.querySelector(`[data-menu="${m.id}"]`); if (b) b.setAttribute("aria-expanded", "false");
    });
  }
  let menuKeysBound = false;
  // find(key) returns the event occurrence for a card's key. Call once per container (it may re-render freely).
  function bindEventMenus(container, find) {
    container.addEventListener("click", evt => {
      const rs = evt.target.closest("[data-rsvp]");
      if (rs) {
        const e = find(rs.dataset.rsvp); if (!e) return;
        if (!store.get("account", null)) { location.href = "account.html?next=" + encodeURIComponent(location.pathname.split("/").pop() + location.search); return; }
        if (!window.MH_DB) return toast("Open the event on the Events page to sign up.");
        rs.disabled = true;
        MH_DB.toggleRsvp(e).then(on => { toast(on ? (e.rsvp ? "See you there!" : "Thank you for volunteering!") : "Removed"); redraw(); },
          err => { rs.disabled = false; toast(err && err.message ? err.message : "Couldn't save that. Check your connection."); });
        return;
      }
      const toggle = evt.target.closest("[data-menu]");
      if (toggle) {
        const menu = document.getElementById(toggle.dataset.menu), open = menu.hidden;
        closeMenus(menu);
        menu.hidden = !open; toggle.setAttribute("aria-expanded", String(open));
        if (open) menu.querySelector("a, button").focus();
        return;
      }
      const b = evt.target.closest(".pop-menu a, .pop-menu button"); if (!b) return;
      const e = find(b.dataset.ics || b.dataset.copy || b.dataset.share);
      closeMenus();
      if (!e) return;   // a plain link (Google Calendar, WhatsApp) opens by itself
      if (b.dataset.ics) saveCalendar(e.id + ".ics", [e], "Calendar file downloaded");
      else if (b.dataset.copy) {
        const url = eventLinks(e).url;
        (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast("Link copied"), () => window.prompt("Copy this link:", url));
      }
      else if (b.dataset.share) { const l = eventLinks(e); navigator.share({ title: e.title, text: l.text, url: l.url }).catch(() => {}); }
    });
    if (menuKeysBound) return;
    menuKeysBound = true;
    document.addEventListener("click", evt => { if (!evt.target.closest(".ev-actions")) closeMenus(); });
    document.addEventListener("keydown", evt => {
      if (evt.key !== "Escape") return;
      const open = document.querySelector(".pop-menu:not([hidden])"); if (!open) return;
      closeMenus(); const b = document.querySelector(`[data-menu="${open.id}"]`); if (b) b.focus();
    });
  }

  /* ---------------- Icons (simple line icons, no emoji) ---------------- */
  const ICONS = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    sparkle: '<path d="M12 3.5l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    chat: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
    pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.4 4 4.5 7.2 4.5c2 0 3.4 1.1 4.8 2.8 1.4-1.7 2.8-2.8 4.8-2.8 3.2 0 5.5 2.9 4.4 6.2C19.5 15.4 12 20 12 20z"/>',
    mosque: '<path d="M12 3c-.6 1.6-4 3.1-4 6.4V12h8V9.4C16 6.1 12.6 4.6 12 3z"/><path d="M4 21v-9h16v9M2.5 21h19M10 21v-3.5a2 2 0 0 1 4 0V21M4 12V8.5M20 12V8.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"/>',
    grad: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-5M21.5 9v5"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8"/>',
    flower: '<circle cx="12" cy="7.5" r="3"/><circle cx="12" cy="16.5" r="3"/><circle cx="7.5" cy="12" r="3"/><circle cx="16.5" cy="12" r="3"/><circle cx="12" cy="12" r="1.2"/>',
    hand: '<path d="M7 12V6a1.5 1.5 0 0 1 3 0v5M10 10.5V4.5a1.5 1.5 0 0 1 3 0v6M13 10.5V5.5a1.5 1.5 0 0 1 3 0v6M16 10.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L4 14.6a1.6 1.6 0 0 1 2.6-1.8L7 13.5"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    phone: '<path d="M5 3.5h3.5l1.5 4.5-2 1.3a11 11 0 0 0 6.7 6.7l1.3-2 4.5 1.5V19a2 2 0 0 1-2 2A17 17 0 0 1 3 5.5a2 2 0 0 1 2-2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
    flask: '<path d="M9.5 3h5M10 3v6L4.8 18.2A1.9 1.9 0 0 0 6.5 21h11a1.9 1.9 0 0 0 1.7-2.8L14 9V3"/><path d="M7.5 15h9"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    car: '<path d="M5 16.5V12l2-5h10l2 5v4.5M3.5 16.5h17M7 19.5v-3M17 19.5v-3"/><circle cx="7.5" cy="13.5" r=".8"/><circle cx="16.5" cy="13.5" r=".8"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    text: '<path d="M4 19 9 5l5 14M5.8 14h6.4M15 19l3-8 3 8M15.9 16.5h4.2"/>',
    menu: '<path d="M4 8h16M4 16h16"/>',
    home: '<path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/>',
    share: '<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    "ios-share": '<path d="M12 3.5v11M8.5 7 12 3.5 15.5 7"/><path d="M9 10H6.5v10.5h11V10H15"/>',   // the iPhone Share button
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.4-3.6 4.4-5.5 8-5.5s6.6 1.9 8 5.5"/>',
    shield: '<path d="M12 3 5 6v5.5c0 4.3 2.9 7.9 7 9.5 4.1-1.6 7-5.2 7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
    mobile: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    more: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
    cart: '<path d="M3 4.5h2.2l2.3 11h10l2.2-8H6.2"/><circle cx="9" cy="19.2" r="1.4"/><circle cx="16.2" cy="19.2" r="1.4"/>',
    medical: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>',
    walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M12.5 8.5 10 14l3.5 2.5L15 21M10 14l-2.5 7M12.5 8.5l-4 2L7.5 13M12.5 8.5l2 3 3 1"/>',
    meal: '<path d="M7 3.5v17M4.5 3.5v4.2a2.5 2.5 0 0 0 5 0V3.5M17 20.5v-7M17 13.5c-2 0-3-1.8-3-4.8s1.4-5.2 3-5.2z"/>',
    bed: '<path d="M3.5 18.5v-12M3.5 15.5h17v3M20.5 15.5v-2.7a3 3 0 0 0-3-3h-7v5.7"/><circle cx="7" cy="11.7" r="1.7"/>',
    print: '<path d="M7 8.5v-5h10v5M7 17H4.5v-6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2V17H17"/><rect x="7" y="14" width="10" height="6.5"/>',
    pencil: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/><path d="m13.8 6.7 3.5 3.5"/>',
    minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4.5 6.5h15M9 6.5v-2h6v2M6.5 6.5l1 14h9l1-14M10.5 10.5v6M13.5 10.5v6"/>',
    chart: '<path d="M4 20.5h16M7 17v-5M12 17V6M17 17v-8"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>',
    download: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>'
  };
  const DIRECTIONAL = { arrow: 1, back: 1 }; // mirrored in right-to-left languages
  function icon(name, cls) {
    return `<svg class="ic${DIRECTIONAL[name] ? " dir" : ""}${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  }

  /* ---------------- Languages ----------------
     Pages are written in English. Each language file (assets/i18n/xx.json) maps English text to its
     translation, so no HTML has to change. Keys may hold {placeholders}, like "{p} in {t}", for text
     that includes a name or number. Anything without a translation simply stays in English.
     Only languages marked ready: true are offered. Mark one ready once assets/i18n/<id>.json exists and a
     fluent speaker has checked it, and add its id to the list in boot.js. */
  const LANGS = [
    { id: "en", name: "English", en: "English", ready: true },
    { id: "ar", name: "العربية", en: "Arabic", rtl: true, font: "Noto+Sans+Arabic:wght@400;500;600;700;800", family: "Noto Sans Arabic" },
    { id: "ur", name: "اردو", en: "Urdu", rtl: true, font: "Noto+Nastaliq+Urdu:wght@400;500;600;700", family: "Noto Nastaliq Urdu" },
    { id: "bn", name: "বাংলা", en: "Bengali", font: "Noto+Sans+Bengali:wght@400;500;600;700;800", family: "Noto Sans Bengali" },
    { id: "tr", name: "Türkçe", en: "Turkish" },
    { id: "fr", name: "Français", en: "French" },
    { id: "es", name: "Español", en: "Spanish" }
  ];
  // A saved choice of a language that isn't ready is kept, and used once that language is ready.
  const READY = LANGS.filter(l => l.ready);
  function deviceLang() {
    const want = (navigator.languages || [navigator.language || "en"]).map(l => String(l).slice(0, 2).toLowerCase());
    return (want.find(l => READY.some(x => x.id === l))) || "en";
  }
  const langOf = () => READY.find(l => l.id === (prefs.lang || deviceLang())) || READY.find(l => l.id === deviceLang()) || LANGS[0];

  let dict = {}, patterns = [], dictLang = "en";
  const seen = new WeakMap();          // node -> { o: English, t: what we wrote }
  const ATTRS = ["placeholder", "aria-label", "title"];
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, svg: 1 };

  function compile(d) {
    return Object.keys(d).filter(k => k.includes("{")).map(k => {
      const names = [];
      const src = k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\\?\{(\w+)\\?\}/g, (_, n) => { names.push(n); return "(.+?)"; });
      return [new RegExp("^" + src + "$"), names, d[k]];
    });
  }
  function t(s) {
    if (dictLang === "en" || !s) return s;
    const key = s.trim();
    if (!key || !/[A-Za-z]/.test(key)) return s;
    let out = dict[key];
    if (out == null) {
      for (const [re, names, tpl] of patterns) {
        const m = key.match(re);
        if (m) { out = tpl.replace(/\{(\w+)\}/g, (_, n) => { const v = m[names.indexOf(n) + 1]; return v == null ? "" : t(v); }); break; }
      }
    }
    if (out == null) { if (window.MH_MISSING) window.MH_MISSING.add(key); return s; }
    return s.replace(key, out);
  }
  function trNode(n) {
    if (n.nodeType === 3) {
      const rec = seen.get(n), o = rec && n.data === rec.t ? rec.o : n.data, v = t(o);
      if (v !== n.data) n.data = v;
      seen.set(n, { o, t: v });
    } else if (n.nodeType === 1) {
      if (SKIP[n.nodeName] || n.translate === false || n.isContentEditable) return;
      let rec = seen.get(n); if (!rec) seen.set(n, rec = {});
      for (const a of ATTRS) {
        const cur = n.getAttribute(a); if (cur == null) continue;
        const o = rec[a] && cur === rec[a].t ? rec[a].o : cur, v = t(o);
        if (v !== cur) n.setAttribute(a, v);
        rec[a] = { o, t: v };
      }
      for (let c = n.firstChild; c; c = c.nextSibling) trNode(c);
    }
  }
  let titleRec = null;
  function translatePage() {
    if (!document.body) return;
    trNode(document.body);
    const cur = document.title, o = titleRec && cur === titleRec.t ? titleRec.o : cur;
    titleRec = { o, t: t(o) }; if (titleRec.t !== cur) document.title = titleRec.t;
  }
  const observer = new MutationObserver(muts => {
    if (dictLang === "en") return;
    for (const m of muts) {
      if (m.type === "characterData") trNode(m.target);
      else if (m.type === "attributes") trNode(m.target);
      else m.addedNodes.forEach(trNode);
    }
  });

  async function applyLang() {
    const L = langOf(), h = document.documentElement;
    h.lang = L.id; h.dir = L.rtl ? "rtl" : "ltr";
    if (L.font && !document.getElementById("mh-font-" + L.id)) {
      const link = document.createElement("link");
      link.id = "mh-font-" + L.id; link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${L.font}&display=swap`;
      document.head.appendChild(link);
    }
    h.style.setProperty("--lang-font", L.family ? `"${L.family}"` : "");
    try {
      if (L.id === "en") { dict = {}; patterns = []; }
      else {
        const res = await fetch(`assets/i18n/${L.id}.json`);
        if (!res.ok) throw new Error(res.status);
        dict = await res.json(); patterns = compile(dict);
      }
      dictLang = L.id;
    } catch (e) { console.warn("Language file missing", L.id, e); dict = {}; patterns = []; dictLang = "en"; }
    translatePage();
    if (document.body) observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    h.classList.remove("mh-translating");
    fitNav();
  }

  function openLangMenu(anchor) {
    const old = document.getElementById("mh-langmenu"); if (old) { old.remove(); return; }
    const cur = langOf().id, m = document.createElement("div");
    m.id = "mh-langmenu"; m.className = "lang-menu"; m.setAttribute("role", "menu");
    m.innerHTML = READY.map(l => `<button type="button" role="menuitemradio" aria-checked="${l.id === cur}" data-l="${l.id}" lang="${l.id}" translate="no"><span>${l.name}</span>${l.id !== "en" ? `<small>${l.en}</small>` : ""}</button>`).join("");
    anchor.after(m);
    m.querySelector('[aria-checked="true"]').focus();
    m.onclick = e => { const b = e.target.closest("[data-l]"); if (!b) return; m.remove(); setPrefs({ lang: b.dataset.l }); };
    setTimeout(() => document.addEventListener("click", function off(e) { if (!m.contains(e.target) && e.target !== anchor) { m.remove(); document.removeEventListener("click", off); } }), 0);
    m.onkeydown = e => { if (e.key === "Escape") { m.remove(); anchor.focus(); } };
  }

  /* ---------------- Page chrome ---------------- */
  const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15" fill="#c8a24a"/><path d="M16 6c-1 2.3-5.5 4.2-5.5 9v9h11v-9c0-4.8-4.5-6.7-5.5-9z" fill="#0a3622"/><rect x="8" y="24" width="16" height="2" rx="1" fill="#0a3622"/><path d="M16 3.5v2.5" stroke="#0a3622" stroke-width="1.4" stroke-linecap="round"/><path d="M17.8 11.2a2.6 2.6 0 1 1-2.2-3.7 2 2 0 1 0 2.2 3.7z" fill="#e2c174"/></svg>`;
  // Top-bar sections. Pages in the same section share a row of tabs under the page title.
  const NAV = [
    { t: "Prayer", ic: "clock", pages: [["prayer.html", "Times"], ["qibla.html", "Qibla"], ["calendar.html", "Calendar"]] },
    { t: "Events", ic: "calendar", pages: [["events.html", "Events"], ["involved.html", "Get involved"]] },
    { t: "AI Planner", ic: "sun", pages: [["planner.html", "AI Planner"]] },
    { t: "Mosques", ic: "pin", pages: [["map.html", "Map"], ["join.html", "Add a mosque"]], also: ["mosque.html", "about.html", "book.html"] },
    { t: "Chat", ic: "chat", pages: [["community.html", "Chat"]] },
    { t: "Donate", ic: "heart", pages: [["donate.html", "Your masjid"], ["support.html", "Our team"]] }
  ];
  // The eight things people come for. The home page and the phone menu both show exactly this list, in this
  // order, with the same words and icons, so someone who has learned one already knows the other.
  const MAIN = [
    ["prayer.html", "clock", "Prayer times"], ["qibla.html", "compass", "Qibla"], ["events.html", "calendar", "Events"], ["planner.html", "sun", "AI Planner"],
    ["map.html", "pin", "Find a mosque"], ["calendar.html", "moon", "Islamic calendar"], ["community.html", "chat", "Chat"], ["donate.html", "heart", "Donate"]
  ];
  // The bar along the bottom of phones. The last button opens the menu.
  const TABS = [["index.html", "home", "Home"], ["prayer.html", "clock", "Prayer"], ["events.html", "calendar", "Events"], ["planner.html", "sun", "AI Planner"]];
  const mainGrid = here => MAIN.map(([h, ic, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ""}><span class="q-ic">${icon(ic)}</span>${t}</a>`).join("");

  let fitNav = () => {};   // set by renderChrome
  // Early-access feedback (the users questionnaire, a Google Form). Linked from the menu and the footer on every page.
  const FEEDBACK = "https://forms.gle/wDNX4bUSS5LfVQRZ8";
  function renderChrome() {
    // Cloudflare shows /prayer.html as /prayer until the saved copy takes over.
    const file = location.pathname.split("/").pop(), here = !file ? "index.html" : file.includes(".") ? file : file + ".html";
    const section = NAV.find(g => g.pages.some(p => p[0] === here) || (g.also || []).includes(here));
    const header = document.createElement("header");
    header.className = "gnav";
    // The app installed on an iPhone has no back button of its own (Android has the system back gesture).
    const iosApp = navigator.standalone === true && here !== "index.html";
    const backBtn = iosApp ? `<button class="icon-btn back-btn" id="mh-back" type="button" aria-label="Back">${icon("back")}</button>` : "";
    if (iosApp) header.classList.add("has-back");
    header.innerHTML = `<div class="wrap">
      ${backBtn}<a class="logo" href="index.html" aria-label="Worshiply home">${LOGO}<span>Worshiply</span></a>
      <nav class="links" id="mh-links" aria-label="Main">${NAV.map(g => `<a href="${g.pages[0][0]}"${g === section ? ' aria-current="page"' : ""}>${icon(g.ic)}${g.t}</a>`).join("")}</nav>
      <div class="tools">
        ${READY.length > 1 ? `<button class="icon-btn lang-btn" id="mh-lang" title="Language" aria-label="Change language" aria-haspopup="menu">${icon("globe")}<span class="lbl" translate="no">${langOf().name}</span></button>` : ""}
        <button class="icon-btn" id="mh-text" title="Text size" aria-label="Change text size">${icon("text")}</button>
        <button class="icon-btn" id="mh-settings" title="My settings" aria-label="Open my settings">${icon("gear")}</button>
        <a class="icon-btn${store.get("account", null) ? " signed-in" : ""}" id="mh-account" href="account.html" title="Account" aria-label="${store.get("account", null) ? "My account" : "Sign in"}"${here === "account.html" ? ' aria-current="page"' : ""}>${icon("user")}</a>
        <button class="icon-btn menu-btn" id="mh-menu" aria-label="Open menu" aria-expanded="false" aria-controls="mh-sheet">${icon("menu")}</button>
      </div></div>`;
    document.body.prepend(header);
    // Phones: a labelled bar at the bottom, within reach of a thumb, and a menu of big icons that opens above it.
    const tabbar = document.createElement("nav");
    tabbar.className = "tabbar"; tabbar.setAttribute("aria-label", "Main");
    const secPage = section ? section.pages[0][0] : here;
    const onTab = TABS.some(([h]) => h === secPage);
    tabbar.innerHTML = TABS.map(([h, ic, t]) => `<a href="${h}"${h === secPage ? ' aria-current="page"' : ""}>${icon(ic)}<span>${t}</span></a>`).join("")
      + `<button type="button" id="mh-more" aria-expanded="false" aria-controls="mh-sheet"${onTab ? "" : ' class="here"'}>${icon("menu")}<span>Menu</span></button>`;
    const sheet = document.createElement("div");
    sheet.className = "menu-sheet"; sheet.id = "mh-sheet"; sheet.hidden = true;
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "Menu"); sheet.tabIndex = -1;
    sheet.innerHTML = `<div class="wrap"><nav class="quick" aria-label="All pages">${mainGrid(here)}</nav>
      <div class="menu-more">
        <button type="button" id="mh-settings2">${icon("gear")}Settings and text size</button>
        <a href="join.html">${icon("mosque")}Add your mosque</a>
        <a href="involved.html">${icon("hand")}Volunteer or get help</a>
        <a href="support.html">${icon("smile")}Support our team</a>
        <a href="${FEEDBACK}" target="_blank" rel="noopener">${icon("mail")}Send feedback</a>
        <a href="admin.html">${icon("shield")}Mosque and team sign-in</a>
      </div></div>`;
    header.after(sheet); document.body.append(tabbar);
    const sub = document.querySelector(".subnav h1");
    if (sub && section && section.pages.length > 1 && section.pages.some(p => p[0] === here)) {
      const tabs = document.createElement("nav");
      tabs.className = "sub-tabs"; tabs.setAttribute("aria-label", section.t);
      tabs.innerHTML = section.pages.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ""}>${t}</a>`).join("");
      sub.after(tabs);
      sub.classList.add("sr-only");
    }
    // On wide screens the menu links sit in the top bar. If they don't fit (larger text, longer
    // translations), switch to the phone menu button instead of letting the bar run off the screen.
    const navWrap = header.querySelector(".wrap"), wide = matchMedia("(min-width:981px)");
    let fitQueued = false;
    fitNav = () => {
      if (fitQueued) return; fitQueued = true;
      requestAnimationFrame(() => {
        fitQueued = false;
        const was = header.classList.contains("compact");
        header.classList.remove("compact");
        const compact = wide.matches && navWrap.scrollWidth > navWrap.clientWidth + 1;
        header.classList.toggle("compact", compact);
        if (compact !== was && !sheet.hidden) setMenu(false);
      });
    };
    fitNav();
    window.addEventListener("resize", fitNav);
    onPrefs(fitNav);
    if (document.fonts) document.fonts.ready.then(fitNav);
    const menuBtns = [header.querySelector("#mh-menu"), tabbar.querySelector("#mh-more")];
    function setMenu(open, refocus) {
      sheet.hidden = !open;
      document.documentElement.classList.toggle("menu-open", open);
      menuBtns.forEach(b => b.setAttribute("aria-expanded", open));
      menuBtns[0].innerHTML = icon(open ? "close" : "menu"); menuBtns[0].setAttribute("aria-label", open ? "Close menu" : "Open menu");
      menuBtns[1].innerHTML = `${icon(open ? "close" : "menu")}<span>${open ? "Close" : "Menu"}</span>`;
      if (open) { sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); }
      else if (refocus) (menuBtns.find(b => b.offsetParent) || menuBtns[1]).focus();
    }
    menuBtns.forEach(b => { b.onclick = () => setMenu(sheet.hidden); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) setMenu(false, true); });
    window.addEventListener("pageshow", e => { if (e.persisted) setMenu(false); });   // back button: don't come back to an open menu
    sheet.querySelector("#mh-settings2").onclick = () => { setMenu(false); openSettings(); };
    header.querySelector("#mh-settings").onclick = () => openSettings();
    if (iosApp) header.querySelector("#mh-back").onclick = () => {
      const fromHere = document.referrer && new URL(document.referrer).origin === location.origin;
      if (fromHere && history.length > 1) history.back(); else location.href = "index.html";
    };
    const langBtn = header.querySelector("#mh-lang");
    if (langBtn) langBtn.onclick = e => openLangMenu(e.currentTarget);
    header.querySelector("#mh-text").onclick = () => {
      const next = { md: "lg", lg: "xl", xl: "md" }[prefs.text] || "lg";
      setPrefs({ text: next });
      toast({ md: "Normal text size", lg: "Large text", xl: "Extra large text" }[next]);
    };

    const foot = document.createElement("footer");
    foot.className = "gfoot";
    foot.innerHTML = `<div class="wrap">
      <div class="cols">
        <div><h2>Pray</h2><a href="prayer.html">Prayer times</a><a href="qibla.html">Qibla</a><a href="calendar.html">Islamic calendar</a></div>
        <div><h2>Community</h2><a href="events.html">Events</a><a href="planner.html">AI Planner</a><a href="community.html">Chat</a><a href="involved.html">Volunteer or get help</a></div>
        <div><h2>Mosques</h2><a href="map.html">Find a mosque</a><a href="join.html">Add your mosque</a><a href="admin.html">Mosque and team sign-in</a></div>
        <div><h2>Worshiply</h2><a href="donate.html">Donate</a><a href="support.html">Support our team</a><a href="${FEEDBACK}" target="_blank" rel="noopener">Send feedback</a><a href="https://github.com/faarisaahmed/mc2">About this project</a></div>
      </div>
      <div class="legal"><span>Worshiply is in early access. Muslim Center of Greater Princeton details come from <a style="display:inline" href="https://themuslimcenter.org">themuslimcenter.org</a>. Confirm times with your mosque.</span><span><a style="display:inline" href="privacy.html">Privacy</a> · <a style="display:inline" href="terms.html">Terms</a> · <a style="display:inline" href="mailto:worshiplygroup@gmail.com">Contact us</a> · Mosque data © OpenStreetMap contributors · Map tiles © Esri</span></div>
    </div>`;
    document.body.appendChild(foot);

    const t = document.createElement("div"); t.className = "toast"; t.id = "mh-toast"; t.setAttribute("role", "status"); document.body.appendChild(t);

    // Static pages write <i data-ic="pin"></i> where an icon belongs.
    document.querySelectorAll("i[data-ic]").forEach(el => { el.outerHTML = icon(el.dataset.ic, el.className); });
  }

  /* ---------------- Install the app ----------------
     Android and desktop Chrome/Edge offer an install prompt (beforeinstallprompt), which can fire on any
     page, so it's kept here. iPhone and iPad have no prompt: people use Share > Add to Home Screen.
     Nothing is sent anywhere; "hide this" is remembered on this device only. */
  let installEvent = null;
  const installViews = [];
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvent = e; installViews.forEach(fn => fn()); });
  window.addEventListener("appinstalled", () => { installEvent = null; installViews.forEach(fn => fn()); });
  const isInstalledApp = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // "prompt" (can show the browser's install dialog), "ios" (show the steps), or "" (nothing to offer).
  function installWay() {
    if (isInstalledApp() || store.get("install-hidden", false)) return "";
    if (installEvent) return "prompt";
    return isIOS() ? "ios" : "";
  }
  // Fills `el` with a small "Get the app" card when installing is possible; hides it otherwise.
  function installCard(el) {
    const draw = () => {
      const way = installWay();
      el.hidden = !way;
      el.innerHTML = !way ? "" : `<div class="install-card">
        <span class="install-ic">${icon("mobile")}</span>
        <p class="install-txt"><strong>Get the Worshiply app</strong>
          <span>${way === "prompt" ? "Prayer times and Qibla on your home screen, even offline."
            : `Tap ${icon("ios-share")}<b>Share</b>, then <b>Add to Home Screen</b>.`}</span></p>
        ${way === "prompt" ? `<button class="btn sm" type="button" data-install>Install</button>` : ""}
        <button class="icon-btn install-x" type="button" data-hide aria-label="Hide this">${icon("close")}</button>
      </div>`;
    };
    el.addEventListener("click", async e => {
      if (e.target.closest("[data-install]") && installEvent) {
        const ev = installEvent; installEvent = null;   // the browser allows one prompt per event
        ev.prompt();
        try { await ev.userChoice; } catch (err) { /* ignore */ }
        draw();
      } else if (e.target.closest("[data-hide]")) { store.set("install-hidden", true); draw(); }
    });
    installViews.push(draw);
    draw();
  }

  /* ---------------- Notifications ----------------
     Adhan reminders run on every page while Worshiply is open (or installed and running in the background).
     Settings live in the Account page: mh:notify (on/off), mh:notify-prayers (which ones), mh:notify-before (minutes). */
  async function showNotification(title, body, tag) {
    const opts = { body, icon: "assets/img/icon-192.png", badge: "assets/img/icon-192.png", tag: tag || "masjidhub" };
    try {
      if (APP) return void new Notification(title, opts);
      // Android Chrome and installed apps only allow notifications through the service worker.
      const reg = "serviceWorker" in navigator && await navigator.serviceWorker.getRegistration();
      if (reg) return await reg.showNotification(title, opts);
      new Notification(title, opts);
    } catch (e) { toast(title); }
  }
  const canNotify = () => "Notification" in window && Notification.permission === "granted";
  const REMIND_WINDOW = 5 * 60000;   // phones slow timers in the background, so allow a few minutes' delay
  function checkReminders() {
    if (APP) return;   // the iPhone app gives reminders to the phone itself (app.js)
    if (!store.get("notify", false) || !canNotify()) return;
    const now = new Date(), t = todayTimes(now), before = store.get("notify-before", 0);
    const which = store.get("notify-prayers", ["fajr", "dhuhr", "asr", "maghrib", "isha"]);
    PRAYERS.filter(p => !p.notPrayer && which.includes(p.id)).forEach(p => {
      const at = t[p.id].getTime() - before * 60000, k = ymd(now) + p.id, diff = now - at;
      // The last reminder is remembered, so reloading the page doesn't repeat it.
      if (diff >= 0 && diff < REMIND_WINDOW && store.get("notify-last", "") !== k) {
        store.set("notify-last", k);
        showNotification(before ? `${p.t} in ${before} minutes` : `It's time for ${p.t}`,
          `${p.t} ${before ? "begins" : "began"} at ${fmtTime(t[p.id])} in ${prefs.loc.name}.`, "masjidhub-adhan");
      }
    });
  }
  setInterval(checkReminders, 20000);

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById("mh-toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
  }

  /* ---------------- Settings: one simple question per screen ---------------- */
  // openSettings()            -> all settings, starting at the first step
  // openSettings(true)        -> first-visit welcome
  // openSettings({step:"loc"}) -> jump straight to one step
  function openSettings(arg) {
    const welcome = arg === true;
    const steps = (welcome ? ["lang", "loc", "school", "age", "interests"] : ["lang", "loc", "school", "age", "interests", "display"])
      .filter(s => s !== "lang" || READY.length > 1);
    let i = Math.max(0, steps.indexOf(arg && arg.step));
    const draft = JSON.parse(JSON.stringify(prefs));
    let searchTimer = null, searchToken = 0;

    const bd = document.createElement("div");
    bd.className = "sheet-backdrop open";
    bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-title"></div>`;
    document.body.appendChild(bd);
    const sheet = bd.querySelector(".sheet");
    const $ = s => sheet.querySelector(s);
    const lastFocus = document.activeElement;

    const choice = (val, on, title, desc, ic) => `<button type="button" class="choice" data-v="${val}" aria-pressed="${on}">
      ${ic ? `<span class="c-ic">${icon(ic)}</span>` : ""}<span><span class="c-t">${title}</span>${desc ? `<span class="c-d">${desc}</span>` : ""}</span>
      <span class="c-check">${icon("check")}</span></button>`;

    const VIEWS = {
      lang: () => `
        <h2 id="sh-title">Choose your language</h2>
        <p class="intro">You can change this any time with the globe button at the top.</p>
        <div class="choices two" id="sh-lang">${READY.map(l => `<button type="button" class="choice" data-v="${l.id}" aria-pressed="${langOf().id === l.id}" lang="${l.id}" translate="no">
          <span><span class="c-t">${l.name}</span>${l.id !== "en" ? `<span class="c-d">${l.en}</span>` : ""}</span><span class="c-check">${icon("check")}</span></button>`).join("")}</div>`,
      loc: () => `
        <h2 id="sh-title">Where do you pray?</h2>
        <p class="intro">This sets your prayer times and shows the mosques closest to you.</p>
        <div class="loc-now" id="sh-locnow">${icon("pin")}<span>Prayer times for <strong id="sh-locname">${esc(draft.loc.name)}</strong></span></div>
        <button class="btn block" type="button" id="sh-gps" style="margin-top:16px">${icon("locate")} Find me automatically</button>
        <p class="hint" style="margin:8px 0 0;text-align:center">Your ${APP ? "iPhone" : "browser"} will ask to share your location. Tap <strong>Allow</strong>.</p>
        <div class="or">or type it in</div>
        <div class="search-box">${icon("search")}<input type="search" id="sh-q" placeholder="City or zip code, like Princeton or 08550" aria-label="Type your city or zip code" autocomplete="off" enterkeyhint="search"></div>
        <p class="hint" id="sh-status" aria-live="polite" style="margin:8px 2px 0;min-height:1.2em"></p>
        <div class="results" id="sh-results"></div>`,
      school: () => `
        <h2 id="sh-title">Which school of thought do you follow?</h2>
        <p class="intro">This only changes the time for Asr prayer.</p>
        <div class="choices" id="sh-asr">
          ${choice("hanafi", draft.asr === "hanafi", "Hanafi", "Asr starts later. Most common among Muslims from South Asia, Turkey, and Central Asia.", "book")}
          ${choice("standard", draft.asr === "standard", "Shafi'i, Maliki, or Hanbali", "Asr starts earlier. Common in the Arab world, Africa, and Southeast Asia.", "book")}
        </div>
        <p class="hint" style="margin:12px 2px 0">Not sure? Keep Hanafi, or ask your mosque. You can change this any time.</p>
        <details class="more"><summary>More options for Fajr and Isha</summary>
          <label class="label" for="sh-method" style="display:block;margin:10px 0 8px">Calculation method</label>
          <select id="sh-method">${Object.entries(METHODS).map(([k, m]) => `<option value="${k}"${k === draft.method ? " selected" : ""}>${m.t}</option>`).join("")}</select>
          <p class="hint" style="margin:8px 0 0">Most mosques in the US and Canada use ISNA. Choose Jafari for Shia timings.</p>
        </details>`,
      age: () => `
        <h2 id="sh-title">How old are you?</h2>
        <p class="intro">So we can show you events made for your age.</p>
        <div class="choices two" id="sh-age">${MH_DATA.ageGroups.map(a => choice(a.id, draft.age === a.id, a.t, a.d)).join("")}</div>
        <div class="label" style="margin:20px 0 8px">Show me events for</div>
        <div class="seg" id="sh-gender"><button type="button" data-v="any">Everyone</button><button type="button" data-v="female">Sisters</button><button type="button" data-v="male">Brothers</button></div>`,
      interests: () => `
        <h2 id="sh-title">What do you enjoy?</h2>
        <p class="intro">Pick as many as you like. We'll show these events first. You can skip this.</p>
        <div class="chips" id="sh-int">${MH_DATA.interests.map(x => `<button type="button" class="chip gold" data-v="${x.id}" aria-pressed="${draft.interests.includes(x.id)}">${icon(x.icon)} ${x.t}</button>`).join("")}</div>`,
      display: () => `
        <h2 id="sh-title">Look and feel</h2>
        <p class="intro">Make Worshiply comfortable to read.</p>
        <div class="label" style="margin-bottom:8px">Light or dark</div>
        <div class="choices" id="sh-theme">
          ${choice("auto", draft.theme === "auto", "Automatic", "Matches your phone or computer, and switches by itself.", "auto")}
          ${choice("light", draft.theme === "light", "Always light", "", "sun")}
          ${choice("dark", draft.theme === "dark", "Always dark", "", "moon")}
        </div>
        <div class="label" style="margin:20px 0 8px">Text size</div>
        <div class="seg" id="sh-text"><button type="button" data-v="md">Normal</button><button type="button" data-v="lg">Large</button><button type="button" data-v="xl">Extra large</button></div>
        <details class="more"><summary>More options</summary>
          <div class="row" style="margin-top:10px">
            <div class="field"><label for="sh-clock">Clock</label><select id="sh-clock"><option value="12">12-hour (5:30 PM)</option><option value="24">24-hour (17:30)</option></select></div>
            <div class="field"><label for="sh-hadj">Hijri date</label><select id="sh-hadj">${[-2, -1, 0, 1, 2].map(v => `<option value="${v}">${v === 0 ? "No change" : (v > 0 ? "+" : "") + v + " day" + (Math.abs(v) === 1 ? "" : "s")}</option>`).join("")}</select></div>
          </div>
          <p class="hint" style="margin:0">Change the Hijri date if your mosque's moon sighting is a day different.</p>
        </details>`
    };

    function render() {
      const step = steps[i], last = i === steps.length - 1;
      sheet.innerHTML = `
        <div class="steps-bar">
          <div style="display:flex;align-items:center;gap:12px"><div class="dots" aria-hidden="true">${steps.map((s, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("")}</div><span class="step-count">Step ${i + 1} of ${steps.length}</span></div>
          <button type="button" class="sheet-close" id="sh-x" aria-label="${welcome ? "Skip setup" : "Close without saving"}">${icon("close")}</button>
        </div>
        ${VIEWS[step]()}
        <div class="actions">
          ${i > 0 ? `<button class="btn ghost" type="button" id="sh-back">${icon("back")} Back</button>` : (welcome ? `<button class="link-btn" type="button" id="sh-skip">Skip for now</button>` : "")}
          <span class="spacer"></span>
          ${!welcome && !last ? `<button class="btn ghost" type="button" id="sh-save2">Save</button>` : ""}
          <button class="btn" type="button" id="sh-next">${last ? `${icon("check")} ${welcome ? "Done" : "Save"}` : `Next ${icon("arrow")}`}</button>
        </div>`;
      wire(step);
      const focusEl = $("#sh-next");
      if (focusEl) setTimeout(() => focusEl.focus({ preventScroll: true }), 30);
      sheet.scrollTop = 0;
    }

    function pressGroup(sel, val) { sheet.querySelectorAll(sel + " [data-v]").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === String(val))); }

    function setLoc(loc) {
      draft.loc = loc;
      $("#sh-locname").textContent = loc.name;
      const n = $("#sh-locnow"); n.classList.remove("flash"); void n.offsetWidth; n.classList.add("flash");
      $("#sh-results").innerHTML = "";
      $("#sh-q").value = "";
      $("#sh-status").innerHTML = `<strong style="color:var(--accent)">Done.</strong> Prayer times are now for ${esc(loc.name)}.`;
    }

    async function runSearch(q) {
      const token = ++searchToken;
      $("#sh-status").textContent = "Searching…";
      try {
        const res = await searchPlace(q);
        if (token !== searchToken || !sheet.isConnected || !$("#sh-results")) return;
        $("#sh-status").textContent = res.length ? "Tap your place:" : "We couldn't find that place. Try adding the state or country, like “Princeton NJ”.";
        $("#sh-results").innerHTML = res.map((r, n) => `<button type="button" class="result" data-n="${n}">${icon("pin")}<span><span class="r-t">${esc(r.name)}</span><span class="r-d">${esc(r.full)}</span></span></button>`).join("");
        sheet.querySelectorAll(".result").forEach(b => b.onclick = () => { const r = res[+b.dataset.n]; setLoc({ lat: r.lat, lng: r.lng, name: r.name, source: "search" }); });
      } catch (e) {
        if (token === searchToken && $("#sh-status")) $("#sh-status").textContent = "Search isn't working right now. Please try “Find me automatically”.";
      }
    }

    function wire(step) {
      if (step === "loc") {
        $("#sh-gps").onclick = async e => {
          const b = e.currentTarget; b.disabled = true; b.innerHTML = `${icon("locate")} Finding you…`;
          try { setLoc(await locate()); } catch (err) { $("#sh-status").textContent = err.message; }
          b.disabled = false; b.innerHTML = `${icon("locate")} Find me automatically`;
        };
        $("#sh-q").oninput = e => {
          clearTimeout(searchTimer);
          const q = e.target.value.trim();
          if (q.length < 2) { $("#sh-results").innerHTML = ""; $("#sh-status").textContent = ""; return; }
          searchTimer = setTimeout(() => runSearch(q), 450);
        };
        $("#sh-q").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(searchTimer); const q = e.target.value.trim(); if (q) runSearch(q); } };
      }
      if (step === "lang") {
        // Switch right away so the rest of setup is already in the chosen language.
        sheet.querySelectorAll("#sh-lang .choice").forEach(b => b.onclick = () => { setPrefs({ lang: b.dataset.v }); draft.lang = b.dataset.v; pressGroup("#sh-lang", b.dataset.v); });
      }
      if (step === "school") {
        sheet.querySelectorAll("#sh-asr .choice").forEach(b => b.onclick = () => { draft.asr = b.dataset.v; pressGroup("#sh-asr", draft.asr); });
        $("#sh-method").onchange = e => { draft.method = e.target.value; };
      }
      if (step === "age") {
        pressGroup("#sh-gender", draft.gender);
        sheet.querySelectorAll("#sh-age .choice").forEach(b => b.onclick = () => { draft.age = draft.age === b.dataset.v ? null : b.dataset.v; pressGroup("#sh-age", draft.age); });
        sheet.querySelectorAll("#sh-gender [data-v]").forEach(b => b.onclick = () => { draft.gender = b.dataset.v; pressGroup("#sh-gender", draft.gender); });
      }
      if (step === "interests") {
        sheet.querySelectorAll("#sh-int .chip").forEach(b => b.onclick = () => {
          const v = b.dataset.v;
          draft.interests = draft.interests.includes(v) ? draft.interests.filter(x => x !== v) : draft.interests.concat(v);
          b.setAttribute("aria-pressed", draft.interests.includes(v));
        });
      }
      if (step === "display") {
        pressGroup("#sh-text", draft.text);
        $("#sh-clock").value = draft.clock; $("#sh-hadj").value = String(draft.hijriAdj);
        sheet.querySelectorAll("#sh-theme .choice").forEach(b => b.onclick = () => { draft.theme = b.dataset.v; pressGroup("#sh-theme", draft.theme); });
        sheet.querySelectorAll("#sh-text [data-v]").forEach(b => b.onclick = () => { draft.text = b.dataset.v; pressGroup("#sh-text", draft.text); });
        $("#sh-clock").onchange = e => { draft.clock = e.target.value; };
        $("#sh-hadj").onchange = e => { draft.hijriAdj = parseInt(e.target.value, 10); };
      }
      $("#sh-x").onclick = cancel;
      if ($("#sh-skip")) $("#sh-skip").onclick = cancel;
      if ($("#sh-back")) $("#sh-back").onclick = () => { i--; render(); };
      if ($("#sh-save2")) $("#sh-save2").onclick = save;
      $("#sh-next").onclick = () => { if (i < steps.length - 1) { i++; render(); } else save(); };
    }

    function close() { bd.remove(); document.removeEventListener("keydown", onKey); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    function cancel() { if (welcome) setPrefs({ onboarded: true }); close(); }
    function save() {
      setPrefs({ loc: draft.loc, asr: draft.asr, method: draft.method, age: draft.age, gender: draft.gender, interests: draft.interests,
        theme: draft.theme, text: draft.text, clock: draft.clock, hijriAdj: draft.hijriAdj, onboarded: true });
      close();
      toast(welcome ? "All set. Worshiply is now personalized for you." : "Saved");
    }
    const onKey = e => { if (e.key === "Escape") cancel(); };
    document.addEventListener("keydown", onKey);
    bd.addEventListener("click", e => { if (e.target === bd) cancel(); });
    render();
  }

  /* ---------------- Public API ---------------- */
  window.MH = {
    get prefs() { return prefs; }, setPrefs, onPrefs, store,
    METHODS, PRAYERS, prayerTimes, todayTimes, nextPrayer, qiblaBearing, KAABA, distanceKm, fmtDistance, compassWord,
    hijri, fmtHijri, HIJRI_MONTHS, ISLAMIC_DAYS, islamicDay, upcomingIslamicDays,
    uiLocale, fmtTime, fmtTimeHtml, tzName, tzNote, fmtDate, fmtCountdown, ymd, parseYmd, esc,
    locate, searchPlace, allMosques, myMosque, mosqueTimes, iqamahAt, hasIqamah, jumuahAt,
    occurrences, timeRange, matchScore, fitsAge, fitsAudience, isVolunteer, ageLabel, audienceLabel, interestName, icsFor, eventLinks, eventActions, bindEventMenus, download, saveCalendar, app: APP,
    openSettings, toast, icon, LOGO, MAIN, mainGrid, installCard, redraw, rsvpKey, showNotification, canNotify, checkReminders
  };

  document.addEventListener("DOMContentLoaded", () => {
    renderChrome(); applyLang();
    if (APP) { const s = document.createElement("script"); s.src = "assets/js/app.js"; document.head.append(s); }
    // Show the page once every DOMContentLoaded handler (this one, then the page's own) has run.
    setTimeout(() => document.documentElement.classList.remove("mh-booting"), 0);
  });

  // Installable app: the service worker (sw.js) saves the site's own files so pages open offline.
  // It stores nothing personal and sends nothing anywhere. Needs http(s); skipped on file://.
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
    // A new version took over (sw.js VERSION changed): this page is still the old saved copy, so reload into the
    // new one. Not if the person has started typing (they'd lose it), and not on the very first visit.
    let typed = false;
    document.addEventListener("input", () => { typed = true; }, { once: true });
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (typed) toast("Worshiply was updated. Reload the page to see what's new.");
        else location.reload();
      }, { once: true });
    }
  }
})();

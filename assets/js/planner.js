/* Worshiply AI Day Planner (demo engine).
   Reads a schedule written in everyday words, places each prayer in the first free
   moment inside its time window, and suggests events that fit the gaps and the
   person's profile. It runs entirely in the browser, so no API key is needed. */
(function () {
  "use strict";
  const M = 60000;
  const TIME = "(\\d{1,2})(?::(\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?";
  const T_OR_WORD = `(?:${TIME}|noon|midnight)`;
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, half: 0.5 };

  function hhmm(day, mins) { const d = new Date(day); d.setHours(0, mins, 0, 0); return d; }   // clock time, so it is right on the days the clocks change
  function minsOf(d) { return d.getHours() * 60 + d.getMinutes(); }

  // Convert one matched time to minutes after midnight, guessing am/pm the way people talk.
  function toMins(h, m, ap, word, hintPm) {
    if (word === "noon") return 720;
    if (word === "midnight") return 1440;
    h = +h; m = +(m || 0);
    if (ap) { const pm = /p/i.test(ap); if (h === 12) h = pm ? 12 : 0; else if (pm) h += 12; }
    else if (h < 12 && (hintPm || h <= 6)) h += 12;
    return h * 60 + m;
  }
  function parseTok(str, hintPm) {
    const s = str.trim().toLowerCase();
    if (s === "noon" || s === "midnight") return { mins: toMins(0, 0, null, s), explicit: true };
    const m = s.match(new RegExp("^" + TIME + "$", "i"));
    if (!m) return null;
    return { mins: toMins(m[1], m[2], m[3], null, hintPm), explicit: !!m[3], h: +m[1], m: +(m[2] || 0), ap: m[3] };
  }

  function cleanLabel(s) {
    s = s.replace(/\b(i\s+have|i've\s+got|i\s+got|i'm\s+at|i\s+am\s+at|i\s+go\s+to|go\s+to|going\s+to|then|and|also|my|from|at|around|by|until|till|til|to|in\s+the|for)\b/gi, " ")
      .replace(/[@\-–]/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/^(the|a)\s+/i, "");
    return s ? s[0].toUpperCase() + s.slice(1) : "";
  }

  // Split free text into activity blocks [{label, start, end, kind}]
  function parseSchedule(text, day, t) {
    const frags = text.split(/\n|,|;|\.(?!\d)|\bthen\b|\band then\b|\band\b(?=\s+(?:\w+\s+){0,4}(?:at|from|\d))/i).map(s => s.trim()).filter(Boolean);
    const blocks = [], notes = [];
    let wake = null, sleep = null, lastStart = null;

    frags.forEach(raw => {
      let f = raw, lower = raw.toLowerCase();
      const hintPm = /\b(evening|night|tonight|after work|after school|dinner|supper|pm)\b/.test(lower);
      let start = null, end = null, dur = null, after = null, before = null;

      const durM = lower.match(/\bfor\s+(\d+(?:\.\d+)?|an?|one|two|three|four|half)\s*(?:an?\s+)?(hours?|hrs?|h|minutes?|mins?|m)\b/);
      if (durM) { const n = NUM[durM[1]] != null ? NUM[durM[1]] : parseFloat(durM[1]); dur = /^h/.test(durM[2]) ? n * 60 : n; f = f.replace(new RegExp(durM[0], "i"), " "); }

      const range = f.match(new RegExp(`(?:from\\s+)?(${T_OR_WORD})\\s*(?:-|–|to|till|until|til)\\s*(${T_OR_WORD})`, "i"));
      if (range) {
        const endTok = parseTok(range[5], hintPm), startTok = parseTok(range[1], hintPm);
        if (startTok && endTok) {
          let s = startTok.mins, e = endTok.mins;
          const both = tok => tok.h == null ? [tok.mins] : [(tok.h % 12) * 60 + tok.m, (tok.h % 12 + 12) * 60 + tok.m];
          // "2-5pm" -> 2pm; "9-5pm" -> 9am: the latest reading of the start that's still before the end.
          // "10 to 6am" has none, so it runs overnight: the evening reading.
          if (!startTok.explicit && endTok.explicit && startTok.h != null) s = both(startTok).filter(x => x < e).pop() ?? both(startTok)[1];
          // "8 to 3" -> 3pm: the first reading of the end that's after the start.
          if (!endTok.explicit && endTok.h != null) e = both(endTok).find(x => x > s) ?? e + 720;
          if (e <= s) e += endTok.explicit ? 1440 : 720;   // "10pm to 6am" ends the next morning
          // People list their day in order, so "work 9-5, class 7 to 9" means 7pm.
          if (!startTok.explicit && startTok.h != null && startTok.h < 12 && lastStart != null && s < lastStart && s + 720 > lastStart) { s += 720; e += 720; }
          start = s; end = e;
          f = f.replace(range[0], " ");
        }
      }
      if (start == null) {
        const at = f.match(new RegExp(`(?:\\bat\\b|@|\\baround\\b|\\bby\\b)\\s*(${T_OR_WORD})`, "i")) || f.match(new RegExp(`(\\b\\d{1,2}(?::\\d{2})?\\s*(?:a\\.?m\\.?|p\\.?m\\.?)|\\b\\d{1,2}:\\d{2}\\b|\\bnoon\\b)`, "i"));
        if (at) { const tok = parseTok(at[1], hintPm); if (tok) {
          start = tok.mins;
          // Same idea for one time: "dinner at 7:30" after a 9-to-5 is the evening.
          if (!tok.explicit && tok.h != null && tok.h < 12 && lastStart != null && start < lastStart && start + 720 > lastStart) start += 720;
          f = f.replace(at[0], " ");
        } }
      }
      const afterM = lower.match(/\bafter\s+(dinner|lunch|breakfast|school|work|class|practice|fajr|dhuhr|zuhr|asr|maghrib|isha)\b/);
      const beforeM = lower.match(/\bbefore\s+(dinner|lunch|school|work|fajr|dhuhr|zuhr|asr|maghrib|isha)\b/);
      if (afterM) { after = afterM[1].replace("zuhr", "dhuhr"); f = f.replace(new RegExp("after\\s+" + afterM[1], "i"), " "); }
      if (beforeM) { before = beforeM[1].replace("zuhr", "dhuhr"); f = f.replace(new RegExp("before\\s+" + beforeM[1], "i"), " "); }

      // Wake / sleep markers. Without am/pm, a wake-up time is in the morning ("wake up at 6" is 6am),
      // and a bedtime is in the evening, or just after midnight for 12 to 4 ("sleep at 1" is 1am).
      const saidAmPm = /\d\s*(?:a\.?m\.?|p\.?m\.?)|\bnoon\b|\bmidnight\b/i.test(lower);
      if (/\b(wake|get up|woke)\b/.test(lower)) { if (start != null) wake = !saidAmPm && start >= 780 ? start - 720 : start; return; }
      if (/\b(sleep|bed|bedtime)\b/.test(lower) && !/\bnap\b/.test(lower)) {
        if (start == null) sleep = 22 * 60 + 30;
        else if (saidAmPm) sleep = start < 300 ? start + 1440 : start;
        else { const h12 = start % 720; sleep = h12 < 300 ? h12 + 1440 : h12 + 720; }
        return;
      }

      // Part-of-day words
      if (start == null && !after && !before) {
        if (/\bmorning\b/.test(lower)) start = 9 * 60;
        else if (/\bafternoon\b/.test(lower)) start = 14 * 60;
        else if (/\bevening\b/.test(lower)) start = 18 * 60 + 30;
        else if (/\b(tonight|night)\b/.test(lower)) start = 20 * 60;
      }
      f = f.replace(/\b(morning|afternoon|evening|tonight|night|today)\b/gi, " ");

      let label = cleanLabel(f);
      const meal = /\bdinner\b/.test(lower) ? "dinner" : /\blunch\b/.test(lower) ? "lunch" : /\bbreakfast\b/.test(lower) ? "breakfast" : null;
      if (!label && meal) label = meal[0].toUpperCase() + meal.slice(1);
      if (!label) label = "Busy";

      if (start == null && !after && !before && meal) {
        if (meal === "dinner") { start = minsOf(t.maghrib) + 15; dur = dur || 45; notes.push({ ic: "info", t: "Dinner placed right after Maghrib." }); }
        if (meal === "lunch") { start = 12 * 60; dur = dur || 30; }
        if (meal === "breakfast") { start = 7 * 60 + 15; dur = dur || 30; }
      }
      if (start != null) lastStart = start;
      blocks.push({ label, start, end, dur, after, before, kind: "busy", raw });
    });

    // Resolve relative blocks ("homework after dinner") now that anchors exist.
    const prayerMins = k => minsOf(t[k]);
    for (let pass = 0; pass < 3; pass++) {
      blocks.forEach(b => {
        if (b.start != null) return;
        if (b.after) {
          const anchor = ["fajr", "dhuhr", "asr", "maghrib", "isha"].includes(b.after) ? { end: prayerMins(b.after) + 15 } : blocks.find(x => x !== b && x.start != null && x.label.toLowerCase().includes(b.after));
          const MEAL_END = { breakfast: 7 * 60 + 45, lunch: 12 * 60 + 30, dinner: prayerMins("maghrib") + 60 };
          if (anchor) b.start = anchor.end != null ? anchor.end : anchor.start + (anchor.dur || 60);
          else if (pass === 2 && MEAL_END[b.after]) b.start = MEAL_END[b.after];
        } else if (b.before) {
          const anchor = ["fajr", "dhuhr", "asr", "maghrib", "isha"].includes(b.before) ? { start: prayerMins(b.before) } : blocks.find(x => x !== b && x.start != null && x.label.toLowerCase().includes(b.before));
          if (anchor) b.start = anchor.start - (b.dur || 60);
        }
      });
    }
    const unplaced = [];
    const out = blocks.filter(b => {
      if (b.start == null) { unplaced.push(b.raw); return false; }
      if (b.end == null) b.end = b.start + (b.dur || 60);
      return true;
    }).map(b => ({ label: b.label, start: hhmm(day, b.start), end: hhmm(day, b.end), kind: "busy", raw: b.raw }));
    if (unplaced.length) notes.push({ ic: "info", t: `I couldn't find a time for: “${unplaced.join("”, “")}”. Try adding a time, like “at 4pm”.` });
    return { blocks: out.sort((a, b) => a.start - b.start), wake: wake != null ? hhmm(day, wake) : null, sleep: sleep != null ? hhmm(day, sleep) : null, notes, unplaced };
  }

  function overlaps(a, b) { return a.start < b.end && b.start < a.end; }

  // Prayer windows: each prayer may be prayed from its adhan until the next boundary.
  function windows(day, t) {
    const next = new Date(day); next.setDate(next.getDate() + 1);
    const tn = MH.todayTimes(next);
    const midnight = new Date(t.maghrib.getTime() + (tn.fajr - t.maghrib) / 2);
    return [
      { id: "fajr", t: "Fajr", start: t.fajr, end: t.sunrise, endLabel: "sunrise" },
      { id: "dhuhr", t: day.getDay() === 5 ? "Dhuhr / Jumu'ah" : "Dhuhr", start: t.dhuhr, end: t.asr, endLabel: "Asr" },
      { id: "asr", t: "Asr", start: t.asr, end: new Date(t.maghrib.getTime() - 10 * M), endLabel: "just before sunset" },
      { id: "maghrib", t: "Maghrib", start: t.maghrib, end: t.isha, endLabel: "Isha" },
      { id: "isha", t: "Isha", start: t.isha, end: midnight, endLabel: "midnight" }
    ];
  }

  /* When the day isn't working: "I'm tired", "too much today", "running late", or a prayer that needs a break.
     Works without the AI. It only suggests: returns { items, bed, tomorrow, lines } for the page to show, or null if
     there's nothing sensible to change. Times are minutes from midnight. Fixed things (work, school, doctor, events)
     are never moved.
       st: { items: [{ id, t, ic, s, d, ev?, p? }], bed, now (-1 if not today), isha, blocked: [ids], fmt(minutes) } */
  const FIXED = /work|shift|school|class|exam|doctor|dentist|hospital|clinic|appointment|meeting|interview|flight|airport/i;
  function adjust(kind, st) {
    const items = st.items.map(i => Object.assign({}, i)), lines = [], tomorrow = [], now = st.now == null ? -1 : st.now;
    const free = i => !i.ev && !FIXED.test(i.t), ahead = i => i.s > now;
    let bed = st.bed;
    if (kind === "pray") {
      items.filter(i => (st.blocked || []).includes(i.id)).forEach(i => { i.p = 1; lines.push(`Take a 10-minute prayer break during ${i.t}`); });
    } else if (kind === "tired") {
      items.filter(i => ahead(i) && free(i) && i.d > 30 && (i.ic === "walk" || i.ic === "cart")).forEach(i => { i.d = 30; lines.push(`Keep ${i.t} to 30 minutes`); });
      if (!items.some(i => ahead(i) && /\b(nap|rest)\b/i.test(i.t))) {
        for (let s = Math.max(780, Math.ceil((now + 1) / 15) * 15); s <= 1110; s += 15) {
          if (items.some(i => i.s < s + 30 && s < i.s + i.d)) continue;
          items.push({ id: "rest" + s, t: "Rest", ic: "moon", s, d: 30, p: 1 }); lines.push(`Rest for 30 minutes at ${st.fmt(s)}`); break;
        }
      }
      // An hour earlier than planned, but always after Isha and after the last thing in the day.
      const last = Math.max(st.isha + 45, ...items.map(i => i.s + i.d)), early = Math.max(Math.ceil(last / 15) * 15, bed != null ? bed - 60 : 1260);
      if (early > now && (bed == null ? early <= 1380 : early < bed)) { bed = early; lines.push(`Go to bed at ${st.fmt(bed)}`); }
    } else if (kind === "less") {
      const rank = i => i.ic === "cart" ? 0 : i.ic === "walk" ? 1 : i.ic === "meal" || i.ic === "moon" ? 9 : 2;
      const x = items.filter(i => ahead(i) && free(i) && rank(i) < 9).sort((a, b) => rank(a) - rank(b) || b.d - a.d)[0];
      if (x) { items.splice(items.indexOf(x), 1); tomorrow.push(x); lines.push(`Move ${x.t} to tomorrow`); }
    } else if (kind === "late") {
      items.filter(i => ahead(i) && free(i)).forEach(i => { i.s = Math.min(1425, i.s + 30); lines.push(`${i.t} at ${st.fmt(i.s)} instead`); });
    }
    return lines.length ? { items, bed, tomorrow, lines } : null;
  }

  // Smart mode (planner.html): Claude has already read the text and returned the person's activities as data
  // (server/assistant.js, planner). Only the schedule comes from it; prayers and events are placed below as usual.
  function fromSmart(ai, day, t) {
    const mins = s => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
    const notes = [], unplaced = (ai.unclear || []).slice();
    const blocks = (ai.activities || []).map(a => {
      let start = a.start ? mins(a.start) : a.after_prayer ? minsOf(t[a.after_prayer]) + 15 : null;
      if (start == null) { unplaced.push(a.label); return null; }
      let end = a.end ? mins(a.end) : start + (a.minutes || 60);
      if (end <= start) end += 1440;
      return { label: a.label, start: hhmm(day, start), end: hhmm(day, end), kind: "busy", raw: a.label, soft: !!a.can_pray_during, est: !!a.estimated };
    }).filter(Boolean);
    if (blocks.some(b => b.est)) notes.push({ ic: "sparkle", t: "Times with ~ are estimates from what you wrote. Add times to make them exact." });
    if (ai.note && !/estimat/i.test(ai.note)) notes.push({ ic: "sparkle", t: ai.note });
    const seen = new Set(blocks.map(b => b.label.toLowerCase()));
    unplaced.splice(0, unplaced.length, ...unplaced.filter(u => { const k = String(u).toLowerCase(); return !seen.has(k) && seen.add(k); }));
    if (unplaced.length) notes.push({ ic: "info", t: `I couldn't find a time for: “${unplaced.join("”, “")}”. Try adding a time, like “at 4pm”.` });
    const sleep = ai.sleep ? mins(ai.sleep) : null;
    return { blocks: blocks.sort((a, b) => a.start - b.start), wake: ai.wake ? hhmm(day, mins(ai.wake)) : null,
      sleep: sleep != null ? hhmm(day, sleep < 300 ? sleep + 1440 : sleep) : null, notes };
  }

  function plan(text, day, opts) {
    opts = opts || {};
    const t = MH.todayTimes(day);
    const parsed = opts.smart ? fromSmart(opts.smart, day, t) : parseSchedule(text, day, t);
    const busy = parsed.blocks.filter(b => !b.soft);   // soft: a break (like lunch) where a prayer can go
    const items = parsed.blocks.map(b => Object.assign({}, b));
    const notes = parsed.notes.slice();
    let fit = 0;
    const missed = [];

    // Congregation times at the visitor's mosque (if it set them), shown next to each prayer.
    const mq = MH.myMosque(), mqName = mq ? mq.short || mq.name : "";
    const congregation = w => {
      if (!mq) return "";
      const ju = w.id === "dhuhr" && day.getDay() === 5 ? MH.jumuahAt(mq, day) : [];
      if (ju.length) return `Jumu'ah at ${mqName} ${ju.map(MH.fmtTime).join(" · ")}`;
      const iq = MH.iqamahAt(mq, w.id, day); return iq ? `iqamah at ${mqName} ${MH.fmtTime(iq)}` : "";
    };
    windows(day, t).forEach(w => {
      const dur = w.id === "dhuhr" && day.getDay() === 5 ? 50 : 10;
      // Waking up after the Fajr adhan but in time to pray: Fajr goes right after waking, not while they're asleep.
      const woke = w.id === "fajr" && parsed.wake && parsed.wake > w.start && parsed.wake.getTime() + dur * M <= w.end.getTime();
      let c = new Date(woke ? parsed.wake : w.start), placed = null, guard = 0;
      while (c.getTime() + dur * M <= w.end.getTime() && guard++ < 50) {
        const slot = { start: c, end: new Date(c.getTime() + dur * M) };
        const clash = busy.filter(b => overlaps(b, slot)).sort((a, b) => b.end - a.end)[0];
        if (!clash) { placed = slot; break; }
        c = new Date(clash.end);
      }
      if (placed) {
        fit++;
        const delayed = Math.round((placed.start - w.start) / M);
        const before = busy.filter(b => b.end <= placed.start && b.end > w.start).pop();
        const brk = parsed.blocks.find(b => b.soft && overlaps(b, placed));
        items.push({ kind: "prayer", label: w.t, start: placed.start, end: placed.end,
          why: woke && +placed.start === +parsed.wake ? `When you wake up. You have until ${w.endLabel} (${MH.fmtTime(w.end)}).` : delayed > 2 ? `${brk ? "During " + brk.label.toLowerCase() : "After " + (before ? before.label.toLowerCase() : "your last activity")}. You have until ${w.endLabel} (${MH.fmtTime(w.end)}).` : "", meta: [delayed > 2 ? "" : `at the adhan, until ${w.endLabel}`, congregation(w)].filter(Boolean).join(" · ") });
        if (w.id === "fajr" && !woke && parsed.wake && parsed.wake > w.start && parsed.wake < w.end) notes.push({ ic: "info", t: `You wake at ${MH.fmtTime(parsed.wake)}. Pray Fajr before sunrise (${MH.fmtTime(t.sunrise)}).` });
        if (w.id === "fajr" && parsed.wake && parsed.wake >= w.end) notes.push({ ic: "alert", t: `You wake at ${MH.fmtTime(parsed.wake)}, but Fajr ends at sunrise (${MH.fmtTime(t.sunrise)}). Set an alarm for ${MH.fmtTime(w.start)}, then you can rest again.` });
        if (w.id === "isha" && parsed.sleep && placed.start > parsed.sleep) notes.push({ ic: "info", t: `Pray Isha before bed. It starts at ${MH.fmtTime(w.start)}.` });
      } else {
        const cover = busy.find(b => overlaps(b, { start: w.start, end: w.end })) || busy[0];
        const mid = new Date(Math.max(w.start, cover.start));
        items.push({ kind: "prayer", conflict: true, label: w.t, start: mid, end: new Date(mid.getTime() + 10 * M),
          why: `During ${cover.label.toLowerCase()} (window ${MH.fmtTime(w.start)} to ${MH.fmtTime(w.end)}). Take a 10-minute break somewhere quiet.` });
        missed.push(w.t);
      }
    });

    // Event suggestions
    const dayStart = new Date(day); dayStart.setHours(0, 0, 0, 0);
    const dayEnd = hhmm(day, 1440);
    const all = MH.occurrences(dayStart, dayEnd);
    // Events the person said "I'm going" or "Volunteer" to (mh:rsvps, kept in sync by db.js) are always in the plan,
    // even if they no longer match the age or interests they picked.
    const mine = new Set(MH.store.get("rsvps", []));
    const isMine = e => mine.has(MH.rsvpKey(e));
    const evs = all.filter(e => !isMine(e) && MH.fitsAudience(e)).map(e => Object.assign(e, { score: MH.matchScore(e) }));
    const taken = items.filter(i => i.kind !== "prayer").slice();
    const going = all.filter(isMine).sort((a, b) => a.start - b.start).map(e => {
      const clash = taken.find(b => overlaps(b, e));
      const said = !e.rsvp && e.volunteer ? "You signed up to volunteer." : "You said you're going.";
      taken.push(e);
      return Object.assign({}, e, { going: true, why: clash ? `${said} Heads up: it overlaps ${clash.label.toLowerCase()}.` : said });
    });
    const picked = [];
    const forced = opts.addKey ? evs.find(e => e.key === opts.addKey) : null;
    if (forced) {
      const clash = taken.find(b => overlaps(b, forced));
      picked.push(Object.assign({}, forced, { why: clash ? `You asked for this. Heads up: it overlaps ${clash.label.toLowerCase()}.` : "You picked this one. It fits your day." }));
      taken.push(forced);
    }
    evs.filter(e => e !== forced && e.score >= 55 && e.start > new Date(Date.now() - 30 * M))
      .sort((a, b) => b.score - a.score)
      .forEach(e => {
        if (picked.length >= 3) return;
        const buffered = { start: new Date(e.start - 20 * M), end: new Date(e.end.getTime() + 20 * M) };
        if (taken.some(b => overlaps(b, buffered))) return;
        if (parsed.sleep && e.end > parsed.sleep) return;
        const likes = (MH.prefs.interests || []).filter(i => e.interests.includes(i)).map(MH.interestName);
        picked.push(Object.assign({}, e, { why: `${likes.length ? "Matches your interest in " + likes.join(" & ") + ". " : ""}${MH.ageLabel(e)}. You're free then, with time to get there.` }));
        taken.push(e);
      });
    // The AI Planner page shows suggestions in their own box, so the person decides what goes in: opts.suggestOnly keeps them out.
    going.concat(opts.suggestOnly ? [] : picked).forEach(e => items.push({ kind: "event", going: !!e.going, label: e.title, start: e.start, end: e.end, why: e.why, key: e.key, place: e.place }));

    items.sort((a, b) => a.start - b.start || (a.kind === "prayer" ? -1 : 1));
    if (parsed.sleep) items.push({ kind: "free", label: "Sleep", start: parsed.sleep, end: parsed.sleep, why: "Rest well. The Prophet ﷺ disliked sleeping before Isha and talking late after it (Sahih al-Bukhari 568)." });

    const summary = [];
    summary.push(fit === 5 ? { ic: "check", t: "All five prayers fit into your day." } : { ic: "alert", t: `${fit} of 5 prayers fit on their own. ${missed.join(" and ")} need${missed.length > 1 ? "" : "s"} a short break (in red below).` });
    if (day.getDay() === 5) summary.push({ ic: "mosque", t: "It's Friday. Jumu'ah replaces Dhuhr, so I set aside 50 minutes for the khutbah and prayer." });
    if (going.length) summary.push({ ic: "check", t: going.length > 1 ? `You're signed up for ${going.length} events this day, so I added them.` : "You're signed up for an event this day, so I added it." });
    if (opts.suggestOnly) { /* shown separately */ }
    else if (picked.length) summary.push({ ic: "sparkle", t: `I found ${picked.length} event${picked.length > 1 ? "s" : ""} that fit your free time${MH.prefs.age || MH.prefs.interests.length ? " and your profile" : ""}.` });
    else summary.push({ ic: "info", t: MH.prefs.age || MH.prefs.interests.length ? "No events fit your free time today. Try another day." : "Tip: tap Personalize to add your age and interests, and I'll suggest events." });
    return { items, notes: summary.concat(notes), times: t, suggestions: picked, fit, missed };
  }

  window.MHPlanner = { plan, parseSchedule, adjust };
})();

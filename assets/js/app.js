/* Only used inside the iPhone app (ios/), where core.js loads it. Hands the phone the next 60 days of prayer times
   and the reminder choices, so the widget and the adhan reminders work while the app is closed.
   Everything stays on the phone. */
(function () {
  const app = window.WorshiplyApp; if (!app || !window.MH) return;
  const ALL = MH.PRAYERS.filter(p => !p.notPrayer).map(p => p.id);

  function sync() {
    const p = MH.prefs, days = [];
    // From yesterday: far from home, the chosen place's day can still be running on the phone's clock.
    for (let i = -1; i < 60; i++) {
      const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i);
      const t = MH.prayerTimes(d, p.loc.lat, p.loc.lng);
      days.push({ date: MH.ymd(d), times: MH.PRAYERS.map(x => t[x.id].getTime() / 1000) });
    }
    app.send("prayers", {
      place: p.loc.name, clock24: p.clock === "24", days,
      reminders: { on: !!MH.store.get("notify", false) && MH.canNotify(), prayers: MH.store.get("notify-prayers", ALL), before: +MH.store.get("notify-before", 0) || 0 }
    }).catch(() => {});
  }
  let timer; const soon = () => { clearTimeout(timer); timer = setTimeout(sync, 150); };

  MH.onPrefs(soon);
  const set = MH.store.set;
  MH.store.set = function (k) { const r = set.apply(this, arguments); if (/^notify/.test(k)) soon(); return r; };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); });
  sync();
})();

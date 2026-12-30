/* Runs before each page inside the iPhone app. It connects the browser features the site already uses
   (notifications, location, compass, printing, vibration, downloads) to the phone, so pages need almost no
   app-only code. Answered by Bridge.swift. The site's own app code is assets/js/app.js. */
(function () {
  const send = (name, data) => window.webkit.messageHandlers.worshiply.postMessage({ name, data: data || {} });
  const define = (obj, key, value) => { try { Object.defineProperty(obj, key, { value, configurable: true, writable: true }); } catch (e) { /* keep the browser's own */ } };
  const app = window.WorshiplyApp = { send, permission: "__PERMISSION__" };

  // The site treats this like the version added to the Home Screen: a back button, and no "get the app" cards.
  define(navigator, "standalone", true);

  // Notifications
  window.Notification = class {
    constructor(title, o) { send("notify", { title, body: (o && o.body) || "", tag: (o && o.tag) || "worshiply" }); }
    static get permission() { return app.permission; }
    static async requestPermission() { return (app.permission = await send("allow-notifications")); }
  };

  // Location: the phone asks once, instead of the app and then the page each asking.
  define(navigator, "geolocation", {
    getCurrentPosition(ok, fail) {
      send("place").then(p => {
        if (p.error) return fail && fail({ code: p.error, message: "" });
        ok({ coords: { latitude: p.lat, longitude: p.lng, accuracy: p.accuracy }, timestamp: Date.now() });
      }, () => fail && fail({ code: 2, message: "" }));
    }
  });

  // Compass: true north from the phone, sent as the event Safari uses.
  if (window.DeviceOrientationEvent) DeviceOrientationEvent.requestPermission = () => send("compass").then(() => "granted");
  app.heading = deg => {
    const e = new Event("deviceorientation");
    e.webkitCompassHeading = deg;
    window.dispatchEvent(e);
  };

  define(navigator, "vibrate", () => { send("buzz"); return true; });
  window.print = () => { send("print"); };

  // "Download" links made by the page (spreadsheets) open the share sheet: Save to Files, Mail and so on.
  document.addEventListener("click", async e => {
    const a = e.target.closest && e.target.closest("a[download][href^='blob:']"); if (!a) return;
    e.preventDefault();
    send("file", { name: a.download, text: await (await fetch(a.href)).text() });
  }, true);

  document.addEventListener("DOMContentLoaded", () => {
    // Lets the bottom bar make room for the iPhone's home line.
    const v = document.querySelector("meta[name=viewport]");
    if (v && !/viewport-fit/.test(v.content)) v.content += ",viewport-fit=cover";
    setTimeout(() => send("ready"), 60);
  });
})();

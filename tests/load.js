// Runs the site's own scripts, unchanged, in Node with a tiny stand-in for the browser.
// Nothing to install: the tests use only what comes with Node 22 or newer.
process.env.TZ = "America/New_York";   // the mosque's own time zone, so results don't depend on the computer
const fs = require("node:fs"), path = require("node:path");
const read = f => fs.readFileSync(path.join(__dirname, "..", "assets", "js", f), "utf8");

// load({ now, prefs, content, files }) -> { MH, MHPlanner, MH_IMPORT, saved }
//   now:   what the scripts see as the current time
//   prefs: settings already saved in the visitor's browser
//   content: mosque details already saved from the database (assets/js/content.js)
//   saved: read back what the scripts stored, e.g. saved("prefs")
function load({ now = "2027-01-13T12:00:00-05:00", prefs, content, files = ["data.js", "core.js"] } = {}) {
  const fixed = new Date(now).getTime();
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(fixed); }
    static now() { return fixed; }
  }
  const disk = new Map(prefs ? [["mh:prefs", JSON.stringify(prefs)]] : []);
  if (content) disk.set("mh:content", JSON.stringify(content));
  const localStorage = { getItem: k => (disk.has(k) ? disk.get(k) : null), setItem: (k, v) => disk.set(k, String(v)), removeItem: k => disk.delete(k) };
  const on = () => {};
  const document = {
    documentElement: { dir: "ltr", lang: "en", classList: { add: on, remove: on, toggle: on }, setAttribute: on, removeAttribute: on },
    addEventListener: on, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: null, title: ""
  };
  const window = { addEventListener: on };
  const env = {
    window, document, localStorage, Date: FakeDate,
    navigator: { language: "en-US", languages: ["en-US"], userAgent: "node" },
    location: { href: "https://example.org/index.html", protocol: "https:", pathname: "/index.html", search: "", hash: "" },
    setInterval: () => 0,   // the reminder timer would keep Node running forever
    matchMedia: () => ({ matches: false, addEventListener: on }),
    MutationObserver: class { observe() {} disconnect() {} }
  };
  for (const f of files) {
    // In a browser, window.MH is also plain MH, so pass along whatever earlier scripts added.
    const scope = { ...env, MH_DATA: window.MH_DATA, MH: window.MH };
    new Function(...Object.keys(scope), `${read(f)}\n//# sourceURL=${f}`)(...Object.values(scope));
  }
  return { ...window, saved: k => JSON.parse(localStorage.getItem("mh:" + k)) };
}

const pad = n => String(n).padStart(2, "0");
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
module.exports = { load, hm };

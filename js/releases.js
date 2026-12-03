/* Release logic for the download page: pure functions, no DOM.
 * Loaded by download.html as a plain script (window.ApexReleases) and by
 * tests/site/releases.test.mjs through require().
 * Asset names follow tools/release_clients.sh: ApexNull-<version>-<platform>.zip */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ApexReleases = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var REPO = "princemanjee/ApexNull";
  var API_URL = "https://api.github.com/repos/" + REPO + "/releases?per_page=100";
  var RELEASES_URL = "https://github.com/" + REPO + "/releases";
  var PLATFORMS = ["windows", "macos", "linux"];
  var LABELS = { windows: "Windows", macos: "macOS", linux: "Linux" };
  var ALIASES = {
    windows: "windows", win: "windows", win64: "windows", "windows-x86_64": "windows",
    macos: "macos", mac: "macos", osx: "macos", darwin: "macos", "macos-universal": "macos",
    linux: "linux", "linux-x86_64": "linux", x11: "linux"
  };
  var ASSET_RE = /^ApexNull-(.+)\.zip$/i;

  /* "v1.2.3-beta.1" -> {major,minor,patch,pre:["beta",1]}; null when not semver-like. */
  function parseVersion(text) {
    var m = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(String(text || "").trim());
    if (!m) return null;
    var pre = m[4] ? m[4].split(".").map(function (p) { return /^\d+$/.test(p) ? Number(p) : p; }) : [];
    return { major: Number(m[1]), minor: Number(m[2] || 0), patch: Number(m[3] || 0), pre: pre };
  }

  /* Semantic version order: negative when a < b. Pre-releases sort below their release.
   * Text that is not a version sorts below every version. */
  function compareVersions(a, b) {
    var x = parseVersion(a), y = parseVersion(b);
    if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
    var keys = ["major", "minor", "patch"];
    for (var i = 0; i < keys.length; i++) {
      if (x[keys[i]] !== y[keys[i]]) return x[keys[i]] - y[keys[i]];
    }
    if (!x.pre.length || !y.pre.length) return (x.pre.length ? -1 : 0) - (y.pre.length ? -1 : 0);
    for (var j = 0; j < Math.max(x.pre.length, y.pre.length); j++) {
      if (j >= x.pre.length) return -1;
      if (j >= y.pre.length) return 1;
      var p = x.pre[j], q = y.pre[j];
      if (p === q) continue;
      var pn = typeof p === "number", qn = typeof q === "number";
      if (pn && qn) return p - q;
      if (pn !== qn) return pn ? -1 : 1;
      return p < q ? -1 : 1;
    }
    return 0;
  }

  function platformOf(name) {
    var m = ASSET_RE.exec(name || "");
    if (!m) return null;
    var rest = m[1].toLowerCase();
    var keys = Object.keys(ALIASES).sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (rest.length > k.length + 1 && rest.slice(-(k.length + 1)) === "-" + k) return ALIASES[k];
    }
    return null;
  }

  /* GitHub release JSON -> [{version, tag, name, url, date, prerelease, assets:{platform:{name,url,size}}}]
   * newest first. Drafts and releases without a client zip are left out. */
  function normalizeReleases(json) {
    if (!Array.isArray(json)) return [];
    var out = [];
    json.forEach(function (r) {
      if (!r || r.draft) return;
      var assets = {};
      (r.assets || []).forEach(function (a) {
        var p = platformOf(a.name);
        if (p && !assets[p]) assets[p] = { name: a.name, url: a.browser_download_url, size: a.size || 0 };
      });
      if (!Object.keys(assets).length) return;
      var tag = String(r.tag_name || r.name || "");
      out.push({
        version: tag.replace(/^v/i, ""), tag: tag, name: r.name || tag, url: r.html_url || RELEASES_URL,
        date: r.published_at || r.created_at || "", prerelease: !!r.prerelease, assets: assets
      });
    });
    out.sort(function (a, b) { return compareVersions(b.version, a.version); });
    return out;
  }

  /* Visitor's system from navigator-like fields: "windows", "macos", "linux", or null
   * (phones, tablets, ChromeOS, unknown). */
  function detectPlatform(nav) {
    nav = nav || {};
    var hint = nav.userAgentData && nav.userAgentData.platform ? String(nav.userAgentData.platform) : "";
    var ua = String(nav.userAgent || "");
    var plat = String(nav.platform || "");
    var all = (hint + " " + plat + " " + ua).toLowerCase();
    if (/android|iphone|ipad|ipod|cros/.test(all)) return null;
    if (/macintosh|mac os x/.test(ua.toLowerCase()) && nav.maxTouchPoints > 1) return null; // iPadOS
    if (/win/.test(hint.toLowerCase()) || /^win/.test(plat.toLowerCase()) || /windows/.test(ua.toLowerCase())) return "windows";
    if (/mac/.test(hint.toLowerCase()) || /^mac/.test(plat.toLowerCase()) || /mac os x|macintosh/.test(ua.toLowerCase())) return "macos";
    if (/linux/.test(all) || /x11/.test(ua.toLowerCase())) return "linux";
    return null;
  }

  /* The big button: the newest stable release with an asset for the platform (newest
   * pre-release only when no stable one has it). Null when nothing matches. */
  function pickDefault(releases, platform) {
    if (!platform) return null;
    var stable = releases.filter(function (r) { return !r.prerelease && r.assets[platform]; });
    var any = releases.filter(function (r) { return r.assets[platform]; });
    var r = stable[0] || any[0];
    return r ? { release: r, platform: platform, asset: r.assets[platform] } : null;
  }

  /* Every version and platform, for the drop-down, newest first. */
  function allChoices(releases) {
    var out = [];
    releases.forEach(function (r) {
      PLATFORMS.forEach(function (p) {
        if (r.assets[p]) out.push({ release: r, platform: p, asset: r.assets[p],
          label: "v" + r.version + " – " + LABELS[p] + (r.prerelease ? " (pre-release)" : "") });
      });
    });
    return out;
  }

  function formatSize(bytes) {
    if (!bytes) return "";
    var mb = bytes / (1024 * 1024);
    return mb >= 10 ? Math.round(mb) + " MB" : mb.toFixed(1) + " MB";
  }

  /* fetch the releases and build the page model. Any failure gives {ok:false} so the page
   * shows the link to the GitHub releases page instead. */
  function load(fetchFn, nav) {
    return Promise.resolve()
      .then(function () { return fetchFn(API_URL, { headers: { Accept: "application/vnd.github+json" } }); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error("GitHub API status " + (res ? res.status : "none"));
        return res.json();
      })
      .then(function (json) {
        var releases = normalizeReleases(json);
        if (!releases.length) return { ok: false, reason: "no releases", releasesUrl: RELEASES_URL };
        var platform = detectPlatform(nav);
        return { ok: true, platform: platform, releases: releases, primary: pickDefault(releases, platform),
          choices: allChoices(releases), releasesUrl: RELEASES_URL };
      })
      .catch(function (err) { return { ok: false, reason: String(err && err.message || err), releasesUrl: RELEASES_URL }; });
  }

  return { API_URL: API_URL, RELEASES_URL: RELEASES_URL, LABELS: LABELS, PLATFORMS: PLATFORMS,
    parseVersion: parseVersion, compareVersions: compareVersions, platformOf: platformOf,
    normalizeReleases: normalizeReleases, detectPlatform: detectPlatform, pickDefault: pickDefault,
    allChoices: allChoices, formatSize: formatSize, load: load };
});

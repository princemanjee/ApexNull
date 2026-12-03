/* Download page: fills the big button and the drop-down from window.ApexReleases. */
(function () {
  "use strict";
  var R = window.ApexReleases;
  var $ = function (id) { return document.getElementById(id); };

  function fallback(page) {
    if (page && page.reason === "no releases") {
      $("dl-fallback-text").textContent = "No desktop builds are published yet. Watch the GitHub releases page, or play in the browser now.";
    }
    $("dl-status").hidden = true;
    $("dl-primary").hidden = true;
    $("dl-other").hidden = true;
    $("dl-fallback").hidden = false;
  }

  function render(page) {
    if (!page.ok) return fallback(page);
    var status = $("dl-status");
    if (page.primary) {
      var p = page.primary;
      $("dl-button").href = p.asset.url;
      $("dl-button").textContent = "Download for " + R.LABELS[p.platform];
      $("dl-meta").textContent = "v" + p.release.version + " · " + p.asset.name +
        (p.asset.size ? " · " + R.formatSize(p.asset.size) : "") + (p.release.prerelease ? " · pre-release" : "");
      $("dl-primary").hidden = false;
      status.hidden = true;
      if (p.platform === "macos") {
        var g = $("gatekeeper");
        if (g) g.parentNode.insertBefore(g, g.parentNode.firstElementChild);
      }
    } else {
      status.textContent = page.platform
        ? "No " + R.LABELS[page.platform] + " build in the releases yet. Pick another one below."
        : "Pick your system below. On a phone or tablet, play in the browser instead.";
    }
    var sel = $("dl-select");
    sel.innerHTML = "";
    var firstStable = 0;
    for (var k = 0; k < page.choices.length; k++) { if (!page.choices[k].release.prerelease) { firstStable = k; break; } }
    page.choices.forEach(function (c, i) {
      var o = document.createElement("option");
      o.value = c.asset.url;
      o.textContent = c.label + (c.asset.size ? " (" + R.formatSize(c.asset.size) + ")" : "");
      if (page.primary && c.asset.url === page.primary.asset.url) o.selected = true;
      else if (!page.primary && i === firstStable) o.selected = true;
      sel.appendChild(o);
    });
    var go = $("dl-select-go");
    var sync = function () { go.href = sel.value; };
    sel.addEventListener("change", sync);
    sync();
    $("dl-other").hidden = false;
  }

  if (!R || !window.fetch) return fallback();
  R.load(window.fetch.bind(window), navigator).then(render, function () { fallback(); });
})();

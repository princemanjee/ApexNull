/* Shared page behaviour: mobile menu, hero video play/pause, screenshot lightbox. */
(function () {
  "use strict";

  var toggle = document.querySelector(".menu-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // Hero video: autoplay only when the visitor has not asked for reduced motion.
  var hero = document.querySelector(".hero video");
  var heroBtn = document.querySelector(".video-toggle");
  if (hero) {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var setLabel = function () {
      if (!heroBtn) return;
      heroBtn.textContent = hero.paused ? "Play background video" : "Pause background video";
      heroBtn.setAttribute("aria-pressed", hero.paused ? "false" : "true");
    };
    if (!reduce) {
      var p = hero.play();
      if (p && p.catch) p.catch(function () { setLabel(); });
    }
    hero.addEventListener("play", setLabel);
    hero.addEventListener("pause", setLabel);
    if (heroBtn) heroBtn.addEventListener("click", function () { if (hero.paused) hero.play(); else hero.pause(); });
    setLabel();
  }

  // Lightbox for the gallery.
  var buttons = Array.prototype.slice.call(document.querySelectorAll(".gallery button"));
  var box = document.querySelector(".lightbox");
  if (!buttons.length || !box) return;
  var img = box.querySelector("img");
  var cap = box.querySelector("figcaption");
  var index = 0, opener = null;
  function show(i) {
    index = (i + buttons.length) % buttons.length;
    var b = buttons[index], thumb = b.querySelector("img");
    img.src = b.getAttribute("data-full");
    img.alt = thumb.alt;
    cap.textContent = thumb.alt + " (" + (index + 1) + " of " + buttons.length + ")";
  }
  function open(i) {
    opener = document.activeElement;
    show(i);
    box.classList.add("open");
    box.setAttribute("aria-hidden", "false");
    box.querySelector(".close").focus();
  }
  function close() {
    box.classList.remove("open");
    box.setAttribute("aria-hidden", "true");
    if (opener) opener.focus();
  }
  buttons.forEach(function (b, i) { b.addEventListener("click", function () { open(i); }); });
  box.querySelector(".close").addEventListener("click", close);
  box.querySelector(".prev").addEventListener("click", function () { show(index - 1); });
  box.querySelector(".next").addEventListener("click", function () { show(index + 1); });
  box.addEventListener("click", function (e) { if (e.target === box) close(); });
  document.addEventListener("keydown", function (e) {
    if (!box.classList.contains("open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") show(index - 1);
    else if (e.key === "ArrowRight") show(index + 1);
    else if (e.key === "Tab") {
      // keep focus inside the dialog
      var f = Array.prototype.slice.call(box.querySelectorAll("button"));
      var at = f.indexOf(document.activeElement);
      if (e.shiftKey && at <= 0) { f[f.length - 1].focus(); e.preventDefault(); }
      else if (!e.shiftKey && at === f.length - 1) { f[0].focus(); e.preventDefault(); }
    }
  });
})();

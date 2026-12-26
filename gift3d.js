/* =========================================================
   SCENE 1.5 — 3D GIFT (Happy Birthday Saloma)
   - three.js is loaded only when this scene is first shown,
     so the intro scene stays fast.
   - If three.js or WebGL fails, the scene falls back to a plain
     title + Continue button, so the flow never gets stuck.
   - No music here: the site's background song keeps playing.
   Exposes: window.Gift3D.start() / window.Gift3D.stop()
   ========================================================= */
(function(){
  "use strict";

  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  var TITLE_LINES = ["Happy Birthday", "Saloma"];

  var sceneEl, titleEl, hintEl, continueEl;
  var decorBuilt = false, titleBuilt = false;
  var loading = false, built = false, failed = false;
  var renderer, clock, loop = null;
  var openedAt = null, continueShown = false;

  /* ---------- helpers ---------- */
  function $(id){ return document.getElementById(id); }
  function clamp(v){ return Math.min(Math.max(v, 0), 1); }
  function easeBack(t){ return 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); }

  function grabElements(){
    sceneEl = $("gift3d-scene");
    titleEl = $("g3Title");
    hintEl = $("g3Hint");
    continueEl = $("g3Continue");
    return !!(sceneEl && titleEl && hintEl && continueEl);
  }

  /* ---------- decor: flying hearts + running cats (plain DOM) ---------- */
  function buildDecor(){
    if (decorBuilt) return;
    decorBuilt = true;

    for (var i = 0; i < 24; i++){
      var h = document.createElement("div");
      h.className = "g3-heart";
      h.textContent = "\u2665";
      h.style.left = Math.random() * 100 + "%";
      h.style.fontSize = 14 + Math.random() * 24 + "px";
      h.style.color = ["#ff5c8a", "#ff8fb0", "#ffc2d4", "#ff3b5c"][i % 4];
      var sec = 6 + Math.random() * 6;
      h.style.animationDuration = sec + "s";
      h.style.animationDelay = -Math.random() * sec + "s";
      sceneEl.appendChild(h);
    }

    [["#ffb45e", 7, 0], ["#ffffff", 9, -3], ["#b9b3c9", 8, -6],
     ["#ffffff", 8, -1, true], ["#ffb45e", 10, -5, true], ["#b9b3c9", 9, -8, true]
    ].forEach(function(c){
      var color = c[0], isTop = c[3];
      var cat = document.createElement("div");
      cat.className = isTop ? "g3-cat top" : "g3-cat";
      cat.style.animationDuration = c[1] + "s";
      cat.style.animationDelay = c[2] + "s";
      function leg(x, cls){
        return '<rect class="g3-leg ' + cls + '" x="' + x + '" y="56" width="9" height="20" rx="4" fill="' + color + '"/>';
      }
      cat.innerHTML =
        '<svg viewBox="0 0 120 80" aria-hidden="true">' +
        '<path d="M24 46 Q2 40 10 14" fill="none" stroke="' + color + '" stroke-width="9" stroke-linecap="round"/>' +
        leg(28, "a") + leg(42, "b") + leg(62, "a") + leg(76, "b") +
        '<ellipse cx="55" cy="50" rx="36" ry="18" fill="' + color + '"/>' +
        '<path d="M70 28 L72 4 L88 18 L96 18 L111 4 L112 30Z" fill="' + color + '"/>' +
        '<circle cx="91" cy="35" r="22" fill="' + color + '"/>' +
        '<g fill="#2a1520"><circle cx="85" cy="32" r="4"/><circle cx="102" cy="32" r="4"/></g>' +
        '<g fill="#ff8fb0"><circle cx="80" cy="42" r="4"/><circle cx="107" cy="42" r="4"/><path d="M91 39h6l-3 4z"/></g>' +
        '</svg>';
      sceneEl.appendChild(cat);
    });
  }

  /* ---------- title letters ---------- */
  function buildTitle(){
    if (titleBuilt) return;
    titleBuilt = true;
    TITLE_LINES.forEach(function(line, w){
      if (w) titleEl.appendChild(document.createElement("br"));
      Array.prototype.forEach.call(line, function(ch){
        var s = document.createElement("span");
        s.textContent = ch;
        s.style.transitionDelay = titleEl.querySelectorAll("span").length * 0.08 + "s";
        titleEl.appendChild(s);
      });
    });
  }

  /* ---------- fallback: no three.js / no WebGL ---------- */
  function showFallback(){
    failed = true;
    hintEl.classList.add("hide");
    titleEl.classList.add("show");
    continueEl.classList.add("show");
  }

  /* ---------- load three.js on demand ---------- */
  function loadThree(onReady){
    if (window.THREE){ onReady(); return; }
    if (loading) return;
    loading = true;
    var s = document.createElement("script");
    s.src = THREE_URL;
    s.onload = function(){ loading = false; onReady(); };
    s.onerror = function(){ loading = false; showFallback(); };
    document.head.appendChild(s);
  }

  /* ---------- the 3D scene ---------- */
  function build(){
    var THREE = window.THREE;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
    renderer = new THREE.WebGLRenderer({ alpha: true });
    renderer.domElement.className = "g3-canvas";
    renderer.domElement.setAttribute("aria-label", "Tap the gift to open it");
    sceneEl.insertBefore(renderer.domElement, sceneEl.firstChild);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x552233, .85));
    var sun = new THREE.DirectionalLight(0xffffff, .55);
    sun.position.set(3, 6, 5);
    scene.add(sun);

    function mat(color, extra){
      return new THREE.MeshLambertMaterial(Object.assign({ color: color, side: THREE.DoubleSide }, extra));
    }
    function add(parent, geo, material, x, y, z){
      var m = new THREE.Mesh(geo, material);
      m.position.set(x || 0, y || 0, z || 0);
      parent.add(m);
      return m;
    }

    var world = new THREE.Group();
    scene.add(world);

    /* blue dotted paper */
    var c = document.createElement("canvas");
    c.width = c.height = 256;
    var g = c.getContext("2d");
    g.fillStyle = "#1f45b5"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#dfe8ff";
    for (var y = 0; y < 6; y++) for (var x = 0; x < 6; x++){
      g.beginPath(); g.arc(x * 44 + (y % 2) * 22 + 8, y * 44 + 18, 5, 0, 7); g.fill();
    }
    var paper = mat(0xffffff, { map: new THREE.CanvasTexture(c) });
    var white = mat(0xf4f1ff);

    /* snow base */
    add(world, new THREE.CylinderGeometry(2.7, 2.9, .3, 40), mat(0xe8e6f2), 0, -.15, 0).scale.set(1.3, 1, 1.3);

    /* box: 4 walls, open top */
    var boxG = new THREE.Group();
    boxG.scale.setScalar(1.6);
    world.add(boxG);
    var wall = new THREE.BoxGeometry(2.4, 1.8, .1);
    var ribbonV = new THREE.BoxGeometry(.34, 1.8, .04);
    for (var i = 0; i < 4; i++){
      var side = new THREE.Group();
      side.rotation.y = i * Math.PI / 2;
      add(side, wall, paper, 0, .9, 1.15);
      add(side, ribbonV, white, 0, .9, 1.22);
      boxG.add(side);
    }

    /* lid + bow, hinged on the right edge */
    var hinge = new THREE.Group();
    hinge.position.set(1.3, 1.8, 0);
    boxG.add(hinge);
    var lid = new THREE.Group();
    lid.position.x = -1.3;
    hinge.add(lid);
    add(lid, new THREE.BoxGeometry(2.6, .45, 2.6), paper, 0, .15, 0);
    add(lid, new THREE.BoxGeometry(.36, .47, 2.63), white, 0, .16, 0);
    add(lid, new THREE.BoxGeometry(2.63, .47, .36), white, 0, .16, 0);
    for (var b = 0; b < 6; b++){
      var loopG = new THREE.Group();
      loopG.rotation.y = b * Math.PI / 3;
      var l = add(loopG, new THREE.TorusGeometry(.3, .09, 8, 20), white, .32, .6, 0);
      l.rotation.x = .5; l.scale.y = .65;
      lid.add(loopG);
    }

    /* bouquet */
    var bouquet = new THREE.Group();
    bouquet.position.y = .5;
    bouquet.scale.setScalar(.001);
    world.add(bouquet);

    var ball = new THREE.SphereGeometry(1, 16, 12);
    function orb(parent, color, r, x, y, z){
      add(parent, ball, mat(color), x, y, z).scale.setScalar(r);
    }
    function poinsettia(){
      var f = new THREE.Group(), red = mat(0xe3202c, { emissive: 0x330000 });
      [[7, .65], [6, .45]].forEach(function(t, tier){
        var n = t[0], len = t[1];
        for (var k = 0; k < n; k++){
          var arm = new THREE.Group();
          arm.rotation.z = (k + tier * .5) / n * Math.PI * 2;
          add(arm, ball, red, 0, len * .55, tier * .1).scale.set(len * .27, len * .6, .04);
          f.add(arm);
        }
      });
      for (var k2 = 0; k2 < 6; k2++) orb(f, 0xffcc33, .07, Math.cos(k2) * .1, Math.sin(k2) * .1, .2);
      return f;
    }
    function rose(){
      var f = new THREE.Group(), cream = mat(0xf7ead9, { emissive: 0x221a14 });
      for (var i2 = 0; i2 < 5; i2++){
        var r = .46 - i2 * .075;
        var cup = add(f, new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 1.7, Math.PI * .4, Math.PI * .6), cream);
        cup.rotation.set(Math.PI / 2, i2 * 1.9, 0, "XYZ");
        cup.position.z = i2 * .05;
      }
      return f;
    }
    [[poinsettia, 0, 3.5, .9], [poinsettia, -1.15, 2.7, .55], [poinsettia, .2, 4.25, .2], [poinsettia, 1.1, 3.9, .1],
     [rose, -.7, 3.5, .65], [rose, -.25, 2.45, 1], [rose, .65, 2.65, .8],
     [poinsettia, -1.6, 3.5, .3], [poinsettia, .9, 2.2, .9], [poinsettia, -.9, 4.4, .1], [poinsettia, 1.7, 3.2, .2],
     [rose, .5, 3.3, .8], [rose, -1.2, 1.95, .85], [rose, .8, 4.6, 0], [rose, -.2, 4.9, -.1], [rose, 1.6, 2.4, .5]
    ].forEach(function(d){
      var f = d[0]();
      f.position.set(d[1], d[2], d[3]);
      f.rotation.set(-(d[2] - 3) * .35, d[1] * .4, 0);
      bouquet.add(f);
    });
    orb(bouquet, 0xffc84a, .25, 1.2, 2.8, .7);
    orb(bouquet, 0xfff1d6, .2, .95, 3.45, .7);
    orb(bouquet, 0xfff1d6, .18, -.35, 3.0, 1.15);

    /* pine branches */
    var needle = new THREE.ConeGeometry(.05, .34, 5);
    var greens = [mat(0x2f8f5b), mat(0x74bd8a)];
    var up = new THREE.Vector3(0, 1, 0);
    for (var bi = 0; bi < 17; bi++){
      var a = -1.45 + bi * .18;
      var len2 = 2.8 + (bi % 3) * .25;
      var dir = new THREE.Vector3(Math.sin(a), Math.cos(a), (bi % 2) * .2 - .15).normalize();
      var branch = new THREE.Group();
      branch.position.y = 1.2;
      branch.quaternion.setFromUnitVectors(up, dir);
      for (var j = 0; j < 20; j++){
        var n2 = add(branch, needle, greens[bi % 2], 0, .5 + j / 20 * len2, 0);
        n2.rotation.set(Math.cos(j * 2.4) * 1.1, 0, Math.sin(j * 2.4) * 1.1);
      }
      bouquet.add(branch);
    }

    /* snow + sparkles */
    function dots(n, color, size, spread){
      var p = [];
      for (var q = 0; q < n * 3; q++) p.push((Math.random() - .5) * spread);
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: color, size: size, transparent: true }));
      scene.add(pts);
      return pts;
    }
    var snow = dots(500, 0xffffff, .06, 18);
    var spark = dots(250, 0xffd27a, .09, 6);
    spark.position.y = 3;
    spark.material.opacity = 0;

    /* sizing */
    function resize(){
      var w = sceneEl.clientWidth || window.innerWidth;
      var h = sceneEl.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.position.set(0, 5, Math.max(12.5, 10.5 / camera.aspect));
      camera.lookAt(0, 3.2, 0);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(.6);          // lower = more pixel-art look
      renderer.setSize(w, h, false);
    }
    window.addEventListener("resize", resize);
    resize();

    /* tap the gift -> it opens (one way) */
    clock = new THREE.Clock();
    renderer.domElement.addEventListener("click", function(){
      if (openedAt !== null) return;
      openedAt = clock.getElapsedTime();
      hintEl.classList.add("hide");
    });

    /* per-frame animation */
    loop = function(){
      var t = clock.getElapsedTime();
      var s = openedAt === null ? -1 : t - openedAt;
      var shake = s >= 0 && s < .8;               // 1) box shakes
      var lidT = clamp((s - .8) / .9);            // 2) lid flies open
      var flowerT = clamp((s - 1.3) / 1.6);       // 3) flowers rise

      world.rotation.z = shake ? Math.sin(s * 45) * .05 : 0;
      world.rotation.y = Math.sin(t * .6) * .3;
      hinge.position.x = 1.3 + lidT * .7;
      hinge.position.y = 1.8 + Math.sin(lidT * Math.PI) * 1.5 - lidT * .4;
      hinge.rotation.z = -lidT * 1.9;
      bouquet.scale.setScalar(Math.max(.001, flowerT ? easeBack(flowerT) * .65 : 0));
      bouquet.position.y = -.2 + flowerT * 1.8;
      bouquet.position.x = 0;
      bouquet.position.z = -.4;
      spark.material.opacity = flowerT;
      spark.rotation.y = t * .4;

      if (s > 2.6) titleEl.classList.add("show");  // 4) write the message
      if (s > 4.2 && !continueShown){              // 5) let her move on
        continueShown = true;
        continueEl.classList.add("show");
      }

      var p = snow.geometry.attributes.position;
      for (var i3 = 0; i3 < p.count; i3++){
        var yy = p.getY(i3) - .012;
        p.setY(i3, yy < -9 ? 9 : yy);
      }
      p.needsUpdate = true;
      renderer.render(scene, camera);
    };

    built = true;
  }

  /* ---------- public API ---------- */
  function start(){
    if (!grabElements()) return;
    buildDecor();
    buildTitle();
    if (failed) { showFallback(); return; }

    if (built){
      renderer.setAnimationLoop(loop);
      return;
    }
    loadThree(function(){
      try {
        build();
        renderer.setAnimationLoop(loop);
      } catch (err) {
        console.warn("Gift3D: could not start 3D, using fallback.", err);
        showFallback();
      }
    });
  }

  function stop(){
    if (renderer) renderer.setAnimationLoop(null);
  }

  window.Gift3D = { start: start, stop: stop };
})();

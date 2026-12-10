(() => {
  const KEY = "WildPingSunflowerCanopy2026!";
  const FIRST_KEY = "wp_first_topic_chosen_v3";

  let DATA = null;
  let state = {
    biome: "crane_survival",
    subtopic: "The Savanna Crossroads",
    mascot: "happy",
    propCounts: {},
    renderedPropBiome: null,
    renderedPropCount: 0,
    lineTick: 0,
    pingLevel: 0,
    burstStreak: 0,
    visited: new Set(),
    biomesVisited: new Set(),
    lastBranch: "",
    exitAttempts: 0,
    composure: 0,
    battery: 100,
    queue: [],
    afterQueue: null,
    inMenu: false,
    locked: false
  };

  const $ = id => document.getElementById(id);

  function decodeStory(b64) {
    const bin = atob(b64.trim());
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i) ^ KEY.charCodeAt(i % KEY.length);
    }
    return JSON.parse(new TextDecoder("utf-8").decode(out));
  }

  async function checkGate() {
    try {
      const res = await fetch("gate.json?v=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return { live: true };
      return await res.json();
    } catch {
      return { live: true };
    }
  }

  function showSleepGate(title, msg) {
    state.locked = true;
    $("choice-overlay").classList.remove("open");
    $("cover-mascot").src = "assets/images/mascots/mascot_sleepy.webp";
    $("cover-title").textContent = title || "The Savanna is Sleeping 🌙";
    $("cover-msg").textContent = msg || "Miss Sneezealot has gone offline for now. Check back later! 🌻";
    $("start-btn").style.display = "none";
    $("cover-screen").classList.remove("hidden");
  }

  function setBiome(biomeId, title) {
    state.biome = biomeId;
    state.subtopic = title;
    state.biomesVisited.add(biomeId);
    if (!state.propCounts[biomeId]) state.propCounts[biomeId] = 1;
    const b = DATA.biomes[biomeId];
    $("bg-img").src = b.bg;
    $("hud-biome").textContent = "🌻 " + b.name;
    $("hud-biome").style.color = b.accent;
    $("hud-sub").textContent = title;
    $("choice-title").style.color = b.accent;
    syncProps();
    updateStats();
  }

  function syncProps() {
    const layer = $("props-layer");
    const list = DATA.props[state.biome] || [];
    const count = Math.min(list.length, state.propCounts[state.biome] || 1);
    if (state.renderedPropBiome !== state.biome) {
      layer.innerHTML = "";
      state.renderedPropBiome = state.biome;
      state.renderedPropCount = 0;
    }
    for (let i = state.renderedPropCount; i < count; i++) {
      const [src, px, py, sc, fl] = list[i];
      const img = document.createElement("img");
      img.src = src;
      img.className = "bg-prop" + (fl === 1 ? " sway" : "");
      img.style.left = (px * 100) + "%";
      img.style.top = (py * 100) + "%";
      img.style.height = (13.5 * sc) + "vh";
      img.style.width = "auto";
      layer.appendChild(img);
    }
    state.renderedPropCount = count;
  }

  function advanceProps() {
    const bId = state.biome;
    const maxP = (DATA.props[bId] || []).length;
    const curP = state.propCounts[bId] || 0;
    state.lineTick++;
    if (state.lineTick % 2 === 1 && curP < maxP) {
      state.propCounts[bId] = curP + 1;
    } else if (curP < 2) {
      state.propCounts[bId] = curP + 1;
    }
    syncProps();
  }

  function setMascot(emo) {
    if (DATA.mascots[emo]) {
      state.mascot = emo;
      $("mascot-img").src = DATA.mascots[emo];
    }
  }

  function triggerAnim(el, cls) {
    el.classList.remove("jerk-hard", "jerk-soft", "do-flash");
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function firePing(lvl, flash) {
    state.pingLevel = lvl || 0;
    const pill = $("ping-pill");
    pill.classList.remove("lvl1", "lvl2");

    if (lvl === 2) {
      state.burstStreak++;
      pill.classList.add("lvl2");
      $("ping-badge").textContent = `⚡ RAPID WILD BURST x${state.burstStreak}`;
      $("ping-sub").textContent = "PHONE VIBRATING ON THE ROCK!";
      state.battery = Math.max(0, state.battery - 2);
      triggerAnim($("stage"), "jerk-hard");
      triggerAnim($("mascot-img"), "jerk-hard");
      triggerAnim(pill, "jerk-hard");
      if (flash) {
        const fl = $("flash-overlay");
        fl.style.background = flash[0];
        fl.style.setProperty("--flash-alpha", flash[1]);
        triggerAnim(fl, "do-flash");
      }
    } else if (lvl === 1) {
      state.burstStreak++;
      pill.classList.add("lvl1");
      $("ping-badge").textContent = `🔔 CLOSE TRAIL PING x${state.burstStreak}`;
      $("ping-sub").textContent = "ANOTHER SIGNAL INCOMING...";
      state.battery = Math.max(0, state.battery - 1);
      triggerAnim($("dialogue-box"), "jerk-soft");
      triggerAnim($("mascot-img"), "jerk-soft");
      triggerAnim(pill, "jerk-soft");
      if (flash) {
        const fl = $("flash-overlay");
        fl.style.background = flash[0];
        fl.style.setProperty("--flash-alpha", flash[1]);
        triggerAnim(fl, "do-flash");
      }
    } else {
      state.burstStreak = 0;
      $("ping-badge").textContent = "🌻 FRESH CANOPY SIGNAL";
      $("ping-sub").textContent = "NEW TRAIL OPENED";
    }
    updateStats();
  }

  function updateStats() {
    $("hud-r1").textContent = `🐾 Trails: ${state.visited.size}/15   🔋 Battery: ${state.battery}%`;
    $("hud-r2").textContent = `🚪 Failed Exits: ${state.exitAttempts}   🧭 Herd Pull: HIGH`;
  }

  function pickNextBranch() {
    const unvisited = DATA.all_ids.filter(id => !state.visited.has(id));
    if (unvisited.length > 0) return unvisited[Math.floor(Math.random() * unvisited.length)];
    const others = DATA.all_ids.filter(id => id !== state.lastBranch);
    return others[Math.floor(Math.random() * others.length)];
  }

  function showMenu(opts, onSelect, headerText) {
    state.inMenu = true;
    $("choice-title").textContent = headerText || "🌻 APNA REPLY CHUNO (YA BHAAGNE KI TRY KARO):";
    const list = $("choice-list");
    list.innerHTML = "";
    opts.forEach(opt => {
      const btn = document.createElement("button");
      btn.className = "choice-btn";
      btn.textContent = opt.cap;
      btn.addEventListener("click", ev => {
        ev.stopPropagation();
        state.inMenu = false;
        $("choice-overlay").classList.remove("open");
        onSelect(opt);
      });
      list.appendChild(btn);
    });
    $("choice-overlay").classList.add("open");
  }

  function formatTemplate(txt) {
    return txt
      .replace("{visited}", state.visited.size)
      .replace("{biomes}", state.biomesVisited.size)
      .replace("{composure}", state.composure)
      .replace("{exits}", state.exitAttempts)
      .replace("{battery}", state.battery);
  }

  function renderStep(step) {
    if (step.t === "nar") {
      firePing(step.p || 0, null);
      $("speaker").textContent = "";
      $("dialogue-text").className = "narrator";
      $("dialogue-text").textContent = formatTemplate(step.x);
    } else if (step.t === "say") {
      setMascot(step.e || "happy");
      advanceProps();
      firePing(step.p || 0, step.f || null);
      const ch = DATA.chars[step.c];
      $("speaker").textContent = ch.name;
      $("speaker").style.color = ch.color;
      $("dialogue-text").className = "";
      $("dialogue-text").textContent = step.x;
    } else if (step.t === "you") {
      advanceProps();
      firePing(0, null);
      const ch = DATA.chars.you;
      $("speaker").textContent = ch.name;
      $("speaker").style.color = ch.color;
      $("dialogue-text").className = "";
      $("dialogue-text").textContent = step.x;
    } else if (step.t === "menu") {
      firePing(0, null);
      showMenu(step.opts, opt => {
        if (opt.cg) state.composure += opt.cg;
        if (opt.bd) state.battery = Math.max(0, Math.min(100, state.battery + opt.bd));
        updateStats();
        if (opt.to) {
          state.queue = [{ t: "you", x: opt.rep }];
          state.afterQueue = () => {
            if (opt.to === "attempt_escape") attemptEscape();
            else enterBranch(opt.to);
          };
          nextStep();
        } else {
          // Stay in current branch (Part 2 follows in queue)
          state.queue.unshift({ t: "you", x: opt.rep });
          nextStep();
        }
      });
    }
  }

  function nextStep() {
    if (state.locked || state.inMenu) return;
    if (state.queue.length === 0) {
      if (state.afterQueue) {
        const fn = state.afterQueue;
        state.afterQueue = null;
        fn();
      }
      return;
    }
    const step = state.queue.shift();
    renderStep(step);
  }

  async function enterBranch(branchId) {
    const gate = await checkGate();
    if (gate && gate.live === false) {
      showSleepGate(gate.title, gate.message);
      return;
    }
    const b = DATA.branches[branchId];
    state.lastBranch = branchId;
    state.visited.add(branchId);
    setBiome(b.biome, b.title);
    state.queue = b.steps.map(x => Object.assign({}, x));
    state.afterQueue = null;
    nextStep();
  }

  function attemptEscape() {
    state.exitAttempts++;
    updateStats();

    if (state.visited.size >= 8 && state.biomesVisited.size >= 4) {
      playEnding("dawn_truce");
      return;
    }
    if (state.visited.size >= 4 && state.composure >= 3) {
      playEnding("lone_wolf");
      return;
    }
    if (state.exitAttempts >= 4 && state.battery <= 15) {
      playEnding("battery_collapse");
      return;
    }

    const ambIdx = Math.min(state.exitAttempts - 1, DATA.ambushes.length - 1);
    const nextB = pickNextBranch();
    state.queue = DATA.ambushes[ambIdx].map(x => Object.assign({}, x));
    state.afterQueue = () => enterBranch(nextB);
    nextStep();
  }

  function playEnding(key) {
    const end = DATA.endings[key];
    setBiome(end.biome, end.title);
    state.queue = end.steps.map(x => Object.assign({}, x));
    state.afterQueue = () => {
      showMenu([
        { cap: "🔄 Jungle mein wapas koodo (No Topic Menu — Direct Random Trail Ambush!)", action: "replay" },
        { cap: "🐾 Animal Kingdom se bahar niklo (Rest Screen)", action: "quit" }
      ], opt => {
        if (opt.action === "replay") {
          resetRun();
          startGame();
        } else {
          showSleepGate("Shubh Ratri! 🌙", "Tum safely Animal Kingdom se bahar aa gaye. Refresh anytime to dive back in! 🌻");
        }
      }, "🌻 KYA KARNA CHE AB?");
    };
    nextStep();
  }

  function resetRun() {
    state.visited = new Set();
    state.biomesVisited = new Set();
    state.propCounts = {};
    state.renderedPropBiome = null;
    state.renderedPropCount = 0;
    state.lineTick = 0;
    state.exitAttempts = 0;
    state.composure = 0;
    state.battery = 100;
    state.burstStreak = 0;
    state.mascot = "happy";
    updateStats();
  }

  function startGame() {
    setBiome("crane_survival", "The Savanna Crossroads");
    setMascot("happy");
    state.queue = DATA.intro.map(x => Object.assign({}, x));
    const alreadyChosen = localStorage.getItem(FIRST_KEY) === "1";

    if (!alreadyChosen) {
      state.queue.push({ t: "nar", x: DATA.first_menu.nar, p: 0 });
      state.afterQueue = () => {
        showMenu(DATA.first_menu.opts, opt => {
          localStorage.setItem(FIRST_KEY, "1");
          state.queue = [{ t: "you", x: opt.rep }];
          state.afterQueue = () => enterBranch(opt.to);
          nextStep();
        }, "🌻 SIRF PEHLI BAAR — APNA STARTING TOPIC CHUNO:");
      };
    } else {
      state.queue.push({ t: "nar", x: "Jungle tumhe pehchan chuka che! Ab koi topic menu nahi — ek naya rapid ping seedha tumhe naye trail mein kheench raha hai...", p: 0 });
      state.afterQueue = () => enterBranch(pickNextBranch());
    }
    nextStep();
  }

  async function boot() {
    const gate = await checkGate();
    if (gate && gate.live === false) {
      showSleepGate(gate.title, gate.message);
      return;
    }
    try {
      const res = await fetch("assets/story.dat");
      const txt = await res.text();
      DATA = decodeStory(txt);
      // Preload all 10 mascot sprites silently for instant emotion swaps
      Object.values(DATA.mascots).forEach(src => { const i = new Image(); i.src = src; });
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      }
      const params = new URLSearchParams(window.location.search);
      if (params.get("play") === "1" || params.get("autoplay") === "1") {
        $("cover-screen").classList.add("hidden");
        startGame();
      } else {
        $("cover-msg").textContent = "Ek baar Miss Sneezealot ke pings shuru ho gaye, toh chat se bhaagna itna aasan nahi che! 🌻🦉🦁";
        $("start-btn").style.display = "inline-block";
      }
    } catch (err) {
      $("cover-msg").textContent = "Could not load game assets. Open via GitHub Pages or a local web server (not file://).";
    }
  }

  $("start-btn").addEventListener("click", ev => {
    ev.stopPropagation();
    $("cover-screen").classList.add("hidden");
    startGame();
  });

  $("stage").addEventListener("click", () => {
    if (!$("cover-screen").classList.contains("hidden")) return;
    nextStep();
  });

  window.addEventListener("keydown", ev => {
    if (!$("cover-screen").classList.contains("hidden")) return;
    if (ev.code === "Space" || ev.code === "Enter" || ev.code === "ArrowRight") {
      ev.preventDefault();
      nextStep();
    }
  });

  boot();
})();

/* Teen Sleep Guide — all site behaviour.
   Change the site name here and it updates in the header on every page. */
const SITE_NAME = "Teen Sleep Guide";

document.documentElement.classList.add("js");

/* ---------- Small helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Saved choices stay on this device only. If storage is blocked, the site still works.
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem("sleep:" + key); return v === null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem("sleep:" + key, JSON.stringify(value)); } catch { /* ignore */ }
  },
};

const today = () => new Date().toISOString().slice(0, 10);

// "06:30" -> 390, and 390 -> "6:30 AM"
const toMinutes = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const wrapDay = (mins) => ((mins % 1440) + 1440) % 1440;
function formatTime(mins) {
  mins = wrapDay(mins);
  const h = Math.floor(mins / 60), m = mins % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function formatDuration(mins) {
  const h = Math.floor(mins / 60), m = mins % 60;
  if (!m) return `${h} hour${h === 1 ? "" : "s"}`;
  if (!h) return `${m} min`;
  return `${h} h ${m} min`;
}

/* ---------- Header and footer (same on every page) ---------- */
const PAGES = [
  ["index.html", "Home", "home"],
  ["learn.html", "Learn", "learn"],
  ["clock.html", "My body clock", "clock"],
  ["plan.html", "Bedtime planner", "plan"],
  ["day.html", "After school", "day"],
];
const MOON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';
const MOON_SMALL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/></svg>';
const SUN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>';
const MENU ='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

function renderChrome() {
  const page = document.body.dataset.page;
  const header = $("#site-header");
  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <a class="brand" href="index.html">${MOON}<span>${SITE_NAME.replace(/^(\S+\s)/, '<span class="brand-pre">$1</span>')}</span></a>
      <nav class="nav" id="site-nav" aria-label="Main">
        ${PAGES.map(([href, label, id]) =>
          `<a href="${href}"${id === page ? ' aria-current="page"' : ""}>${label}</a>`).join("")}
      </nav>
      <div class="header-actions">
        <a class="btn btn-primary btn-small" href="tonight.html"${page === "tonight" ? ' aria-current="page"' : ""}>Can't sleep?</a>
        <button type="button" class="theme-btn"></button>
        <button type="button" class="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="site-nav">${MENU}</button>
      </div>`;
    // Night / morning switch. The choice is remembered on this device.
    const themeBtn = $(".theme-btn", header);
    const paintTheme = () => {
      const night = document.documentElement.dataset.theme !== "light";
      themeBtn.innerHTML = (night ? SUN : MOON_SMALL) + `<span>${night ? "Morning" : "Night"}</span>`;
      themeBtn.setAttribute("aria-label", night ? "Switch to morning mode" : "Switch to night mode");
    };
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      store.set("theme", next);
      paintTheme();
    });
    paintTheme();
    // The header is see-through over the sky and turns solid once you scroll.
    const stick = () => header.classList.toggle("is-stuck", window.scrollY > 8);
    window.addEventListener("scroll", stick, { passive: true });
    stick();
    // On phones the page links hide behind the menu button.
    const btn = $(".menu-btn", header), nav = $("#site-nav", header);
    btn.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });
  }
  const footer = $("#site-footer");
  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <span>An educational student project, not medical advice. If sleep problems keep happening, talk to a parent, school nurse or doctor.</span>
      <a class="text-link" href="learn.html#sources">All sources</a>`;
  }
}

/* ---------- 24-hour dial diagram ----------
   Midnight is at the top and time runs clockwise. Each arc is { from, to, color } in minutes. */
function dialSVG(arcs, centerText, label) {
  const C = 150, R = 96;
  const point = (mins, rad) => {
    const a = (mins / 1440) * 2 * Math.PI;
    return [(C + rad * Math.sin(a)).toFixed(1), (C - rad * Math.cos(a)).toFixed(1)];
  };
  const paths = arcs.map(({ from, to, color }) => {
    const span = wrapDay(to - from);
    const [x1, y1] = point(from, R), [x2, y2] = point(to, R);
    return `<path class="arc" stroke="${color}" d="M${x1} ${y1} A${R} ${R} 0 ${span > 720 ? 1 : 0} 1 ${x2} ${y2}"/>`;
  }).join("");
  const hours = [[0, "12 AM"], [360, "6 AM"], [720, "12 PM"], [1080, "6 PM"]].map(([m, t]) => {
    const [x, y] = point(m, R + 34);
    return `<text x="${x}" y="${y}">${t}</text>`;
  }).join("");
  return `<svg class="dial" viewBox="0 0 300 300" role="img" aria-label="${label}">
    <circle class="ring" cx="${C}" cy="${C}" r="${R}"/>${paths}${hours}
    <text class="dial-center" x="${C}" y="${C}">${centerText}</text></svg>`;
}
const legendHTML = (items) =>
  `<ul class="legend">${items.map(([color, html]) => `<li><i style="background:${color}"></i><span>${html}</span></li>`).join("")}</ul>`;

/* ---------- Home: 100 dots, 24 lit ---------- */
function initDots() {
  $$(".dots[data-lit]").forEach((box) => {
    const lit = Number(box.dataset.lit);
    box.innerHTML = Array.from({ length: 100 }, (_, i) => `<span${i < lit ? ' class="is-lit"' : ""}></span>`).join("");
  });
}

/* ---------- Learn: one topic at a time, with collapsible sections ---------- */
function enhanceTopic(topic) {
  const blocks = $$(":scope > section.block", topic).filter((b) => $(":scope > h2", b));
  if (blocks.length < 2) return;
  const phone = window.matchMedia("(max-width: 760px)").matches;
  const toc = document.createElement("nav");
  toc.className = "toc";
  toc.setAttribute("aria-label", "On this page");
  toc.innerHTML = '<span class="toc-label">On this page</span>';
  const all = [];

  blocks.forEach((block, i) => {
    const h2 = $(":scope > h2", block);
    const details = document.createElement("details");
    details.className = "block-d";
    details.open = !phone || i === 0;   // on phones only the first section starts open
    const summary = document.createElement("summary");
    summary.append(h2);
    const body = document.createElement("div");
    body.className = "block";
    body.append(...block.childNodes);
    details.append(summary, body);
    block.replaceWith(details);
    all.push(details);

    const jump = document.createElement("button");
    jump.type = "button";
    jump.textContent = h2.textContent;
    jump.addEventListener("click", () => { details.open = true; details.scrollIntoView(); });
    toc.append(jump);
  });

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "toc-all";
  const label = () => { toggle.textContent = all.every((d) => d.open) ? "Close all" : "Open all"; };
  toggle.addEventListener("click", () => { const open = !all.every((d) => d.open); all.forEach((d) => { d.open = open; }); label(); });
  all.forEach((d) => d.addEventListener("toggle", label));
  label();
  toc.append(toggle);
  $(":scope > header", topic).after(toc);
}

function initLearn() {
  const topics = $$(".topic");
  if (!topics.length) return;

  // Build the "All sources" list from the links inside each topic, without repeats.
  const all = $("#all-sources");
  if (all) {
    const seen = new Set();
    topics.forEach((topic) => {
      $$(".sources a", topic).forEach((a) => {
        if (seen.has(a.href)) return;
        seen.add(a.href);
        const li = document.createElement("li");
        li.append(a.cloneNode(true));
        all.append(li);
      });
    });
  }

  // The body clock dial in topic 3. Times are a simplified example.
  const day = $("#day-dial");
  if (day) {
    const parts = [
      [360, 540, "var(--t3)", "<b>Morning: wake up.</b> Natural light tells your brain the day has begun."],
      [540, 1080, "var(--t5)", "<b>Daytime: stay alert.</b> Activity and routines support your sleep-wake cycle."],
      [1080, 1320, "var(--t4)", "<b>Evening: wind down.</b> As it gets darker, melatonin production rises."],
      [1320, 360, "var(--t1)", "<b>Night: sleep.</b> Sleep stages support memory, recovery and health."],
    ];
    day.innerHTML =
      dialSVG(parts.map(([from, to, color]) => ({ from, to, color })), "24 hours",
        "A 24-hour clock divided into morning, daytime, evening and night") +
      legendHTML(parts.map(([, , color, html]) => [color, html]));
  }

  topics.forEach(enhanceTopic);

  function show() {
    const id = location.hash.slice(1);
    const active = topics.find((t) => t.id === id) || topics[0];
    topics.forEach((t) => t.classList.toggle("is-active", t === active));
    $$(".side-nav a").forEach((a) => {
      if (a.getAttribute("href") === "#" + active.id) {
        a.setAttribute("aria-current", "true");
        a.scrollIntoView({ block: "nearest", inline: "center" });
      } else a.removeAttribute("aria-current");
    });
    document.title = `${$("h1", active).textContent} · ${SITE_NAME}`;
  }
  window.addEventListener("hashchange", () => { show(); window.scrollTo(0, 0); });
  show();
}

/* ---------- Quick checks (true / false) ---------- */
function initChecks() {
  $$(".check").forEach((check) => {
    const answer = $(".check-a", check);
    $$("button", check).forEach((btn) => {
      btn.addEventListener("click", () => {
        const right = btn.dataset.value === check.dataset.answer;
        $$("button", check).forEach((b) => {
          b.classList.toggle("is-right", b.dataset.value === check.dataset.answer);
          b.classList.toggle("is-wrong", b.dataset.value !== check.dataset.answer);
        });
        answer.hidden = false;
        $("strong", answer).textContent = right ? "Correct. " : "Not quite. ";
      });
    });
  });
}

/* ---------- Body clock quiz ----------
   Each option is [label, score, a rough clock time used only to draw the result dial]. */
const QUESTIONS = [
  { short: "When do you naturally start feeling sleepy?",
    q: "When do you naturally start feeling sleepy?",
    hint: "Think about nights when nothing is keeping you up.",
    options: [["Before 10 PM", 0, 1290], ["10 to 11 PM", 1, 1350], ["11 PM to midnight", 2, 1410], ["After midnight", 3, 30]] },
  { short: "When do you wake up without an alarm?",
    q: "On a free day, when do you wake up without an alarm?",
    hint: "Think about weekends or holidays, not school days.",
    options: [["Before 7 AM", 0, 390], ["7 to 9 AM", 1, 480], ["9 to 11 AM", 2, 600], ["After 11 AM", 3, 690]] },
  { short: "More energy in the morning or the evening?",
    q: "When do you feel most energetic?",
    hint: "Go with what is true most days.",
    options: [["In the morning", 0], ["About the same all day", 1], ["In the evening", 3]] },
  { short: "Do you feel tired during school?",
    q: "How often do you feel tired during school?",
    hint: "",
    options: [["Rarely", 0], ["Sometimes", 1], ["Most days", 2]] },
  { short: "Do you sleep much longer on weekends?",
    q: "How much longer do you sleep on weekends than on school nights?",
    hint: "",
    options: [["About the same", 0], ["1 to 2 hours longer", 1], ["More than 2 hours longer", 2]] },
];

function initQuiz() {
  const root = $("#quiz");
  if (!root) return;
  const list = $("#quiz-list");
  let step = 0;
  let answers = store.get("quiz", []);
  if (answers.length === QUESTIONS.length) step = QUESTIONS.length;

  function renderList() {
    list.innerHTML = QUESTIONS.map((q, i) => {
      const cls = i === step ? "is-current" : answers[i] !== undefined ? "is-answered" : "";
      return `<li class="${cls}">${q.short}</li>`;
    }).join("");
  }

  function renderQuestion() {
    const q = QUESTIONS[step];
    root.innerHTML = `
      <div class="stack" style="gap:12px">
        <div class="row small muted" style="justify-content:space-between"><span>Find my body clock</span><span>Question ${step + 1} of ${QUESTIONS.length}</span></div>
        <div class="progress" role="img" aria-label="Question ${step + 1} of ${QUESTIONS.length}">
          ${QUESTIONS.map((_, i) => `<span class="${i <= step ? "is-done" : ""}"></span>`).join("")}
        </div>
      </div>
      <div class="stack" style="gap:10px">
        <h1 id="quiz-q" tabindex="-1">${q.q}</h1>
        ${q.hint ? `<p class="muted">${q.hint}</p>` : ""}
      </div>
      <div class="options" role="radiogroup" aria-labelledby="quiz-q">
        ${q.options.map(([label], i) =>
          `<button type="button" class="option" role="radio" aria-checked="${answers[step] === i}" data-i="${i}">${label}</button>`).join("")}
      </div>
      <div class="row" style="justify-content:space-between">
        <button type="button" class="btn btn-ghost" id="quiz-back" ${step === 0 ? "disabled" : ""}>Back</button>
        <button type="button" class="btn btn-primary" id="quiz-next" ${answers[step] === undefined ? "disabled" : ""}>${step === QUESTIONS.length - 1 ? "See my result" : "Next question"}</button>
      </div>`;
    $$(".option", root).forEach((btn) => btn.addEventListener("click", () => {
      answers[step] = Number(btn.dataset.i);
      store.set("quiz", answers);
      $$(".option", root).forEach((b) => b.setAttribute("aria-checked", String(b === btn)));
      $("#quiz-next").disabled = false;
      renderList();
    }));
    $("#quiz-back").addEventListener("click", () => { step--; render(true); });
    $("#quiz-next").addEventListener("click", () => { step++; render(true); });
  }

  function renderResult() {
    const option = (i) => QUESTIONS[i].options[answers[i]];
    const score = (i) => option(i)[1];
    // Lower-case only the first letter so "AM" and "PM" stay capitalised.
    const label = (i) => { const t = option(i)[0]; return t[0].toLowerCase() + t.slice(1); };
    const clock = score(0) + score(1) + score(2);   // 0 to 9: higher = later
    const debt = score(3) + score(4);               // 0 to 4: higher = more signs of lost sleep

    const type = clock >= 6
      ? ["Evening-leaning", "Your answers point to a later natural schedule. That is common in the teen years, because the body clock shifts later during puberty."]
      : clock >= 3
      ? ["Somewhere in between", "Your answers don't lean strongly early or late. Your natural schedule sits in the middle."]
      : ["Morning-leaning", "Your answers point to an earlier natural schedule. You tend to get sleepy and wake up on the early side."];

    const debtText = debt >= 3
      ? "Feeling tired at school most days and sleeping much longer on weekends can be signs that you are not getting enough sleep on school nights."
      : debt >= 1
      ? "There are some signs you may be running a little short on sleep during the school week."
      : "Your answers show few signs of lost sleep during the school week.";

    root.innerHTML = `
      <div class="stack" style="gap:12px">
        <div class="eyebrow">Your estimated pattern</div>
        <h1 class="result-title" id="quiz-q" tabindex="-1">${type[0]}</h1>
        <p class="lead">${type[1]}</p>
      </div>
      <div class="card figure">
        ${dialSVG([{ from: option(0)[2], to: option(1)[2], color: "var(--blue)" }], "Free day",
          `Your free-day sleep on a 24-hour clock: sleepy ${label(0)}, awake ${label(1)}`)}
        ${legendHTML([
          ["var(--blue)", `<b>Your free-day sleep, roughly.</b> You start feeling sleepy <b>${label(0)}</b> and wake up without an alarm <b>${label(1)}</b>.`],
          ["var(--line)", "The rest of the ring is time awake."],
        ])}
      </div>
      <div class="card"><h3>School-week sleep</h3><p>${debtText}</p></div>
      <div class="callout">This is an estimate based on your own answers. It does not medically measure your circadian rhythm.</div>
      <div class="row">
        <a class="btn btn-primary" href="plan.html">Plan my bedtime</a>
        <a class="btn btn-ghost" href="learn.html#topic-3">Read about the body clock</a>
        <button type="button" class="btn btn-ghost" id="quiz-again">Start again</button>
      </div>`;
    $("#quiz-again").addEventListener("click", () => { answers = []; store.set("quiz", answers); step = 0; render(true); });
  }

  function render(moved) {
    if (step >= QUESTIONS.length) renderResult(); else renderQuestion();
    renderList();
    root.classList.toggle("slide-in", Boolean(moved));
    if (moved) $("#quiz-q").focus({ preventScroll: true });
  }
  render(false);
}

/* ---------- Bedtime planner ---------- */
const MIN_SLEEP = 8 * 60, MAX_SLEEP = 10 * 60;

function initPlanner() {
  const wake = $("#wake");
  if (!wake) return;
  const now = $("#now"), step = $("#step");
  const saved = store.get("plan", null);
  let stage = 0;   // which stage of the plan you have marked as "I'm here"
  if (saved) { wake.value = saved.wake; now.value = saved.now; step.value = saved.step; stage = saved.stage || 0; }

  // The night bar runs from 6 PM to 12 PM the next day (18 hours).
  const pos = (mins) => Math.min(100, (wrapDay(mins - 1080) / 1080) * 100);
  const span = (from, to) => `left:${pos(from).toFixed(1)}%;width:${Math.max(0, pos(to) - pos(from)).toFixed(1)}%`;

  function update(keepStage) {
    if (!wake.value || !now.value) return;
    if (!keepStage) stage = 0;
    const wakeM = toMinutes(wake.value), nowM = toMinutes(now.value), stepM = Number(step.value);
    const current = wrapDay(wakeM - nowM);          // sleep you get now, in minutes
    const goal = wakeM - MIN_SLEEP;                 // latest time that still gives 8 hours

    $("#window").textContent = `${formatTime(wakeM - MAX_SLEEP)} and ${formatTime(goal)}`;
    $("#night").innerHTML = `
      <div class="timeline-scale"><span>6 PM</span><span>9 PM</span><span>12 AM</span><span>3 AM</span><span>6 AM</span><span>9 AM</span><span>12 PM</span></div>
      <div class="night-label"><b>Now:</b> asleep ${formatTime(nowM)} to ${formatTime(wakeM)}</div>
      <div class="night-track"><span class="night-now" style="${span(nowM, wakeM)}"></span></div>
      <div class="night-label"><b>Goal:</b> asleep by ${formatTime(goal)} at the latest</div>
      <div class="night-track"><span class="night-goal-wide" style="${span(wakeM - MAX_SLEEP, wakeM)}"></span><span class="night-goal" style="${span(goal, wakeM)}"></span></div>`;

    const status = $("#status"), stages = $("#stages"), note = $("#stages-note");
    if (current >= MIN_SLEEP) {
      status.innerHTML = current > MAX_SLEEP
        ? `Right now you get about <strong>${formatDuration(current)}</strong>, which is above the 8 to 10 hour range.`
        : `Right now you get about <strong>${formatDuration(current)}</strong>. You are already in the 8 to 10 hour range.`;
      stages.innerHTML = `<li><div class="stage is-goal"><span>Keep it steady</span><span>${formatTime(nowM)}</span></div></li>`;
      note.textContent = "";
      store.set("plan", { wake: wake.value, now: now.value, step: step.value, stage: 0 });
      return;
    }

    const gap = MIN_SLEEP - current;
    status.innerHTML = `Right now you get about <strong>${formatDuration(current)}</strong>. Gap to close: <strong>${formatDuration(gap)}</strong>.`;
    const count = Math.ceil(gap / stepM);
    stage = Math.min(stage, count - 1);
    let html = "";
    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      const t = last ? goal : nowM - (i + 1) * stepM;
      const cls = ["stage", last ? "is-goal" : "", i < stage ? "is-done" : ""].join(" ").trim();
      const name = `Stage ${i + 1}${last ? " · goal" : ""}${i === stage ? " · I'm here" : ""}`;
      html += `<li><button type="button" class="${cls}" aria-pressed="${i === stage}" data-i="${i}"><span>${name}</span><span>${formatTime(t)}</span></button></li>`;
    }
    stages.innerHTML = html;
    note.textContent = "Tap the stage you are on. Move to the next one only when the current one feels normal.";
    store.set("plan", { wake: wake.value, now: now.value, step: step.value, stage });
  }

  $("#stages").addEventListener("click", (e) => {
    const btn = e.target.closest("button.stage");
    if (!btn) return;
    stage = Number(btn.dataset.i);
    update(true);
    $(`#stages button[data-i="${stage}"]`).focus();
  });
  [wake, now, step].forEach((el) => el.addEventListener("input", () => update(false)));
  update(true);
}

/* ---------- Checklists (reset each day) ---------- */
/* ---------- Bedtime check-in (this week's tracker) ---------- */
function initCheckin() {
  const btn = $("#checkin-btn");
  if (!btn) return;
  const pad = (n) => String(n).padStart(2, "0");
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // A check-in after midnight (before 5 AM) still counts for the night before.
  const tonight = () => { const d = new Date(); if (d.getHours() < 5) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0); return d; };
  const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  let nights = store.get("checkins", []);
  let done = 0, weekKey = "";

  // A friend's link carries only their number of nights (?beat=4). Keep it for this week.
  const beat = new URLSearchParams(location.search).get("beat");
  const paintRival = () => {
    const box = $("#challenge"), rival = store.get("rival", null);
    if (!rival || rival.week !== weekKey) { box.hidden = true; return; }
    const diff = rival.score - done;
    const where = diff > 0 ? `You are at ${done}. Check in ${diff + 1} more nights to beat them.`
      : diff === 0 ? `You are tied at ${done}. One more check-in puts you ahead.`
      : `You are ahead with ${done}. Keep it going.`;
    $("#challenge-text").innerHTML = `<strong>A friend checked in ${rival.score} of 7 nights this week.</strong> ${where}`;
    box.hidden = false;
  };

  function render() {
    const now = tonight(), nowKey = key(now);
    const monday = new Date(now); monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    let html = "";
    done = 0; weekKey = key(monday);
    if (/^[0-7]$/.test(beat || "") && !render.seen) { store.set("rival", { score: Number(beat), week: weekKey }); render.seen = true; }
    NAMES.forEach((name, i) => {
      const d = new Date(monday); d.setDate(monday.getDate() + i);
      const k = key(d), hit = nights.includes(k);
      if (hit) done++;
      const state = hit ? "checked in" : k === nowKey ? "tonight" : k < nowKey ? "missed" : "coming up";
      html += `<li class="${hit ? "is-hit" : ""}${k === nowKey ? " is-today" : ""}"><span class="week-dot" aria-hidden="true">${hit ? "✓" : ""}</span><span>${name}</span><span class="sr-only">: ${state}</span></li>`;
    });
    $("#checkin-week").innerHTML = html;
    $("#checkin-count").textContent = `${done} of 7 nights this week`;
    const hitTonight = nights.includes(nowKey);
    btn.textContent = hitTonight ? "Checked in for tonight ✓" : "I'm ready for bed";
    btn.setAttribute("aria-pressed", hitTonight);
    $("#checkin-undo").hidden = !hitTonight;
    paintRival();
  }
  const save = () => { nights = nights.sort().slice(-400); store.set("checkins", nights); render(); paintBuddies(); };
  btn.addEventListener("click", () => { const k = key(tonight()); if (!nights.includes(k)) { nights.push(k); save(); } });
  $("#checkin-undo").addEventListener("click", () => { const k = key(tonight()); nights = nights.filter((n) => n !== k); save(); });
  $("#challenge-clear").addEventListener("click", () => { store.set("rival", null); paintRival(); });

  // Share this week's score: the phone's share sheet where there is one, otherwise copy the message.
  $("#checkin-share").addEventListener("click", async () => {
    const url = new URL("plan.html?beat=" + done, location.href).href;
    const text = `I checked in for bed ${done} of 7 nights this week. Can you beat that?`;
    const note = $("#checkin-share-note");
    try {
      if (navigator.share) { await navigator.share({ title: SITE_NAME, text, url }); note.textContent = ""; }
      else { await navigator.clipboard.writeText(`${text} ${url}`); note.textContent = "Copied. Paste it into a chat with your friends."; }
    } catch (err) {
      if (err && err.name === "AbortError") return;   // they closed the share sheet
      note.textContent = `Copy this and send it: ${text} ${url}`;
    }
  });
  render();
}

/* ---------- Sleep buddy: a character that reacts to your check-ins ---------- */
const BUDDY_COLORS = [["gold", "#F6C766"], ["lavender", "#B9A7F5"], ["mint", "#8FDDB8"], ["peach", "#F7A98B"]];
const BUDDY_ITEMS = [["none", "Nothing", 0], ["cap", "Nightcap", 3], ["scarf", "Scarf", 6], ["glasses", "Glasses", 10], ["crown", "Star crown", 15]];
const BUDDY_MOODS = [[5, "rested", "is well rested"], [2, "waking", "is waking up"], [0, "sleepy", "is sleepy"]];

const totalStars = () => store.get("checkins", []).length + (store.get("rewards", { days: [] }).days || []).length;
// Check-ins since Monday. A check-in before 5 AM belongs to the night before.
function weekCheckins() {
  const d = new Date(); if (d.getHours() < 5) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const monday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return store.get("checkins", []).filter((k) => k >= monday).length;
}
const getBuddy = () => Object.assign({ name: "Luna", color: "gold", item: "none" }, store.get("buddy", {}));

function buddySVG(buddy, mood) {
  const INK = "#1B1B3A";
  const fill = (BUDDY_COLORS.find(([id]) => id === buddy.color) || BUDDY_COLORS[0])[1];
  const eyes = {
    sleepy: `<path d="M40 62q6 5 12 0M68 62q6 5 12 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    waking: `<ellipse cx="46" cy="62" rx="5" ry="3" fill="${INK}"/><ellipse cx="74" cy="62" rx="5" ry="3" fill="${INK}"/>`,
    rested: `<circle cx="46" cy="61" r="5.5" fill="${INK}"/><circle cx="74" cy="61" r="5.5" fill="${INK}"/><circle cx="48" cy="59" r="1.8" fill="#fff"/><circle cx="76" cy="59" r="1.8" fill="#fff"/>`,
  }[mood];
  const mouth = {
    sleepy: `<circle cx="60" cy="80" r="3.5" fill="${INK}"/><text x="92" y="34" font-size="15" font-weight="700" fill="currentColor" font-family="Inter, sans-serif">z</text><text x="102" y="22" font-size="11" font-weight="700" fill="currentColor" font-family="Inter, sans-serif">z</text>`,
    waking: `<path d="M53 80q7 3 14 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    rested: `<path d="M49 77q11 12 22 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  }[mood];
  const item = {
    none: "",
    cap: `<polygon points="31,40 89,40 100,10" fill="#5B6BD6"/><path d="M31 40Q60 31 89 40" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="100" cy="10" r="6" fill="#fff"/>`,
    scarf: `<path d="M31 91Q60 104 89 91" fill="none" stroke="#E0574F" stroke-width="9" stroke-linecap="round"/><rect x="70" y="94" width="9" height="17" rx="3" fill="#E0574F"/>`,
    glasses: `<g fill="rgba(255,255,255,.35)" stroke="${INK}" stroke-width="2.5"><circle cx="46" cy="62" r="10"/><circle cx="74" cy="62" r="10"/><path d="M56 62h8" fill="none"/></g>`,
    crown: `<polygon points="40,33 43,12 52,25 60,8 68,25 77,12 80,33" fill="#F6C766" stroke="#B9831F" stroke-width="2" stroke-linejoin="round"/>`,
  }[buddy.item] || "";
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <ellipse cx="46" cy="107" rx="10" ry="5" fill="${fill}" opacity=".75"/><ellipse cx="74" cy="107" rx="10" ry="5" fill="${fill}" opacity=".75"/>
    <circle cx="60" cy="66" r="40" fill="${fill}"/>
    <circle cx="38" cy="75" r="5" fill="#F0786F" opacity=".5"/><circle cx="82" cy="75" r="5" fill="#F0786F" opacity=".5"/>
    ${eyes}${mouth}${item}</svg>`;
}

// Draw the buddy everywhere it appears, and refresh the dress-up controls if they are on the page.
function paintBuddies() {
  const buddy = getBuddy(), week = weekCheckins(), stars = totalStars();
  const [, mood, phrase] = BUDDY_MOODS.find(([min]) => week >= min);
  const name = escapeHTML(buddy.name || "Luna");
  $$("[data-buddy]").forEach((el) => {
    el.innerHTML = `<div class="buddy-art">${buddySVG(buddy, mood)}</div>
      <p class="buddy-line"><strong>${name} ${phrase}.</strong> ${week} check-in${week === 1 ? "" : "s"} this week. ${week >= 5 ? "Keep it up." : `${name} perks up at ${week < 2 ? 2 : 5}.`}</p>`;
  });
  $$("#buddy-items button").forEach((b) => {
    const need = Number(b.dataset.need), locked = stars < need;
    b.disabled = locked;
    b.setAttribute("aria-pressed", b.dataset.item === buddy.item);
    b.textContent = locked ? `${b.dataset.label} · ${need} stars` : b.dataset.label;
  });
  $$("#buddy-colors button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.color === buddy.color));
}

function initBuddy() {
  const colors = $("#buddy-colors");
  if (colors) {
    const name = $("#buddy-name");
    const set = (change) => { store.set("buddy", Object.assign(getBuddy(), change)); paintBuddies(); };
    name.value = getBuddy().name;
    name.addEventListener("input", () => set({ name: name.value.trim().slice(0, 12) || "Luna" }));
    colors.innerHTML = BUDDY_COLORS.map(([id, hex]) => `<button type="button" class="swatch" data-color="${id}" style="background:${hex}" aria-label="${id}"></button>`).join("");
    colors.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) set({ color: b.dataset.color }); });
    const items = $("#buddy-items");
    items.innerHTML = BUDDY_ITEMS.map(([id, label, need]) => `<button type="button" class="chip-btn" data-item="${id}" data-label="${label}" data-need="${need}"></button>`).join("");
    items.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && !b.disabled) set({ item: b.dataset.item }); });
  }
  paintBuddies();
}

/* ---------- After-school planner, stars and break passes ---------- */
const STARS_PER_PASS = 5, PASS_MINUTES = 15, WIND_DOWN = 60;
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const escapeHTML = (t) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Tonight's bedtime: the stage you marked in the bedtime planner, or its starting values.
function plannedBedtime() {
  const p = store.get("plan", null) || { wake: "06:30", now: "00:30", step: "15", stage: 0 };
  const wakeM = toMinutes(p.wake), nowM = toMinutes(p.now), stepM = Number(p.step) || 15;
  const current = wrapDay(wakeM - nowM);
  if (current >= MIN_SLEEP) return nowM;
  const count = Math.ceil((MIN_SLEEP - current) / stepM), i = Math.min(p.stage || 0, count - 1);
  return wrapDay(i === count - 1 ? wakeM - MIN_SLEEP : nowM - (i + 1) * stepM);
}

function initDay() {
  const list = $("#tasks");
  if (!list) return;
  const start = $("#day-start"), form = $("#task-form");
  const saved = store.get("day", null);
  // The list is kept from day to day so it doesn't have to be typed in again.
  // On a new day the ticks are cleared and yesterday's break passes drop off.
  let tasks = !saved ? [] : saved.date === localDay() ? saved.tasks
    : saved.tasks.filter((t) => !t.pass).map((t) => Object.assign({}, t, { done: false }));
  if (saved && saved.start) start.value = saved.start;
  let rewards = store.get("rewards", { days: [], used: 0 });

  const save = () => { store.set("day", { date: localDay(), start: start.value, tasks }); store.set("rewards", rewards); };
  const real = () => tasks.filter((t) => !t.pass);

  function render() {
    const bed = plannedBedtime();
    $("#day-bed").textContent = formatTime(bed);
    const startM = toMinutes(start.value || "16:00");
    const untilBed = wrapDay(bed - startM), limit = untilBed - WIND_DOWN;   // minutes from start

    let at = 0, html = "";
    tasks.forEach((t, i) => {
      const from = formatTime(startM + at); at += t.mins;
      html += `<li class="task${t.done ? " is-done" : ""}${t.pass ? " is-pass" : ""}${at > limit ? " is-late" : ""}">
        ${t.pass ? '<span class="task-star" aria-hidden="true">★</span>' : `<input type="checkbox" data-done="${i}" aria-label="Done: ${escapeHTML(t.name)}"${t.done ? " checked" : ""}>`}
        <div class="task-main"><strong>${escapeHTML(t.name)}</strong><span>${from} to ${formatTime(startM + at)} · ${t.pass ? "Break pass" : t.type}</span></div>
        <button type="button" class="icon-btn" data-up="${i}" aria-label="Move ${escapeHTML(t.name)} earlier"${i ? "" : " disabled"}>↑</button>
        <button type="button" class="icon-btn" data-del="${i}" aria-label="Remove ${escapeHTML(t.name)}">✕</button></li>`;
    });
    if (tasks.length) {
      html += `<li class="task is-marker"><span class="task-star" aria-hidden="true">☾</span><div class="task-main"><strong>Wind down</strong><span>${formatTime(bed - WIND_DOWN)} · phone away, lights dim</span></div></li>
        <li class="task is-marker"><span class="task-star" aria-hidden="true">☾</span><div class="task-main"><strong>Bedtime</strong><span>${formatTime(bed)}</span></div></li>`;
    } else {
      html = `<li class="task is-empty">Nothing here yet. Add your homework and activities to see how the evening fits.</li>`;
    }
    list.innerHTML = html;

    const status = $("#day-status");
    if (!tasks.length) status.textContent = "";
    else if (at <= limit) status.innerHTML = `Everything fits. You finish at <strong>${formatTime(startM + at)}</strong>, with <strong>${limit - at ? formatDuration(limit - at) : "no time"}</strong> to spare before winding down at ${formatTime(bed - WIND_DOWN)}.`;
    else if (at <= untilBed) status.innerHTML = `Tight. You finish at <strong>${formatTime(startM + at)}</strong>, which is <strong>${formatDuration(at - limit)}</strong> into your wind-down hour. Try shortening or moving something.`;
    else status.innerHTML = `This runs <strong>${formatDuration(at - untilBed)}</strong> past your bedtime. Start earlier, shorten something or move it to another day.`;

    // A day counts once every real task on the list is ticked.
    const all = real(), day = localDay(), finished = all.length > 0 && all.every((t) => t.done);
    const had = rewards.days.includes(day);
    if (finished && !had) rewards.days.push(day);
    if (!finished && had) rewards.days = rewards.days.filter((d) => d !== day);

    const stars = store.get("checkins", []).length + rewards.days.length;
    const passes = Math.max(0, Math.floor(stars / STARS_PER_PASS) - rewards.used);
    const into = stars % STARS_PER_PASS;
    $("#star-count").textContent = stars;
    $("#pass-count").textContent = passes;
    $("#star-track").innerHTML = Array.from({ length: STARS_PER_PASS }, (_, i) => `<span class="${i < into ? "is-lit" : ""}">★</span>`).join("");
    $("#star-track").setAttribute("aria-label", `${into} of ${STARS_PER_PASS} stars toward your next break pass`);
    $("#star-note").textContent = `${STARS_PER_PASS - into} more star${STARS_PER_PASS - into === 1 ? "" : "s"} until your next break pass.`;
    $("#pass-btn").disabled = passes < 1;
    save();
    paintBuddies();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#task-name").value.trim();
    if (!name) return;
    tasks.push({ name, type: $("#task-type").value, mins: Number($("#task-mins").value), done: false });
    $("#task-name").value = "";
    $("#task-name").focus();
    render();
  });
  list.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.del !== undefined) {
      const [gone] = tasks.splice(Number(b.dataset.del), 1);
      if (gone.pass) rewards.used = Math.max(0, rewards.used - 1);   // an unused pass comes back
    } else if (b.dataset.up !== undefined) {
      const i = Number(b.dataset.up);
      [tasks[i - 1], tasks[i]] = [tasks[i], tasks[i - 1]];
    }
    render();
  });
  list.addEventListener("change", (e) => {
    if (e.target.dataset.done === undefined) return;
    tasks[Number(e.target.dataset.done)].done = e.target.checked;
    render();
  });
  $("#pass-btn").addEventListener("click", () => {
    rewards.used++;
    tasks.push({ name: `${PASS_MINUTES} minute break`, type: "Break", mins: PASS_MINUTES, done: false, pass: true });
    render();
  });
  $("#clear-tasks").addEventListener("click", () => {
    if (!tasks.length || !confirm("Remove everything from your list?")) return;
    rewards.used = Math.max(0, rewards.used - tasks.filter((t) => t.pass).length);   // unused passes come back
    tasks = [];
    render();
  });
  start.addEventListener("change", render);
  render();
}

/* ---------- Reminders: a nudge while the site is open, plus a calendar file ---------- */
function showToast(title, body) {
  let toast = $("#toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast"; toast.className = "toast"; toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<div><strong>${escapeHTML(title)}</strong><span>${escapeHTML(body)}</span></div><button type="button" class="icon-btn" aria-label="Dismiss">✕</button>`;
  $("button", toast).addEventListener("click", () => toast.remove());
}

function notify(title, body) {
  showToast(title, body);
  try { if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body, icon: "favicon.svg" }); }
  catch { /* some phones only allow notifications from an installed app */ }
}

function reminderTimes() {
  const bed = plannedBedtime();
  return [
    ["wind", wrapDay(bed - WIND_DOWN), "Time to wind down", `Phone away and lights dim. Bedtime is ${formatTime(bed)}.`],
    ["bed", bed, "Bedtime", "Head to bed, and tap I'm ready for bed to check in."],
  ];
}

function initReminders() {
  // The check runs on every page, so a reminder shows wherever the site is open.
  const tick = () => {
    const state = store.get("remind", { on: false, fired: {} });
    if (!state.on) return;
    const d = new Date(), mins = d.getHours() * 60 + d.getMinutes();
    reminderTimes().forEach(([id, at, title, body]) => {
      const late = wrapDay(mins - at), stamp = `${localDay()}:${at}`;
      if (late <= 10 && state.fired[id] !== stamp) {
        state.fired[id] = stamp;
        store.set("remind", state);
        notify(title, body);
      }
    });
  };
  tick();
  setInterval(tick, 20000);

  const btn = $("#remind-btn");
  if (!btn) return;
  const paint = () => {
    const state = store.get("remind", { on: false, fired: {} });
    const [wind, bed] = reminderTimes();
    $("#remind-times").innerHTML = `Wind down at <strong>${formatTime(wind[1])}</strong>, bedtime at <strong>${formatTime(bed[1])}</strong>.`;
    btn.textContent = state.on ? "Turn off reminders" : "Turn on reminders";
    btn.setAttribute("aria-pressed", state.on);
    const blocked = "Notification" in window && Notification.permission === "denied";
    const granted = "Notification" in window && Notification.permission === "granted";
    $("#remind-status").textContent = !state.on ? ""
      : granted ? "On. You will get a notification while this site is open in your browser."
      : blocked ? "On. Notifications are blocked in your browser, so the reminder shows on the page instead."
      : "On. The reminder shows on the page while this site is open.";
  };
  btn.addEventListener("click", async () => {
    const state = store.get("remind", { on: false, fired: {} });
    state.on = !state.on;
    store.set("remind", state);
    if (state.on && "Notification" in window && Notification.permission === "default") {
      try { await Notification.requestPermission(); } catch { /* ignore */ }
    }
    paint();
  });
  $("#remind-test").addEventListener("click", () => notify("Time to wind down", "This is what your reminder looks like."));

  // A repeating calendar event with an alert works even when the site is closed.
  $("#remind-cal").addEventListener("click", () => {
    const [wind, bed] = reminderTimes(), d = new Date(), pad = (n) => String(n).padStart(2, "0");
    const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const stamp = d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Teen Sleep Guide//EN", "BEGIN:VEVENT",
      `UID:winddown-${d.getTime()}@teen-sleep-guide`, `DTSTAMP:${stamp}`,
      `DTSTART:${day}T${pad(Math.floor(wind[1] / 60))}${pad(wind[1] % 60)}00`, `DURATION:PT${WIND_DOWN}M`, "RRULE:FREQ=DAILY",
      "SUMMARY:Wind down for bed", `DESCRIPTION:Phone away and lights dim. Bedtime is ${formatTime(bed[1])}.`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Wind down for bed", "TRIGGER:PT0M", "END:VALARM",
      "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "bedtime-reminder.ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  // Keep the times in step with the planner above.
  ["#wake", "#now", "#step"].forEach((id) => $(id) && $(id).addEventListener("change", () => setTimeout(paint, 0)));
  if ($("#stages")) $("#stages").addEventListener("click", () => setTimeout(paint, 0));
  paint();
}

function initChecklists() {
  $$(".checklist[data-key]").forEach((list) => {
    const key = "check:" + list.dataset.key;
    const saved = store.get(key, {});
    const state = saved.date === today() ? saved.items : {};
    $$("input", list).forEach((box) => {
      box.checked = Boolean(state[box.name]);
      box.addEventListener("change", () => {
        state[box.name] = box.checked;
        store.set(key, { date: today(), items: state });
      });
    });
  });
}

/* ---------- Breathing guide: six slow breaths, about one minute ---------- */
const BREATHS = 6, IN_MS = 4000, OUT_MS = 6000;

function initBreath() {
  const dot = $("#breath-dot");
  if (!dot) return;
  const btn = $("#breath-btn"), count = $("#breath-count");
  let timer = null;

  function phase(isIn, n) {
    if (isIn && n > BREATHS) return finish();
    dot.classList.toggle("is-in", isIn);
    dot.classList.toggle("is-out", !isIn);
    dot.textContent = isIn ? "Breathe in" : "Breathe out";
    count.textContent = `Breath ${n} of ${BREATHS}`;
    timer = setTimeout(() => phase(!isIn, isIn ? n : n + 1), isIn ? IN_MS : OUT_MS);
  }
  function reset(dotText, countText) {
    clearTimeout(timer); timer = null;
    dot.classList.remove("is-in", "is-out");
    dot.textContent = dotText;
    count.textContent = countText;
    btn.textContent = dotText === "Done" ? "Go again" : "Start breathing guide";
  }
  const finish = () => reset("Done", "Nice. Notice how your body feels now.");
  btn.addEventListener("click", () => {
    if (timer) return reset("Ready", "");
    btn.textContent = "Stop";
    phase(true, 1);
  });
}

/* ---------- Icons: one hand-drawn line set, added wherever an element has data-icon ---------- */
const ICONS = {
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sunrise: '<path d="M5 18a7 7 0 0 1 14 0"/><path d="M2 18h20M12 3v5M9 6l3-3 3 3M4.2 11.2l1.4 1.4M19.8 11.2l-1.4 1.4"/>',
  sunset: '<path d="M5 18a7 7 0 0 1 14 0"/><path d="M2 18h20M12 3v5M9 5l3 3 3-3M4.2 11.2l1.4 1.4M19.8 11.2l-1.4 1.4"/>',
  brain: '<path d="M12 5.5A3 3 0 0 0 6.6 4.2 3 3 0 0 0 4.5 8.5a3.2 3.2 0 0 0-.4 5.4A3 3 0 0 0 7 18.5a3 3 0 0 0 5 1.2z"/><path d="M12 5.5a3 3 0 0 1 5.4-1.3 3 3 0 0 1 2.1 4.3 3.2 3.2 0 0 1 .4 5.4 3 3 0 0 1-2.9 4.6 3 3 0 0 1-5 1.2"/><path d="M12 5.5v14.2"/>',
  book: '<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12C12 8 9 6 5 6c0 4 3 6 7 6z"/><path d="M12 10c0-3 2.5-5 6.5-5 0 3-2.5 5-6.5 5z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V10M10 2.5h4M18.5 6l1-1"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8.5 3v4M15.5 3v4"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  phoneOff: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2M3 3l18 18"/>',
  alarm: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 2M4.5 3.5 2.5 5.5M19.5 3.5l2 2"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 2.5 3 14.5 0 17M12 3.5c-3 2.5-3 14.5 0 17"/>',
  cloud: '<path d="M7 17.5h10a3.8 3.8 0 0 0 .6-7.5A5.5 5.5 0 0 0 7 9.6a4 4 0 0 0 0 7.9z"/>',
  storm: '<path d="M7 15h10a3.5 3.5 0 0 0 .6-7A5.5 5.5 0 0 0 7 7.6 3.7 3.7 0 0 0 7 15z"/><path d="M12.5 17 11 20h3l-1.5 2.5"/>',
  growth: '<path d="M3 17.5 9 11.5l4 4 8-8"/><path d="M15 7.5h6v6"/>',
  shield: '<path d="M12 3 19 6v5.5c0 4.4-3 7.9-7 9.5-4-1.6-7-5.1-7-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  bolt: '<path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12z"/>',
  repair: '<path d="M20 11.5A8 8 0 0 0 5.6 7.2L4 8.8"/><path d="M4 4v4.8h4.8"/><path d="M4 12.5a8 8 0 0 0 14.4 4.3L20 15.2"/><path d="M20 20v-4.8h-4.8"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16 9.5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>',
  wind: '<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3"/>',
  bed: '<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11.5" r="2"/>',
  cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3v3M12.5 3v3"/>',
  leaf: '<path d="M5 19.5C5 10.5 11 5 20 5c0 9-5.5 15-14.5 15"/><path d="M5 19.5 13 11.5"/>',
  fog: '<path d="M4 8h16M7 12h12M4 16h13M8 20h8"/>',
  chart: '<path d="M4 3.5v16.5h16.5"/><path d="M8 16v-4M12.5 16V8M17 16v-6.5"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M4.5 13.5a7.5 7.5 0 0 0 15 0M8.5 11h7"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1-4.5-4.3 6.1-.8z"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  battery: '<rect x="2.5" y="7" width="16.5" height="10" rx="2"/><path d="M21.5 10.5v3M6 10.5v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  scale: '<path d="M12 4v16M7 20h10M5 8h14"/><path d="M5 8 2.5 14a2.5 2.5 0 0 0 5 0zM19 8l-2.5 6a2.5 2.5 0 0 0 5 0z"/>',
  shower: '<path d="M4 20V7a3 3 0 0 1 6 0"/><path d="M7.5 9.5h5a2.5 2.5 0 0 0-5 0z"/><path d="M9 13v.01M11 14.5v.01M13 13v.01M11 17v.01M13.5 16v.01"/>',
  music: '<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  stretch: '<circle cx="12" cy="4.5" r="2"/><path d="M5 9.5l7 1.5 7-1.5M12 11v4l-3.5 5.5M12 15l3.5 5.5"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 5.5 4.8"/>',
  thermo: '<path d="M14 14.5V5a2 2 0 0 0-4 0v9.5a4 4 0 1 0 4 0z"/><path d="M12 9v7.5"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 .8c0 1.8-2.5 2.2-2.5 3.7M12 17v.01"/>',
};
const iconSVG = (name) => `<svg class="ic-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
function initIcons() {
  $$("[data-icon]").forEach((el) => {
    if (el.querySelector(":scope > .ic")) return;
    const heading = /^H[1-6]$/.test(el.tagName) || el.tagName === "SPAN";
    el.insertAdjacentHTML("afterbegin", `<span class="ic ${heading ? "ic-inline" : "ic-badge"}">${iconSVG(el.dataset.icon)}</span>`);
    if (heading) el.classList.add("has-ic");
  });
}

renderChrome();
initIcons();
initDots();
initLearn();
initChecks();
initQuiz();
initPlanner();
initCheckin();
initBuddy();
initReminders();
initDay();
initChecklists();
initBreath();

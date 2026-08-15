const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];
const FOCUS = {
  build: {
    name: "做能玩的切片",
    desc: "只做一件别人点开就能玩到的改动。不要同时开五个新功能。",
    checks: ["坐下并开始计时", "做出一个能玩到的改动", "用网页版自己当陌生人玩一遍"],
  },
  polish: {
    name: "冻结功能，只打磨",
    desc: "今天不加新东西。把一个循环里最劝退的地方修顺。",
    checks: ["不再加新功能", "打磨一处最容易让人关掉的地方", "确认网页打开后 10 秒内能开打"],
  },
  feedback: {
    name: "把网页发给人玩",
    desc: "链接要能直接玩。只问一个问题：卡在哪、当时想做什么。",
    checks: ["网页链接点开就能玩", "发给至少 3 个人，只问一个问题", "记下他们卡在哪，今天先不改"],
  },
  fix: {
    name: "只改重复出现的一处",
    desc: "三个人卡在同一处，就改那里。一个人说的画风先放着。",
    checks: ["找出至少两人卡住的同一处", "只改这一处", "改完自己再玩一遍"],
  },
  review: {
    name: "写十行复盘",
    desc: "看这周发出去几人、卡在哪、下周那块切片是什么。不补爆肝。",
    checks: ["写下发出去几人、卡在哪", "定下周要做的一个切片", "给做切片的晚上留出时间"],
  },
  free: {
    name: "自由安排",
    desc: "只做一件和游戏有关的事，做完写一句。",
    checks: ["开始计时", "只做一件和游戏有关的事", "结束时写下做了什么"],
  },
};

const TEMPLATE = {
  1: "build",
  2: "build",
  3: "polish",
  4: "feedback",
  5: "fix",
  6: "build",
  7: "review",
};

const STORAGE_KEY = "game-dev-planner-v1";

let state = emptyState();
let timer = null;
let editingDow = 1;
let usingServer = false;

function emptyState() {
  return {
    initialized: false,
    days: defaultDays("20:00", 90, true),
    logs: {},
    timer: null,
    snoozeUntil: null,
  };
}

function defaultDays(start, minutes, useTemplate) {
  const days = {};
  for (let d = 1; d <= 7; d++) {
    days[d] = {
      enabled: true,
      start,
      minutes,
      focus: useTemplate ? TEMPLATE[d] : "free",
    };
  }
  return days;
}

function todayDate() {
  const n = new Date();
  return [n.getFullYear(), pad(n.getMonth() + 1), pad(n.getDate())].join("-");
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function dowFromDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const js = new Date(y, m - 1, d).getDay();
  return js === 0 ? 7 : js;
}

function addDays(iso, delta) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return [dt.getFullYear(), pad(dt.getMonth() + 1), pad(dt.getDate())].join("-");
}

function parseHM(hm) {
  const [h, min] = hm.split(":").map(Number);
  return h * 60 + min;
}

function formatClock(date) {
  return `${WEEKDAYS[dowFromDate(date) - 1]}　${date.replace(/-/g, " / ")}`;
}

function todayPlan() {
  return (
    state.days[dowFromDate(todayDate())] || {
      enabled: false,
      start: "20:00",
      minutes: 90,
      focus: "free",
    }
  );
}

function todayLog() {
  const key = todayDate();
  if (!state.logs[key]) {
    state.logs[key] = { checks: [], note: "", status: "pending", minutes: 0 };
  }
  return state.logs[key];
}

function streakCount() {
  let n = 0;
  let cursor = todayDate();
  const log = state.logs[cursor];
  if (!log || log.status === "pending") cursor = addDays(cursor, -1);
  for (let i = 0; i < 400; i++) {
    const plan = state.days[dowFromDate(cursor)];
    const entry = state.logs[cursor];
    if (!plan || !plan.enabled) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (entry && (entry.status === "done" || entry.status === "rest")) {
      if (entry.status === "done") n += 1;
      cursor = addDays(cursor, -1);
      continue;
    }
    break;
  }
  return n;
}

async function loadState() {
  if (location.protocol !== "file:") {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.ok) {
        usingServer = true;
        const data = await res.json();
        state = { ...emptyState(), ...data };
        return;
      }
    } catch (_) {
      /* no local server */
    }
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      state = { ...emptyState(), ...JSON.parse(raw) };
    } catch (_) {
      state = emptyState();
    }
  }
}

async function saveState() {
  if (usingServer) {
    try {
      await fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      });
      return;
    } catch (_) {
      /* fall through */
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function render() {
  const date = todayDate();
  const plan = todayPlan();
  const log = todayLog();
  const focus = FOCUS[plan.focus] || FOCUS.free;

  document.getElementById("dateLine").textContent = formatClock(date);
  document.getElementById("streakNum").textContent = String(streakCount());
  document.getElementById("wizard").hidden = state.initialized;
  document.getElementById("noteInput").value = log.note || "";

  const kicker = document.getElementById("heroKicker");
  const title = document.getElementById("heroTitle");
  const desc = document.getElementById("heroDesc");
  const time = document.getElementById("heroTime");
  const actions = document.getElementById("heroActions");
  const doneBtn = document.getElementById("doneBtn");
  const restBtn = document.getElementById("restBtn");

  actions.innerHTML = "";

  if (!plan.enabled) {
    kicker.textContent = "今天休息";
    title.textContent = "没有排做游戏";
    desc.textContent = "空出来也可以。想做的话，点「改时间」把今天打开。";
    time.textContent = "";
    doneBtn.disabled = true;
    restBtn.disabled = true;
  } else if (log.status === "done") {
    kicker.textContent = "今天已经守住";
    title.textContent = focus.name;
    desc.textContent = log.note || "时间已经放下了。明天还用同一块晚上。";
    time.textContent = log.minutes ? `实际坐下 ${log.minutes} 分钟` : "";
    doneBtn.disabled = true;
    restBtn.disabled = true;
  } else if (log.status === "rest") {
    kicker.textContent = "今天请假";
    title.textContent = "先歇着";
    desc.textContent = "休息不断连续天数。明天按原计划回来即可。";
    time.textContent = "";
    doneBtn.disabled = true;
    restBtn.disabled = true;
  } else {
    kicker.textContent = "今天晚上";
    title.textContent = focus.name;
    desc.textContent = focus.desc;
    time.textContent = `${plan.start} 开始　·　${plan.minutes} 分钟`;
    doneBtn.disabled = false;
    restBtn.disabled = false;
    const start = document.createElement("button");
    start.type = "button";
    start.className = "primary-btn";
    start.textContent = state.timer && state.timer.running ? "回到计时" : "开始专注";
    start.addEventListener("click", startTimer);
    actions.appendChild(start);
  }

  renderChecks(focus, log);
  renderWeek();
  renderLogs();
  renderTimer();
}

function renderChecks(focus, log) {
  const ul = document.getElementById("checkList");
  ul.innerHTML = "";
  focus.checks.forEach((text, i) => {
    const li = document.createElement("li");
    const id = `ck-${i}`;
    li.innerHTML = `<label><input type="checkbox" id="${id}"> <span></span></label>`;
    li.querySelector("span").textContent = text;
    const box = li.querySelector("input");
    box.checked = Boolean(log.checks[i]);
    box.addEventListener("change", () => {
      log.checks[i] = box.checked;
      saveState();
    });
    ul.appendChild(li);
  });
}

function renderWeek() {
  const today = todayDate();
  const mondayOffset = dowFromDate(today) - 1;
  const monday = addDays(today, -mondayOffset);
  const ol = document.getElementById("weekList");
  ol.innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const iso = addDays(monday, i);
    const dow = i + 1;
    const plan = state.days[dow] || {
      enabled: false,
      start: "20:00",
      minutes: 90,
      focus: "free",
    };
    const log = state.logs[iso];
    const li = document.createElement("li");
    if (iso === today) li.classList.add("today");
    if (!plan.enabled) li.classList.add("off");
    const focusName = plan.enabled ? (FOCUS[plan.focus] || FOCUS.free).name : "休息";
    let mark = `${plan.start} · ${plan.minutes} 分`;
    if (!plan.enabled) mark = "不上";
    if (log && log.status === "done") mark = "已做完";
    if (log && log.status === "rest") mark = "请假";
    li.innerHTML = `<span class="dow">${WEEKDAYS[i]}</span><span>${focusName}</span><span class="meta">${mark}</span>`;
    li.addEventListener("click", () => openDayEdit(dow));
    ol.appendChild(li);
  }
}

function renderLogs() {
  const ul = document.getElementById("logList");
  ul.innerHTML = "";
  const dates = Object.keys(state.logs).sort().reverse().slice(0, 8);
  if (!dates.length) {
    ul.innerHTML = "<li>还没有留下记录。第一次做完点「今天做完了」。</li>";
    return;
  }
  dates.forEach((iso) => {
    const log = state.logs[iso];
    if (log.status === "pending" && !log.note) return;
    const li = document.createElement("li");
    const plan = state.days[dowFromDate(iso)] || { focus: "free" };
    const name = (FOCUS[plan.focus] || FOCUS.free).name;
    const tag = log.status === "done" ? "做完" : log.status === "rest" ? "休息" : "进行中";
    li.innerHTML = `<strong>${iso.slice(5)} · ${tag}</strong>　${name}${log.note ? " — " + escapeHtml(log.note) : ""}`;
    ul.appendChild(li);
  });
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function remainingSeconds() {
  if (!state.timer) return 0;
  const elapsed = state.timer.running
    ? Math.floor((Date.now() - state.timer.startedAt) / 1000)
    : 0;
  return Math.max(0, state.timer.remaining - elapsed);
}

function renderTimer() {
  const card = document.getElementById("timerCard");
  const digits = document.getElementById("timerDigits");
  const label = document.getElementById("timerLabel");
  const pauseBtn = document.getElementById("pauseBtn");
  if (!state.timer) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  const left = remainingSeconds();
  digits.textContent = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
  if (left <= 0) {
    label.textContent = "这块时间到了";
    pauseBtn.disabled = true;
    if (state.timer.running) finishTimer(true);
    return;
  }
  label.textContent = state.timer.running ? "专注中" : "已暂停";
  pauseBtn.disabled = false;
  pauseBtn.textContent = state.timer.running ? "暂停" : "继续";
}

function startTimer() {
  const plan = todayPlan();
  if (!plan.enabled) return;
  if (!state.timer || remainingSeconds() <= 0) {
    state.timer = {
      running: true,
      remaining: plan.minutes * 60,
      startedAt: Date.now(),
      date: todayDate(),
    };
  } else if (!state.timer.running) {
    state.timer.running = true;
    state.timer.startedAt = Date.now();
  }
  saveState();
  tick();
  render();
  requestNotify();
}

function togglePause() {
  if (!state.timer) return;
  if (state.timer.running) {
    state.timer.remaining = remainingSeconds();
    state.timer.running = false;
  } else {
    state.timer.running = true;
    state.timer.startedAt = Date.now();
  }
  saveState();
  renderTimer();
}

function resetTimer() {
  state.timer = null;
  saveState();
  render();
}

function finishTimer(playSound) {
  if (!state.timer) return;
  const used = Math.max(1, Math.round((todayPlan().minutes * 60 - remainingSeconds()) / 60));
  todayLog().minutes = Math.max(todayLog().minutes || 0, used);
  state.timer.running = false;
  state.timer.remaining = 0;
  saveState();
  renderTimer();
  if (playSound) chime();
  desktopNotify("做游戏的时间到了", "计时结束。去网页版自己玩一遍，再点「今天做完了」。");
}

function tick() {
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    if (!state.timer) return;
    renderTimer();
  }, 250);
}

function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    [0, 0.18, 0.36].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = i === 2 ? 660 : 520;
      g.gain.setValueAtTime(0.0001, now + t);
      g.gain.exponentialRampToValueAtTime(0.08, now + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.35);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now + t);
      o.stop(now + t + 0.4);
    });
  } catch (_) {
    /* ignore */
  }
}

function requestNotify() {
  if (!("Notification" in window)) return;
  if (Notification.permission === "default") Notification.requestPermission();
}

function desktopNotify(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch (_) {
    /* ignore */
  }
}

function markDone() {
  const log = todayLog();
  log.status = "done";
  log.note = document.getElementById("noteInput").value.trim();
  if (state.timer) {
    log.minutes = Math.max(log.minutes || 0, Math.round((todayPlan().minutes * 60 - remainingSeconds()) / 60));
    state.timer = null;
  }
  saveState();
  render();
}

function markRest() {
  const log = todayLog();
  log.status = "rest";
  log.note = document.getElementById("noteInput").value.trim() || "今天休息";
  state.timer = null;
  saveState();
  render();
}

function openDayEdit(dow) {
  editingDow = dow;
  const plan = state.days[dow] || {
    enabled: true,
    start: "20:00",
    minutes: 90,
    focus: "free",
  };
  document.getElementById("dayEdit").hidden = false;
  document.getElementById("dayEditTitle").textContent = `星期${WEEKDAYS[dow - 1]}`;
  document.getElementById("editEnabled").checked = plan.enabled;
  document.getElementById("editStart").value = plan.start;
  document.getElementById("editMinutes").value = plan.minutes;
  const select = document.getElementById("editFocus");
  select.innerHTML = Object.entries(FOCUS)
    .map(([k, v]) => `<option value="${k}">${v.name}</option>`)
    .join("");
  select.value = plan.focus;
}

function fillWizardDays() {
  const box = document.getElementById("wizDays");
  box.innerHTML = "";
  WEEKDAYS.forEach((label, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.className = "on";
    b.dataset.dow = String(i + 1);
    b.addEventListener("click", () => b.classList.toggle("on"));
    box.appendChild(b);
  });
}

function renderSettings() {
  const box = document.getElementById("settingsDays");
  box.innerHTML = "";
  for (let d = 1; d <= 7; d++) {
    const plan = state.days[d];
    const row = document.createElement("div");
    row.className = "set-row";
    row.innerHTML = `
      <input type="checkbox" data-k="enabled" ${plan.enabled ? "checked" : ""}>
      <span>周${WEEKDAYS[d - 1]}</span>
      <input type="time" data-k="start" value="${plan.start}">
      <input type="number" data-k="minutes" min="20" max="240" step="5" value="${plan.minutes}">
      <select data-k="focus"></select>
    `;
    const select = row.querySelector("select");
    select.innerHTML = Object.entries(FOCUS)
      .map(([k, v]) => `<option value="${k}" ${k === plan.focus ? "selected" : ""}>${v.name}</option>`)
      .join("");
    box.appendChild(row);
  }
}

function readSettingsForm() {
  const rows = [...document.querySelectorAll("#settingsDays .set-row")];
  rows.forEach((row, i) => {
    const d = i + 1;
    state.days[d] = {
      enabled: row.querySelector('[data-k="enabled"]').checked,
      start: row.querySelector('[data-k="start"]').value,
      minutes: Number(row.querySelector('[data-k="minutes"]').value) || 90,
      focus: row.querySelector('[data-k="focus"]').value,
    };
  });
}

function maybeRemind() {
  if (!state.initialized) return;
  const plan = todayPlan();
  const log = todayLog();
  if (!plan.enabled || log.status !== "pending") return;
  const now = new Date();
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const start = parseHM(plan.start);
  if (state.snoozeUntil && Date.now() < state.snoozeUntil) return;
  if (minutesNow === start || minutesNow === start - 5) {
    const key = `reminded-${todayDate()}-${minutesNow}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    desktopNotify(
      minutesNow === start ? "现在是做游戏的时间" : "五分钟后开始做游戏",
      `${plan.start} · ${(FOCUS[plan.focus] || FOCUS.free).name} · ${plan.minutes} 分钟`
    );
  }
}

function bind() {
  document.getElementById("settingsBtn").addEventListener("click", () => {
    renderSettings();
    document.getElementById("settings").hidden = false;
  });
  document.getElementById("closeSettings").addEventListener("click", () => {
    document.getElementById("settings").hidden = true;
  });
  document.getElementById("settingsForm").addEventListener("submit", (e) => {
    e.preventDefault();
    readSettingsForm();
    saveState();
    document.getElementById("settings").hidden = true;
    render();
  });
  document.getElementById("resetTemplate").addEventListener("click", () => {
    const sample = state.days[1];
    state.days = defaultDays(sample.start, sample.minutes, true);
    renderSettings();
  });
  document.getElementById("wizardForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const start = document.getElementById("wizStart").value;
    const minutes = Number(document.getElementById("wizMinutes").value) || 90;
    const useTemplate = document.getElementById("wizTemplate").checked;
    const days = defaultDays(start, minutes, useTemplate);
    document.querySelectorAll("#wizDays button").forEach((b) => {
      days[Number(b.dataset.dow)].enabled = b.classList.contains("on");
    });
    state.days = days;
    state.initialized = true;
    saveState();
    requestNotify();
    render();
  });
  document.getElementById("dayEditForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.days[editingDow] = {
      enabled: document.getElementById("editEnabled").checked,
      start: document.getElementById("editStart").value,
      minutes: Number(document.getElementById("editMinutes").value) || 90,
      focus: document.getElementById("editFocus").value,
    };
    document.getElementById("dayEdit").hidden = true;
    saveState();
    render();
  });
  document.getElementById("cancelDayEdit").addEventListener("click", () => {
    document.getElementById("dayEdit").hidden = true;
  });
  document.getElementById("doneBtn").addEventListener("click", markDone);
  document.getElementById("restBtn").addEventListener("click", markRest);
  document.getElementById("pauseBtn").addEventListener("click", togglePause);
  document.getElementById("resetBtn").addEventListener("click", resetTimer);
  document.getElementById("noteInput").addEventListener("change", () => {
    todayLog().note = document.getElementById("noteInput").value;
    saveState();
  });
  document.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || e.target.matches("input, textarea, select, button")) return;
    e.preventDefault();
    if (!state.timer) startTimer();
    else togglePause();
  });
}

async function main() {
  fillWizardDays();
  await loadState();
  if (state.timer && state.timer.date !== todayDate()) state.timer = null;
  bind();
  render();
  if (state.timer && state.timer.running) tick();
  setInterval(maybeRemind, 20000);
  maybeRemind();
}

main();

const STORAGE_KEYS = {
  tasks: "pomodoro.tasks",
  timer: "pomodoro.timer",
  theme: "pomodoro.theme",
  preferences: "pomodoro.preferences",
  stats: "pomodoro.stats"
};

const SPOTIFY_BRIDGE_URL = "http://127.0.0.1:4317";

const DEFAULT_DURATIONS = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60
};

const DURATION_LIMITS = {
  focus: { min: 1, max: 180 },
  short: { min: 1, max: 60 },
  long: { min: 1, max: 90 }
};

const DAILY_FOCUS_GOAL_MINUTES = 120;

const MODES = {
  focus: {
    label: "Focus",
    title: "Focus Timer",
    duration: DEFAULT_DURATIONS.focus,
    hint: "Ready for focused work",
    activeHint: "Deep work in progress"
  },
  short: {
    label: "Short Break",
    title: "Short Break",
    duration: DEFAULT_DURATIONS.short,
    hint: "Step away for a quick reset",
    activeHint: "Short break in progress"
  },
  long: {
    label: "Long Break",
    title: "Long Break",
    duration: DEFAULT_DURATIONS.long,
    hint: "Take a fuller recovery break",
    activeHint: "Long break in progress"
  }
};

const AMBIENT_SOUNDS = new Set(["rain", "brown", "cafe"]);

const state = {
  currentMode: "focus",
  remainingSeconds: MODES.focus.duration,
  isRunning: false,
  intervalId: null,
  endsAt: null,
  focusSessions: 0,
  spotifyPollId: null,
  durations: { ...DEFAULT_DURATIONS },
  preferences: {
    ambientSound: "rain",
    notificationsEnabled: false
  },
  stats: {
    focusMinutesByDate: {},
    focusSessionsByDate: {}
  },
  ambientNodes: [],
  ambientIntervals: [],
  isAmbientPlaying: false,
  tasks: []
};

let audioContext = null;

const MEDIA_ICONS = {
  previous: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="5" y="5" width="2.5" height="14" rx="1"></rect>
      <path d="M19 6.5 9 12l10 5.5z"></path>
    </svg>
  `,
  play: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5.75v12.5L18.5 12z"></path>
    </svg>
  `,
  pause: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 6h3.5v12H8z"></path>
      <path d="M12.5 6H16v12h-3.5z"></path>
    </svg>
  `,
  next: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="16.5" y="5" width="2.5" height="14" rx="1"></rect>
      <path d="m5 6.5 10 5.5-10 5.5z"></path>
    </svg>
  `,
  refresh: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20 6v5h-5"></path>
      <path d="M4 18v-5h5"></path>
      <path d="M18.5 9.1a7 7 0 0 0-11.2-2"></path>
      <path d="M5.5 14.9a7 7 0 0 0 11.2 2"></path>
    </svg>
  `,
  expand: `
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 3H3v5"></path>
      <path d="M3 3l6 6"></path>
      <path d="M16 3h5v5"></path>
      <path d="M21 3l-6 6"></path>
      <path d="M8 21H3v-5"></path>
      <path d="M3 21l6-6"></path>
      <path d="M16 21h5v-5"></path>
      <path d="M21 21l-6-6"></path>
    </svg>
  `
};

const elements = {
  timeDisplay: document.querySelector("#timeDisplay"),
  modeHint: document.querySelector("#modeHint"),
  timerTitle: document.querySelector("#timerTitle"),
  progressCircle: document.querySelector("#progressCircle"),
  modeButtons: document.querySelectorAll(".mode-button"),
  startButton: document.querySelector("#startButton"),
  pauseButton: document.querySelector("#pauseButton"),
  resetButton: document.querySelector("#resetButton"),
  focusModeButton: document.querySelector("#focusModeButton"),
  sessionCount: document.querySelector("#sessionCount"),
  cycleDots: document.querySelectorAll(".cycle-dot"),
  cycleLabel: document.querySelector("#cycleLabel"),
  suggestionBox: document.querySelector("#suggestionBox"),
  suggestionText: document.querySelector("#suggestionText"),
  suggestionButton: document.querySelector("#suggestionButton"),
  durationSettingsForm: document.querySelector("#durationSettingsForm"),
  focusDurationInput: document.querySelector("#focusDurationInput"),
  shortDurationInput: document.querySelector("#shortDurationInput"),
  longDurationInput: document.querySelector("#longDurationInput"),
  ambientSoundSelect: document.querySelector("#ambientSoundSelect"),
  ambientToggleButton: document.querySelector("#ambientToggleButton"),
  notificationToggleButton: document.querySelector("#notificationToggleButton"),
  notificationStatus: document.querySelector("#notificationStatus"),
  themeToggleButton: document.querySelector("#themeToggleButton"),
  themeToggleLabel: document.querySelector("#themeToggleLabel"),
  taskForm: document.querySelector("#taskForm"),
  taskInput: document.querySelector("#taskInput"),
  taskList: document.querySelector("#taskList"),
  emptyState: document.querySelector("#emptyState"),
  remainingCount: document.querySelector("#remainingCount"),
  clearCompletedButton: document.querySelector("#clearCompletedButton"),
  spotifyStatus: document.querySelector("#spotifyStatus"),
  spotifyArt: document.querySelector("#spotifyArt"),
  spotifyTrack: document.querySelector("#spotifyTrack"),
  spotifyArtist: document.querySelector("#spotifyArtist"),
  spotifyAlbum: document.querySelector("#spotifyAlbum"),
  spotifyPreviousButton: document.querySelector("#spotifyPreviousButton"),
  spotifyPlayPauseButton: document.querySelector("#spotifyPlayPauseButton"),
  spotifyNextButton: document.querySelector("#spotifyNextButton"),
  spotifyRefreshButton: document.querySelector("#spotifyRefreshButton"),
  statsDateLabel: document.querySelector("#statsDateLabel"),
  todayFocusMinutes: document.querySelector("#todayFocusMinutes"),
  todayCompletedTasks: document.querySelector("#todayCompletedTasks"),
  currentStreak: document.querySelector("#currentStreak"),
  focusGoalText: document.querySelector("#focusGoalText"),
  focusGoalFill: document.querySelector("#focusGoalFill"),
  taskCompletionText: document.querySelector("#taskCompletionText"),
  taskCompletionFill: document.querySelector("#taskCompletionFill"),
  todaySessionCount: document.querySelector("#todaySessionCount"),
  todaySessionDots: document.querySelector("#todaySessionDots"),
  miniTimer: document.querySelector("#miniTimer"),
  miniTimerMode: document.querySelector("#miniTimerMode"),
  miniTimerTime: document.querySelector("#miniTimerTime"),
  miniTimerToggleButton: document.querySelector("#miniTimerToggleButton"),
  miniTimerResetButton: document.querySelector("#miniTimerResetButton")
};

const circumference = 2 * Math.PI * Number(elements.progressCircle.getAttribute("r"));
elements.progressCircle.style.strokeDasharray = `${circumference}`;
elements.progressCircle.style.strokeDashoffset = "0";

initTheme();
loadState();
initSpotifyControlIcons();
initFeatureControls();
bindEvents();
restoreRunningTimer();
renderTimer();
renderTasks();
renderStats();
updateMiniTimerVisibility();
initSpotifyBridge();

function bindEvents() {
  elements.startButton.addEventListener("click", startTimer);
  elements.pauseButton.addEventListener("click", pauseTimer);
  elements.resetButton.addEventListener("click", resetTimer);
  elements.focusModeButton.addEventListener("click", toggleFocusMode);
  elements.themeToggleButton.addEventListener("click", toggleTheme);
  elements.suggestionButton.addEventListener("click", useSuggestedMode);
  elements.durationSettingsForm.addEventListener("submit", saveDurationSettings);
  elements.ambientSoundSelect.addEventListener("change", handleAmbientSoundChange);
  elements.ambientToggleButton.addEventListener("click", toggleAmbientSound);
  elements.notificationToggleButton.addEventListener("click", toggleNotifications);
  elements.taskForm.addEventListener("submit", addTask);
  elements.clearCompletedButton.addEventListener("click", clearCompletedTasks);
  elements.spotifyRefreshButton.addEventListener("click", pollSpotifyNow);
  elements.spotifyPreviousButton.addEventListener("click", () => sendSpotifyCommand("previous"));
  elements.spotifyPlayPauseButton.addEventListener("click", () => sendSpotifyCommand("play-pause"));
  elements.spotifyNextButton.addEventListener("click", () => sendSpotifyCommand("next"));
  elements.miniTimerToggleButton.addEventListener("click", toggleTimerFromMini);
  elements.miniTimerResetButton.addEventListener("click", resetTimer);
  window.addEventListener("scroll", updateMiniTimerVisibility, { passive: true });
  window.addEventListener("resize", updateMiniTimerVisibility);
  document.addEventListener("fullscreenchange", handleFullscreenChange);

  elements.modeButtons.forEach((button) => {
    button.addEventListener("click", () => switchMode(button.dataset.mode));
  });
}

function initSpotifyControlIcons() {
  setIconButton(elements.spotifyPreviousButton, "previous", "Previous track");
  setIconButton(elements.spotifyNextButton, "next", "Next track");
  setIconButton(elements.spotifyRefreshButton, "refresh", "Refresh Spotify");
  setIconButton(elements.miniTimerResetButton, "refresh", "Reset timer");
  renderSpotifyPlayPauseButton(false);
  renderMiniTimerToggleButton(false);
}

function setIconButton(button, iconName, label) {
  button.innerHTML = `${MEDIA_ICONS[iconName]}<span class="sr-only">${label}</span>`;
  button.setAttribute("aria-label", label);
  button.title = label;
}

function renderSpotifyPlayPauseButton(isPlaying) {
  const label = isPlaying ? "Pause" : "Play";
  setIconButton(elements.spotifyPlayPauseButton, isPlaying ? "pause" : "play", label);
}

function renderMiniTimerToggleButton(isRunning) {
  const label = isRunning ? "Pause timer" : "Start timer";
  setIconButton(elements.miniTimerToggleButton, isRunning ? "pause" : "play", label);
}

function initFeatureControls() {
  renderDurationInputs();
  elements.ambientSoundSelect.value = state.preferences.ambientSound;
  renderAmbientControls();
  renderNotificationControls();
}

function initTheme() {
  const requestedTheme = new URLSearchParams(window.location.search).get("theme");
  const savedTheme = readStorage(STORAGE_KEYS.theme, "");
  const preferredTheme = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
  const theme = requestedTheme === "light" || requestedTheme === "dark"
    ? requestedTheme
    : savedTheme === "light" || savedTheme === "dark"
      ? savedTheme
      : preferredTheme;

  applyTheme(theme);
}

function toggleTheme() {
  const currentTheme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const nextTheme = currentTheme === "light" ? "dark" : "light";

  playKeyboardClickSound();
  applyTheme(nextTheme);
  saveTheme(nextTheme);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  elements.themeToggleLabel.textContent = theme === "light" ? "DK" : "LT";
  elements.themeToggleButton.setAttribute(
    "aria-label",
    theme === "light" ? "Switch to dark mode" : "Switch to light mode"
  );
}

function saveTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
  } catch {
    // Theme falls back to system preference if storage is unavailable.
  }
}

function loadState() {
  const savedTimer = readStorage(STORAGE_KEYS.timer, {});
  const savedPreferences = readStorage(STORAGE_KEYS.preferences, {});
  const savedStats = readStorage(STORAGE_KEYS.stats, {});
  const savedTasks = readStorage(STORAGE_KEYS.tasks, []);

  state.durations = sanitizeDurations(savedPreferences.durations || savedTimer.durations);
  applyDurations(state.durations);
  state.preferences = {
    durations: state.durations,
    ambientSound: AMBIENT_SOUNDS.has(savedPreferences.ambientSound) ? savedPreferences.ambientSound : "rain",
    notificationsEnabled: Boolean(savedPreferences.notificationsEnabled)
  };
  state.stats = sanitizeStats(savedStats);

  if (!canUseNotifications() || Notification.permission !== "granted") {
    state.preferences.notificationsEnabled = false;
  }

  if (MODES[savedTimer.currentMode]) {
    state.currentMode = savedTimer.currentMode;
  }

  state.focusSessions = Number.isInteger(savedTimer.focusSessions)
    ? Math.max(0, savedTimer.focusSessions)
    : 0;

  state.remainingSeconds = Number.isFinite(savedTimer.remainingSeconds)
    ? clamp(savedTimer.remainingSeconds, 0, MODES[state.currentMode].duration)
    : MODES[state.currentMode].duration;

  if (savedTimer.isRunning && Number.isFinite(savedTimer.endsAt)) {
    state.isRunning = true;
    state.endsAt = savedTimer.endsAt;
    state.remainingSeconds = clamp(getRemainingSeconds(), 0, MODES[state.currentMode].duration);
  }

  state.tasks = Array.isArray(savedTasks)
    ? savedTasks
      .filter((task) => task && typeof task.text === "string")
      .map((task) => ({
        id: task.id || createTaskId(),
        text: task.text,
        completed: Boolean(task.completed),
        createdAt: Number.isFinite(task.createdAt) ? task.createdAt : Date.now(),
        completedAt: Number.isFinite(task.completedAt) ? task.completedAt : null
      }))
    : [];
}

function restoreRunningTimer() {
  if (!state.isRunning) return;

  if (state.remainingSeconds <= 0) {
    completeTimer({ playSound: false });
    return;
  }

  state.intervalId = window.setInterval(updateTimerTick, 250);
}

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function sanitizeDurations(rawDurations = {}) {
  return {
    focus: sanitizeDurationSeconds(rawDurations.focus, "focus"),
    short: sanitizeDurationSeconds(rawDurations.short, "short"),
    long: sanitizeDurationSeconds(rawDurations.long, "long")
  };
}

function sanitizeDurationSeconds(value, mode) {
  const limits = DURATION_LIMITS[mode];
  const defaultSeconds = DEFAULT_DURATIONS[mode];
  const seconds = Number(value);

  if (!Number.isFinite(seconds)) {
    return defaultSeconds;
  }

  return clamp(Math.round(seconds / 60) * 60, limits.min * 60, limits.max * 60);
}

function applyDurations(durations) {
  Object.keys(MODES).forEach((mode) => {
    MODES[mode].duration = durations[mode];
  });
}

function readDurationInput(input, mode) {
  const limits = DURATION_LIMITS[mode];
  const minutes = Number(input.value);

  if (!Number.isFinite(minutes)) {
    return DEFAULT_DURATIONS[mode];
  }

  return clamp(Math.round(minutes), limits.min, limits.max) * 60;
}

function renderDurationInputs() {
  elements.focusDurationInput.value = secondsToMinutes(state.durations.focus);
  elements.shortDurationInput.value = secondsToMinutes(state.durations.short);
  elements.longDurationInput.value = secondsToMinutes(state.durations.long);
}

function saveDurationSettings(event) {
  event.preventDefault();

  const nextDurations = {
    focus: readDurationInput(elements.focusDurationInput, "focus"),
    short: readDurationInput(elements.shortDurationInput, "short"),
    long: readDurationInput(elements.longDurationInput, "long")
  };

  state.durations = nextDurations;
  state.preferences.durations = nextDurations;
  applyDurations(nextDurations);

  if (state.isRunning) {
    state.remainingSeconds = Math.min(getRemainingSeconds(), MODES[state.currentMode].duration);
    state.endsAt = Date.now() + state.remainingSeconds * 1000;
  } else {
    state.remainingSeconds = MODES[state.currentMode].duration;
  }

  hideSuggestion();
  renderDurationInputs();
  savePreferences();
  saveTimerState();
  renderTimer();
}

function secondsToMinutes(seconds) {
  return Math.max(1, Math.round(seconds / 60));
}

function sanitizeStats(rawStats = {}) {
  return {
    focusMinutesByDate: sanitizeDateNumberMap(rawStats.focusMinutesByDate),
    focusSessionsByDate: sanitizeDateNumberMap(rawStats.focusSessionsByDate)
  };
}

function sanitizeDateNumberMap(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([date, amount]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(amount))
      .map(([date, amount]) => [date, Math.max(0, Math.round(amount))])
  );
}

function saveTimerState() {
  try {
    localStorage.setItem(
      STORAGE_KEYS.timer,
      JSON.stringify({
        currentMode: state.currentMode,
        remainingSeconds: state.remainingSeconds,
        focusSessions: state.focusSessions,
        isRunning: state.isRunning,
        endsAt: state.endsAt,
        durations: state.durations
      })
    );
  } catch {
    // The app still works if storage is unavailable.
  }
}

function savePreferences() {
  try {
    localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(state.preferences));
  } catch {
    // Preferences fall back to defaults if storage is unavailable.
  }
}

function saveStats() {
  try {
    localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(state.stats));
  } catch {
    // Stats remain in memory if storage is unavailable.
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(state.tasks));
  } catch {
    // The app still works if storage is unavailable.
  }
}

function startTimer() {
  if (state.isRunning || state.remainingSeconds <= 0) return;

  const context = prepareAudioContext();
  if (context && context.state === "suspended") {
    context.resume();
  }

  hideSuggestion();
  state.isRunning = true;
  state.endsAt = Date.now() + state.remainingSeconds * 1000;
  state.intervalId = window.setInterval(updateTimerTick, 250);
  saveTimerState();
  updateTimerTick();
}

function pauseTimer() {
  if (!state.isRunning) return;

  clearTimerInterval();
  state.remainingSeconds = getRemainingSeconds();
  state.isRunning = false;
  state.endsAt = null;
  saveTimerState();
  renderTimer();
}

function resetTimer() {
  clearTimerInterval();
  state.isRunning = false;
  state.endsAt = null;
  state.remainingSeconds = MODES[state.currentMode].duration;
  hideSuggestion();
  saveTimerState();
  renderTimer();
}

function switchMode(mode) {
  if (!MODES[mode]) return;

  clearTimerInterval();
  state.currentMode = mode;
  state.remainingSeconds = MODES[mode].duration;
  state.isRunning = false;
  state.endsAt = null;
  hideSuggestion();
  saveTimerState();
  renderTimer();
}

function updateTimerTick() {
  state.remainingSeconds = getRemainingSeconds();

  if (state.remainingSeconds <= 0) {
    completeTimer();
    return;
  }

  renderTimer();
}

function getRemainingSeconds() {
  if (!state.endsAt) return state.remainingSeconds;
  return Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000));
}

function completeTimer(options = {}) {
  const shouldPlaySound = options.playSound !== false;

  clearTimerInterval();
  state.isRunning = false;
  state.endsAt = null;
  state.remainingSeconds = 0;

  if (shouldPlaySound) {
    playNotificationSound();
  }

  sendTimerNotification(state.currentMode);

  if (state.currentMode === "focus") {
    state.focusSessions += 1;
    addFocusSessionStats(MODES.focus.duration);
    const suggestedMode = state.focusSessions % 4 === 0 ? "long" : "short";
    saveTimerState();
    renderTimer();
    renderStats();
    showModeSuggestion(
      suggestedMode,
      suggestedMode === "long"
        ? "Four focus sessions complete. A long break is suggested."
        : "Focus session complete. A short break is suggested."
    );
    return;
  }

  saveTimerState();
  renderTimer();
  renderStats();
  showModeSuggestion("focus", "Break complete. Return to focus when you are ready.");
}

function clearTimerInterval() {
  if (state.intervalId) {
    window.clearInterval(state.intervalId);
    state.intervalId = null;
  }
}

function showModeSuggestion(mode, message) {
  elements.suggestionBox.dataset.mode = mode;
  elements.suggestionText.textContent = message;
  elements.suggestionButton.textContent = `Switch to ${MODES[mode].label}`;
  elements.suggestionBox.hidden = false;
}

function hideSuggestion() {
  elements.suggestionBox.hidden = true;
  elements.suggestionBox.removeAttribute("data-mode");
}

function useSuggestedMode() {
  const suggestedMode = elements.suggestionBox.dataset.mode;
  if (suggestedMode) {
    switchMode(suggestedMode);
  }
}

function renderTimer() {
  const mode = MODES[state.currentMode];
  const progress = 1 - state.remainingSeconds / mode.duration;
  const offset = circumference * clamp(progress, 0, 1);

  elements.timeDisplay.textContent = formatTime(state.remainingSeconds);
  elements.modeHint.textContent = state.isRunning ? mode.activeHint : mode.hint;
  elements.timerTitle.textContent = mode.title;
  elements.progressCircle.style.strokeDashoffset = `${offset}`;
  elements.startButton.disabled = state.isRunning || state.remainingSeconds <= 0;
  elements.pauseButton.disabled = !state.isRunning;
  elements.sessionCount.textContent = state.focusSessions;

  elements.modeButtons.forEach((button) => {
    const isActive = button.dataset.mode === state.currentMode;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-selected", String(isActive));
  });

  renderCycleMeter();
  renderMiniTimer();
}

function toggleTimerFromMini() {
  if (state.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
}

function renderMiniTimer() {
  elements.miniTimerMode.textContent = MODES[state.currentMode].label;
  elements.miniTimerTime.textContent = formatTime(state.remainingSeconds);
  renderMiniTimerToggleButton(state.isRunning);
  updateMiniTimerVisibility();
}

function updateMiniTimerVisibility() {
  const isFocusMode = document.body.classList.contains("focus-mode");
  const shouldShow = window.scrollY > 360 && !isFocusMode;
  elements.miniTimer.hidden = !shouldShow;
}

async function toggleFocusMode() {
  const shouldEnter = !document.body.classList.contains("focus-mode");

  setFocusMode(shouldEnter);

  if (shouldEnter && document.documentElement.requestFullscreen) {
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // Focus view still works when fullscreen is blocked or unsupported.
    }
  } else if (!shouldEnter && document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {
      // The CSS-only focus view has already been exited.
    }
  }
}

function setFocusMode(isActive) {
  document.body.classList.toggle("focus-mode", isActive);
  elements.focusModeButton.textContent = isActive ? "Exit focus" : "Focus view";
  elements.focusModeButton.setAttribute("aria-pressed", String(isActive));
  updateMiniTimerVisibility();
}

function handleFullscreenChange() {
  if (!document.fullscreenElement && document.body.classList.contains("focus-mode")) {
    setFocusMode(false);
  }
}

function renderCycleMeter() {
  const completedInCycle = state.focusSessions % 4;
  const visibleCount = completedInCycle === 0 && state.focusSessions > 0 ? 4 : completedInCycle;

  elements.cycleDots.forEach((dot, index) => {
    dot.classList.toggle("filled", index < visibleCount);
  });

  elements.cycleLabel.textContent =
    visibleCount === 4 ? "Long break earned" : `${visibleCount} of 4 before a long break`;
}

function addFocusSessionStats(durationSeconds) {
  const today = getLocalDateKey();
  const minutes = Math.max(1, Math.round(durationSeconds / 60));

  state.stats.focusMinutesByDate[today] = (state.stats.focusMinutesByDate[today] || 0) + minutes;
  state.stats.focusSessionsByDate[today] = (state.stats.focusSessionsByDate[today] || 0) + 1;
  saveStats();
}

function renderStats() {
  const today = getLocalDateKey();
  const focusMinutes = state.stats.focusMinutesByDate[today] || 0;
  const completedTasks = getCompletedTasksToday();
  const taskTotals = getTaskTotalsToday();
  const taskCompletion = taskTotals.total > 0 ? Math.round((completedTasks / taskTotals.total) * 100) : 0;
  const focusGoalProgress = clamp((focusMinutes / DAILY_FOCUS_GOAL_MINUTES) * 100, 0, 100);
  const todaySessions = state.stats.focusSessionsByDate[today] || 0;

  elements.statsDateLabel.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric"
  }).format(new Date());
  elements.todayFocusMinutes.textContent = focusMinutes;
  elements.todayCompletedTasks.textContent = completedTasks;
  elements.currentStreak.textContent = getCurrentStreak();
  elements.focusGoalText.textContent = `${focusMinutes} / ${DAILY_FOCUS_GOAL_MINUTES} min`;
  elements.focusGoalFill.style.width = `${focusGoalProgress}%`;
  elements.taskCompletionText.textContent =
    taskTotals.total > 0 ? `${completedTasks}/${taskTotals.total} done` : "No tasks yet";
  elements.taskCompletionFill.style.width = `${taskCompletion}%`;
  elements.todaySessionCount.textContent = `${todaySessions} ${todaySessions === 1 ? "session" : "sessions"} today`;
  renderTodaySessionDots(todaySessions);
}

function getCompletedTasksToday() {
  const today = getLocalDateKey();

  return state.tasks.filter((task) =>
    task.completed && task.completedAt && getLocalDateKey(new Date(task.completedAt)) === today
  ).length;
}

function getTaskTotalsToday() {
  const today = getLocalDateKey();
  const total = state.tasks.filter((task) => {
    const createdToday = task.createdAt && getLocalDateKey(new Date(task.createdAt)) === today;
    const completedToday = task.completedAt && getLocalDateKey(new Date(task.completedAt)) === today;
    return createdToday || completedToday;
  }).length;

  return { total };
}

function renderTodaySessionDots(sessionCount) {
  const visibleDots = Math.max(4, Math.min(8, sessionCount || 4));
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < visibleDots; index += 1) {
    const dot = document.createElement("span");
    dot.className = index < sessionCount ? "filled" : "";
    fragment.append(dot);
  }

  elements.todaySessionDots.replaceChildren(fragment);
}

function getCurrentStreak() {
  let streak = 0;
  const cursor = new Date();

  while (state.stats.focusMinutesByDate[getLocalDateKey(cursor)] > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return streak;
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function playNotificationSound() {
  const audioContext = prepareAudioContext();
  if (!audioContext) return;

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  const now = audioContext.currentTime + 0.02;
  const notes = [660, 880, 740];

  notes.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const startTime = now + index * 0.16;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.12, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.32);
  });
}

async function toggleNotifications() {
  if (!canUseNotifications()) {
    state.preferences.notificationsEnabled = false;
    savePreferences();
    renderNotificationControls("Browser alerts unavailable");
    return;
  }

  if (Notification.permission === "granted") {
    state.preferences.notificationsEnabled = !state.preferences.notificationsEnabled;
    savePreferences();
    renderNotificationControls();
    return;
  }

  if (Notification.permission === "denied") {
    state.preferences.notificationsEnabled = false;
    savePreferences();
    renderNotificationControls("Alerts blocked in browser");
    return;
  }

  let permission = "denied";

  try {
    permission = await Notification.requestPermission();
  } catch {
    permission = "denied";
  }

  state.preferences.notificationsEnabled = permission === "granted";
  savePreferences();
  renderNotificationControls();
}

function canUseNotifications() {
  return "Notification" in window;
}

function renderNotificationControls(forcedMessage = "") {
  const canNotify = canUseNotifications();
  const isAllowed = canNotify && Notification.permission === "granted";
  const isEnabled = isAllowed && state.preferences.notificationsEnabled;

  elements.notificationToggleButton.disabled = !canNotify || (canNotify && Notification.permission === "denied");
  elements.notificationToggleButton.textContent = isEnabled ? "Disable alerts" : "Enable alerts";
  elements.notificationToggleButton.setAttribute("aria-pressed", String(isEnabled));

  if (forcedMessage) {
    elements.notificationStatus.textContent = forcedMessage;
  } else if (!canNotify) {
    elements.notificationStatus.textContent = "Browser alerts unavailable";
  } else if (Notification.permission === "denied") {
    elements.notificationStatus.textContent = "Alerts blocked in browser";
  } else if (isEnabled) {
    elements.notificationStatus.textContent = "Browser alerts on";
  } else {
    elements.notificationStatus.textContent = "Browser alerts off";
  }
}

function sendTimerNotification(modeKey) {
  if (
    !state.preferences.notificationsEnabled ||
    !canUseNotifications() ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  const mode = MODES[modeKey];
  const title = `${mode.label} complete`;
  const body = modeKey === "focus"
    ? "Focus session finished. Break time."
    : "Break finished. Ready to focus.";

  try {
    new Notification(title, {
      body,
      icon: "favicon.svg",
      badge: "favicon.svg"
    });
  } catch {
    // Notification support varies for local files; the sound still fires.
  }
}

function playKeyboardClickSound() {
  const audioContext = prepareAudioContext();
  if (!audioContext) return;

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  const now = audioContext.currentTime;
  const bufferSize = Math.max(1, Math.floor(audioContext.sampleRate * 0.018));
  const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
  const samples = noiseBuffer.getChannelData(0);

  for (let index = 0; index < bufferSize; index += 1) {
    const fade = 1 - index / bufferSize;
    samples[index] = (Math.random() * 2 - 1) * fade;
  }

  const noise = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  const tick = audioContext.createOscillator();
  const tickGain = audioContext.createGain();

  noise.buffer = noiseBuffer;
  filter.type = "highpass";
  filter.frequency.setValueAtTime(1400, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

  tick.type = "square";
  tick.frequency.setValueAtTime(1650, now);
  tickGain.gain.setValueAtTime(0.0001, now);
  tickGain.gain.exponentialRampToValueAtTime(0.045, now + 0.003);
  tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioContext.destination);
  tick.connect(tickGain);
  tickGain.connect(audioContext.destination);

  noise.start(now);
  noise.stop(now + 0.045);
  tick.start(now);
  tick.stop(now + 0.032);
}

function prepareAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;

  if (!audioContext) {
    audioContext = new AudioContext();
  }

  return audioContext;
}

function handleAmbientSoundChange() {
  const selectedSound = elements.ambientSoundSelect.value;
  state.preferences.ambientSound = AMBIENT_SOUNDS.has(selectedSound) ? selectedSound : "rain";
  savePreferences();

  if (state.isAmbientPlaying) {
    startAmbientSound(state.preferences.ambientSound);
  } else {
    renderAmbientControls();
  }
}

function toggleAmbientSound() {
  if (state.isAmbientPlaying) {
    stopAmbientSound();
    return;
  }

  startAmbientSound(state.preferences.ambientSound);
}

function startAmbientSound(soundType) {
  const context = prepareAudioContext();
  if (!context) return;

  if (context.state === "suspended") {
    context.resume();
  }

  stopAmbientSound({ render: false });

  const masterGain = context.createGain();
  masterGain.gain.setValueAtTime(0.0001, context.currentTime);
  masterGain.gain.exponentialRampToValueAtTime(0.22, context.currentTime + 0.25);
  masterGain.connect(context.destination);
  state.ambientNodes.push(masterGain);

  if (soundType === "brown") {
    createBrownNoise(context, masterGain);
  } else if (soundType === "cafe") {
    createCafeHum(context, masterGain);
  } else {
    createRainNoise(context, masterGain);
  }

  state.isAmbientPlaying = true;
  renderAmbientControls();
}

function stopAmbientSound(options = {}) {
  const shouldRender = options.render !== false;

  state.ambientIntervals.forEach((intervalId) => window.clearInterval(intervalId));
  state.ambientIntervals = [];

  state.ambientNodes.forEach((node) => {
    try {
      if (typeof node.stop === "function") {
        node.stop();
      }
      if (typeof node.disconnect === "function") {
        node.disconnect();
      }
      if ("onaudioprocess" in node) {
        node.onaudioprocess = null;
      }
    } catch {
      // Some audio nodes are already stopped by the time cleanup runs.
    }
  });

  state.ambientNodes = [];
  state.isAmbientPlaying = false;

  if (shouldRender) {
    renderAmbientControls();
  }
}

function renderAmbientControls() {
  elements.ambientSoundSelect.value = state.preferences.ambientSound;
  elements.ambientToggleButton.textContent = state.isAmbientPlaying ? "Stop sound" : "Start sound";
  elements.ambientToggleButton.setAttribute("aria-pressed", String(state.isAmbientPlaying));
}

function createBrownNoise(context, destination) {
  const noise = createNoiseProcessor(context, "brown");
  const lowpass = context.createBiquadFilter();
  const gain = context.createGain();

  lowpass.type = "lowpass";
  lowpass.frequency.value = 520;
  gain.gain.value = 0.82;

  noise.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(destination);
  state.ambientNodes.push(noise, lowpass, gain);
}

function createRainNoise(context, destination) {
  const noise = createNoiseProcessor(context, "white");
  const highpass = context.createBiquadFilter();
  const bandpass = context.createBiquadFilter();
  const gain = context.createGain();

  highpass.type = "highpass";
  highpass.frequency.value = 900;
  bandpass.type = "bandpass";
  bandpass.frequency.value = 3200;
  bandpass.Q.value = 0.75;
  gain.gain.value = 0.36;

  noise.connect(highpass);
  highpass.connect(bandpass);
  bandpass.connect(gain);
  gain.connect(destination);
  state.ambientNodes.push(noise, highpass, bandpass, gain);

  const rainDropInterval = window.setInterval(() => {
    if (Math.random() > 0.58) {
      playFilteredClick(context, destination, 1800 + Math.random() * 2600, 0.055);
    }
  }, 520);
  state.ambientIntervals.push(rainDropInterval);
}

function createCafeHum(context, destination) {
  const murmur = createNoiseProcessor(context, "brown");
  const lowpass = context.createBiquadFilter();
  const murmurGain = context.createGain();
  const lowHum = context.createOscillator();
  const lowHumGain = context.createGain();
  const roomHum = context.createOscillator();
  const roomHumGain = context.createGain();

  lowpass.type = "lowpass";
  lowpass.frequency.value = 760;
  murmurGain.gain.value = 0.34;

  lowHum.type = "sine";
  lowHum.frequency.value = 96;
  lowHumGain.gain.value = 0.05;

  roomHum.type = "sine";
  roomHum.frequency.value = 192;
  roomHumGain.gain.value = 0.018;

  murmur.connect(lowpass);
  lowpass.connect(murmurGain);
  murmurGain.connect(destination);
  lowHum.connect(lowHumGain);
  lowHumGain.connect(destination);
  roomHum.connect(roomHumGain);
  roomHumGain.connect(destination);
  lowHum.start();
  roomHum.start();

  state.ambientNodes.push(murmur, lowpass, murmurGain, lowHum, lowHumGain, roomHum, roomHumGain);

  const cupInterval = window.setInterval(() => {
    if (Math.random() > 0.72) {
      playFilteredClick(context, destination, 5200 + Math.random() * 1800, 0.035);
    }
  }, 1400);
  state.ambientIntervals.push(cupInterval);
}

function createNoiseProcessor(context, type) {
  const processor = context.createScriptProcessor(2048, 1, 1);
  let brown = 0;

  processor.onaudioprocess = (event) => {
    const output = event.outputBuffer.getChannelData(0);

    for (let index = 0; index < output.length; index += 1) {
      const white = Math.random() * 2 - 1;

      if (type === "brown") {
        brown = (brown + 0.02 * white) / 1.02;
        output[index] = brown * 3.5;
      } else {
        output[index] = white * 0.42;
      }
    }
  };

  return processor;
}

function playFilteredClick(context, destination, frequency, volume) {
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const now = context.currentTime;

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(frequency, now);
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 10;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  oscillator.addEventListener("ended", () => {
    oscillator.disconnect();
    filter.disconnect();
    gain.disconnect();
  });
  oscillator.start(now);
  oscillator.stop(now + 0.14);
}

function addTask(event) {
  event.preventDefault();

  const text = elements.taskInput.value.trim().replace(/\s+/g, " ");
  if (!text) {
    elements.taskInput.value = "";
    return;
  }

  state.tasks.unshift({
    id: createTaskId(),
    text,
    completed: false,
    createdAt: Date.now(),
    completedAt: null
  });

  elements.taskInput.value = "";
  saveTasks();
  renderTasks();
}

function toggleTask(taskId) {
  state.tasks = state.tasks.map((task) => {
    if (task.id !== taskId) return task;

    const isCompleted = !task.completed;
    return {
      ...task,
      completed: isCompleted,
      completedAt: isCompleted ? Date.now() : null
    };
  });
  saveTasks();
  renderTasks();
}

function deleteTask(taskId) {
  state.tasks = state.tasks.filter((task) => task.id !== taskId);
  saveTasks();
  renderTasks();
}

function clearCompletedTasks() {
  state.tasks = state.tasks.filter((task) => !task.completed);
  saveTasks();
  renderTasks();
}

function renderTasks() {
  const fragment = document.createDocumentFragment();

  state.tasks.forEach((task) => {
    const item = document.createElement("li");
    item.className = `task-item${task.completed ? " completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.className = "task-checkbox";
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `Mark ${task.text} as ${task.completed ? "incomplete" : "complete"}`);
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const text = document.createElement("span");
    text.className = "task-text";
    text.textContent = task.text;

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-task";
    deleteButton.type = "button";
    deleteButton.innerHTML = "&times;";
    deleteButton.setAttribute("aria-label", `Delete ${task.text}`);
    deleteButton.addEventListener("click", () => deleteTask(task.id));

    item.append(checkbox, text, deleteButton);
    fragment.append(item);
  });

  elements.taskList.replaceChildren(fragment);

  const remainingTasks = state.tasks.filter((task) => !task.completed).length;
  const completedTasks = state.tasks.length - remainingTasks;

  elements.emptyState.hidden = state.tasks.length > 0;
  elements.remainingCount.textContent = `${remainingTasks} ${remainingTasks === 1 ? "left" : "left"}`;
  elements.clearCompletedButton.disabled = completedTasks === 0;
  renderStats();
}

function initSpotifyBridge() {
  pollSpotifyNow();
  state.spotifyPollId = window.setInterval(pollSpotifyNow, 4000);
}

async function pollSpotifyNow() {
  try {
    const response = await fetch(`${SPOTIFY_BRIDGE_URL}/now-playing`, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`Bridge returned ${response.status}`);
    }

    const data = await response.json();
    renderSpotifyState(data);
  } catch {
    renderSpotifyOffline("Bridge offline");
  }
}

async function sendSpotifyCommand(action) {
  setSpotifyControlsDisabled(true);

  try {
    const response = await fetch(`${SPOTIFY_BRIDGE_URL}/control`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ action })
    });

    const data = await response.json();
    renderSpotifyState(data);
  } catch {
    renderSpotifyOffline("Bridge offline");
  }
}

function renderSpotifyState(data) {
  if (!data || !data.available) {
    renderSpotifyOffline(data && data.message ? data.message : "Spotify unavailable");
    return;
  }

  const title = data.title || "Unknown track";
  const artist = data.artist || "Unknown artist";
  const album = data.album || "Spotify desktop";
  const status = data.status || "Connected";

  elements.spotifyStatus.textContent = status;
  elements.spotifyStatus.classList.add("connected");
  elements.spotifyStatus.classList.remove("error");
  elements.spotifyTrack.textContent = title;
  elements.spotifyArtist.textContent = artist;
  elements.spotifyAlbum.textContent = album;
  renderSpotifyPlayPauseButton(Boolean(data.is_playing));
  setSpotifyControlsDisabled(false);
  renderSpotifyArt(data.art_url, title, artist);
}

function renderSpotifyOffline(message) {
  elements.spotifyStatus.textContent = message;
  elements.spotifyStatus.classList.remove("connected");
  elements.spotifyStatus.classList.add("error");
  elements.spotifyTrack.textContent = "No track detected";
  elements.spotifyArtist.textContent = "Start Spotify and run the local bridge.";
  elements.spotifyAlbum.textContent = "python3 spotify_bridge.py";
  renderSpotifyPlayPauseButton(false);
  setSpotifyControlsDisabled(true);
  renderSpotifyArt("", "Spotify", "");
}

function renderSpotifyArt(artUrl, title, artist) {
  elements.spotifyArt.replaceChildren();

  if (typeof artUrl === "string" && artUrl.startsWith("http")) {
    const image = document.createElement("img");
    image.src = artUrl;
    image.alt = "";
    image.addEventListener("error", () => {
      elements.spotifyArt.textContent = getSpotifyInitials(title, artist);
    });
    elements.spotifyArt.append(image);
    return;
  }

  elements.spotifyArt.textContent = getSpotifyInitials(title, artist);
}

function setSpotifyControlsDisabled(isDisabled) {
  elements.spotifyPreviousButton.disabled = isDisabled;
  elements.spotifyPlayPauseButton.disabled = isDisabled;
  elements.spotifyNextButton.disabled = isDisabled;
}

function getSpotifyInitials(title, artist) {
  const source = `${artist || ""} ${title || ""}`.trim() || "Spotify";
  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function createTaskId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

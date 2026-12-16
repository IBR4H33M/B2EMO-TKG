import {
  DEFAULT_CONFIG,
  DOOMSDAY_MOVIE,
  GENERAL_TIME_WINDOWS,
  VENUE_SLOT_CATALOG
} from "./lib/constants.js";

let config = structuredClone(DEFAULT_CONFIG);
let state = null;
let loadedMovies = [DOOMSDAY_MOVIE];
let hasSavedMovies = false;
let saveTimeout = null;
const SPINNER_FRAMES = ["/", "—", "\\", "|"];
let spinnerIdx = 0;

const $ = (id) => document.getElementById(id);

function formatCountdown(ms) {
  if (ms <= 0) return "00:00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function renderStatus() {
  const st = state?.status || "idle";
  const badge = $("statusBadge");
  badge.textContent = st === "done" ? "PMT" : st.replace("_", " ").toUpperCase();
  badge.className = `badge badge-${st}`;

  $("statusMessage").textContent = state?.message || "Ready";

  const isRunning = ["scheduled", "polling", "selecting", "waiting_room", "checkout"].includes(st);
  const statusBox = $("statusBox");
  const termSpinner = $("termSpinner");
  if (isRunning) {
    statusBox.classList.add("terminal-active");
    termSpinner.classList.remove("hidden");
    termSpinner.textContent = `[${SPINNER_FRAMES[spinnerIdx % SPINNER_FRAMES.length]}]`;
  } else {
    statusBox.classList.remove("terminal-active");
    termSpinner.classList.add("hidden");
  }

  $("btnStop").disabled = !isRunning;
  $("paymentRow").classList.toggle("hidden", !state?.paymentUrl);
  $("btnStartNow").disabled = st === "polling" || st === "selecting" || st === "checkout";
  $("btnArm").disabled = st === "polling" || st === "selecting" || st === "checkout";

  const cdRow = $("countdownRow");
  if (st === "scheduled" && config.scheduledDropIso) {
    const targetMs = Date.parse(config.scheduledDropIso);
    if (Number.isFinite(targetMs)) {
      cdRow.classList.remove("hidden");
      $("countdownVal").textContent = formatCountdown(targetMs - Date.now());
      return;
    }
  }
  if (st === "polling" && state?.salesOpenAtUtc) {
    const openMs = Date.parse(state.salesOpenAtUtc);
    if (Number.isFinite(openMs) && openMs > Date.now()) {
      cdRow.classList.remove("hidden");
      $("countdownVal").textContent = formatCountdown(openMs - Date.now());
      return;
    }
  }
  cdRow.classList.add("hidden");
}

function sortMoviesList(movies) {
  return [...movies].sort((a, b) => {
    if (a.id === DOOMSDAY_MOVIE.id) return -1;
    if (b.id === DOOMSDAY_MOVIE.id) return 1;
    if (a.isNowShowing !== b.isNowShowing) return a.isNowShowing ? -1 : 1;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}

function updateLoadMoviesButtonLabel() {
  const btn = $("btnRefreshMovies");
  if (btn) {
    btn.textContent = hasSavedMovies ? "Reload movies" : "Load all movies";
  }
}

function renderMovieOptions() {
  const sel = $("movieSelect");
  sel.innerHTML = "";
  const seen = new Set();

  const baseList = [];
  baseList.push(...loadedMovies, DOOMSDAY_MOVIE);
  if (config.movieId) {
    baseList.push({
      id: config.movieId,
      slug: config.movieSlug || "",
      title: config.movieTitle || config.movieSlug || config.movieId,
      isUpcoming: config.movieId === DOOMSDAY_MOVIE.id,
      releaseDate: config.movieId === DOOMSDAY_MOVIE.id ? DOOMSDAY_MOVIE.releaseDate : ""
    });
  }

  const unique = [];
  for (const m of baseList) {
    if (!m || !m.id || seen.has(m.id)) continue;
    seen.add(m.id);
    unique.push(m);
  }

  const createMovieOption = (m) => {
    const opt = document.createElement("option");
    opt.value = m.id;
    const tag = m.isNowShowing ? "Now Showing" : m.isUpcoming ? "Coming Soon" : "";
    const rel = m.releaseDate ? ` · ${String(m.releaseDate).slice(0, 10)}` : "";
    opt.textContent = `${m.title}${tag ? ` (${tag}${rel})` : ""}`;
    opt.dataset.slug = m.slug || "";
    opt.dataset.title = m.title || "";
    opt.dataset.releaseDate = m.releaseDate ? String(m.releaseDate).slice(0, 10) : "";
    if (m.id === DOOMSDAY_MOVIE.id) {
      opt.style.color = "#15803d";
      opt.style.fontWeight = "700";
    }
    return opt;
  };

  const upcomingList = unique.filter((m) => m.isUpcoming && !m.isNowShowing);
  const nowShowingList = unique.filter((m) => m.isNowShowing);
  const otherList = unique.filter((m) => !m.isNowShowing && !m.isUpcoming);

  if (nowShowingList.length > 0 && upcomingList.length > 0) {
    const soonGroup = document.createElement("optgroup");
    soonGroup.label = `Coming Soon (${upcomingList.length})`;
    upcomingList.forEach((m) => soonGroup.appendChild(createMovieOption(m)));
    sel.appendChild(soonGroup);

    const nowGroup = document.createElement("optgroup");
    nowGroup.label = `Now Showing (${nowShowingList.length})`;
    nowShowingList.forEach((m) => nowGroup.appendChild(createMovieOption(m)));
    sel.appendChild(nowGroup);

    otherList.forEach((m) => sel.appendChild(createMovieOption(m)));
  } else {
    unique.forEach((m) => sel.appendChild(createMovieOption(m)));
  }

  sel.value = config.movieId;
  updateMovieSelectColor();
}

function updateMovieSelectColor() {
  const sel = $("movieSelect");
  const isDoomsday = sel.value === DOOMSDAY_MOVIE.id;
  sel.style.color = isDoomsday ? "#15803d" : "";
  sel.style.fontWeight = isDoomsday ? "700" : "";
}

function formatClockLabelFallback(rawSpec) {
  const clean = String(rawSpec || "").trim();
  const [timePart, catPart] = clean.split("|").map((s) => s.trim());
  const m24 = timePart.match(/^(\d{1,2}):(\d{2})$/);
  if (!m24) return clean;
  const h24 = parseInt(m24[1], 10);
  const mins = m24[2];
  const totalMin = h24 * 60 + parseInt(mins, 10);
  const period =
    totalMin < 13 * 60
      ? "Morning"
      : totalMin < 17 * 60 + 30
        ? "Afternoon"
        : totalMin < 20 * 60 + 30
          ? "Evening"
          : "Night";
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const catLabel = catPart ? ` — ${catPart.charAt(0).toUpperCase() + catPart.slice(1)}` : "";
  return `${period} (${h12}:${mins} ${ampm})${catLabel}`;
}

const WINDOW_RANGES_MIN = {
  any: [0, 24 * 60 - 1],
  morning: [9 * 60, 12 * 60 + 59],
  afternoon: [13 * 60, 17 * 60 + 29],
  evening: [17 * 60 + 30, 20 * 60 + 29],
  night: [20 * 60 + 30, 23 * 60 + 59]
};

function formatBdt(n) {
  return `৳${Number(n).toLocaleString("en-IN")}`;
}

function getVenueWindowLabel(venueId, windowObj) {
  const range = WINDOW_RANGES_MIN[windowObj.value];
  const slots = VENUE_SLOT_CATALOG[venueId] || [];
  if (!range || slots.length === 0) return windowObj.label;

  let minP = Infinity;
  let maxP = -Infinity;
  for (const s of slots) {
    const m = s.value.split("|")[0].match(/^(\d{1,2}):(\d{2})$/);
    if (!m) continue;
    const mins = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    if (mins >= range[0] && mins <= range[1]) {
      if (Number.isFinite(s.minBdt) && s.minBdt < minP) minP = s.minBdt;
      if (Number.isFinite(s.maxBdt) && s.maxBdt > maxP) maxP = s.maxBdt;
    }
  }
  if (!Number.isFinite(minP)) {
    // Late-night blockbuster window fallback: use evening price range as estimate
    for (const s of slots) {
      if (Number.isFinite(s.minBdt) && s.minBdt < minP) minP = s.minBdt;
      if (Number.isFinite(s.maxBdt) && s.maxBdt > maxP) maxP = s.maxBdt;
    }
    if (!Number.isFinite(minP)) return windowObj.label;
  }
  const priceTag = minP === maxP ? formatBdt(minP) : `${formatBdt(minP)}–${formatBdt(maxP)}`;
  return `${windowObj.label} · ${priceTag}`;
}

function getSlotDisplayLabel(venueId, slotValue) {
  const val = String(slotValue || "").trim();
  const win = GENERAL_TIME_WINDOWS.find((w) => w.value === val.toLowerCase());
  if (win) return getVenueWindowLabel(venueId, win);

  const venueSlots = VENUE_SLOT_CATALOG[venueId] || [];
  const exact = venueSlots.find((s) => s.value.toLowerCase() === val.toLowerCase());
  if (exact) return exact.label;

  // Match legacy saved value without "|category" (e.g. "19:00")
  const byTimeOnly = venueSlots.find((s) => s.value.split("|")[0] === val);
  if (byTimeOnly) return byTimeOnly.label;

  return formatClockLabelFallback(val);
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderVenues() {
  const list = $("venueList");
  list.innerHTML = "";

  config.venues.forEach((venue, idx) => {
    const card = document.createElement("div");
    card.className = `venue-card${venue.enabled ? "" : " disabled"}`;

    const selectedSlots = Array.isArray(venue.preferredTimes)
      ? venue.preferredTimes.filter(Boolean)
      : [];
    const selectedLower = new Set(selectedSlots.map((s) => String(s).toLowerCase()));
    const maxPriceVal = venue.maxPriceBdt ? String(venue.maxPriceBdt) : "";
    const venueSpecificSlots = VENUE_SLOT_CATALOG[venue.id] || [];

    const windowOptionsHtml = GENERAL_TIME_WINDOWS.map((w) => {
      const isChosen = selectedLower.has(w.value.toLowerCase());
      const winLabel = getVenueWindowLabel(venue.id, w);
      return `<option value="${escapeHtml(w.value)}" ${isChosen ? "disabled" : ""}>${escapeHtml(winLabel)}${isChosen ? " ✓" : ""}</option>`;
    }).join("");

    const specificOptionsHtml = venueSpecificSlots
      .map((s) => {
        const isChosen =
          selectedLower.has(s.value.toLowerCase()) ||
          selectedLower.has(s.value.split("|")[0].toLowerCase());
        return `<option value="${escapeHtml(s.value)}" ${isChosen ? "disabled" : ""}>${escapeHtml(s.label)}${isChosen ? " ✓" : ""}</option>`;
      })
      .join("");

    const chipsHtml =
      selectedSlots.length > 0
        ? selectedSlots
          .map((slotVal, sIdx) => {
            const lbl = getSlotDisplayLabel(venue.id, slotVal);
            return `
                <span class="slot-chip">
                  <span class="slot-chip-num">${sIdx + 1}.</span>
                  <span>${escapeHtml(lbl)}</span>
                  <button type="button" class="slot-chip-remove" data-slot-idx="${sIdx}" title="Remove timeslot">&times;</button>
                </span>
              `;
          })
          .join("")
        : `<span class="slot-empty-note">Any available timeslot (auto-fallback)</span>`;

    card.innerHTML = `
      <div class="venue-top">
        <label class="venue-left" style="margin-bottom:0;cursor:pointer;">
          <input type="checkbox" class="v-enable" ${venue.enabled ? "checked" : ""} />
          <span class="venue-rank">#${idx + 1}</span>
          <span class="venue-name" title="${escapeHtml(venue.name)}">${escapeHtml(venue.shortName || venue.name)}</span>
        </label>
        <div class="venue-arrows">
          <button type="button" class="arrow-btn v-up" ${idx === 0 ? "disabled" : ""} title="Move higher priority">&#9650;</button>
          <button type="button" class="arrow-btn v-down" ${idx === config.venues.length - 1 ? "disabled" : ""} title="Move lower priority">&#9660;</button>
        </div>
      </div>
      <div class="venue-inputs">
        <select class="v-slot-select" title="Select preferred timeslots in priority order">
          <option value="">+ Add preferred timeslot...</option>
          <optgroup label="Time Windows">
            ${windowOptionsHtml}
          </optgroup>
          <optgroup label="Venue Showtimes &amp; Categories">
            ${specificOptionsHtml}
          </optgroup>
        </select>
        <input type="number" class="v-maxprice" value="${maxPriceVal}" min="0" step="50" placeholder="Max ৳" title="Optional max ticket price in BDT for this venue" />
      </div>
      <div class="venue-selected-slots">
        ${chipsHtml}
      </div>
    `;

    card.querySelector(".v-enable").addEventListener("change", (e) => {
      config.venues[idx].enabled = e.target.checked;
      card.classList.toggle("disabled", !e.target.checked);
      scheduleSave();
    });

    card.querySelector(".v-up").addEventListener("click", () => {
      if (idx === 0) return;
      [config.venues[idx - 1], config.venues[idx]] = [config.venues[idx], config.venues[idx - 1]];
      renderVenues();
      scheduleSave();
    });

    card.querySelector(".v-down").addEventListener("click", () => {
      if (idx >= config.venues.length - 1) return;
      [config.venues[idx + 1], config.venues[idx]] = [config.venues[idx], config.venues[idx + 1]];
      renderVenues();
      scheduleSave();
    });

    card.querySelector(".v-slot-select").addEventListener("change", (e) => {
      const val = e.target.value;
      if (!val) return;
      if (!Array.isArray(config.venues[idx].preferredTimes)) {
        config.venues[idx].preferredTimes = [];
      }
      if (val.toLowerCase() === "any") {
        // One-click switch to Any Time for this venue
        config.venues[idx].preferredTimes = ["any"];
      } else {
        // Remove "any" if user is now picking specific priority slots
        config.venues[idx].preferredTimes = config.venues[idx].preferredTimes.filter(
          (s) => String(s).toLowerCase() !== "any"
        );
        const exists = config.venues[idx].preferredTimes.some(
          (s) => String(s).toLowerCase() === val.toLowerCase()
        );
        if (!exists) {
          config.venues[idx].preferredTimes.push(val);
        }
      }
      renderVenues();
      scheduleSave();
    });

    card.querySelectorAll(".slot-chip-remove").forEach((rmBtn) => {
      rmBtn.addEventListener("click", () => {
        const sIdx = Number(rmBtn.dataset.slotIdx);
        if (Array.isArray(config.venues[idx].preferredTimes) && Number.isFinite(sIdx)) {
          config.venues[idx].preferredTimes.splice(sIdx, 1);
          renderVenues();
          scheduleSave();
        }
      });
    });

    card.querySelector(".v-maxprice").addEventListener("input", (e) => {
      const n = Number(e.target.value);
      config.venues[idx].maxPriceBdt = Number.isFinite(n) && n > 0 ? n : null;
      scheduleSave();
    });

    list.appendChild(card);
  });
}

function formatLocalDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getTomorrowDateStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatLocalDate(d);
}

function addDaysToDateStr(dateStr, days) {
  const parts = String(dateStr || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return getTomorrowDateStr();
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2] + days);
  return formatLocalDate(d);
}

function syncDateConstraints() {
  const minEl = $("minDate");
  const maxEl = $("maxDate");
  const onlyEarliest = $("onlyEarliestDate").checked;
  const tomorrowStr = getTomorrowDateStr();

  minEl.min = tomorrowStr;
  if (!minEl.value || minEl.value < tomorrowStr) {
    minEl.value = tomorrowStr;
  }

  const minLatestStr = addDaysToDateStr(minEl.value, 1);
  maxEl.min = minLatestStr;
  maxEl.disabled = onlyEarliest;
  if (onlyEarliest || (maxEl.value && maxEl.value < minLatestStr)) {
    maxEl.value = "";
  }
}

function updatePollStartPreview() {
  const previewEl = $("pollStartPreview");
  if (!previewEl) return;
  const dropIso = $("scheduledDropIso").value;
  const leadMin = Math.max(5, Math.min(30, Number($("preDropMinutes").value) || 15));
  const dropMs = Date.parse(dropIso);
  if (!Number.isFinite(dropMs)) {
    previewEl.textContent = "B2EMO starts polling from (set a valid drop time)";
    return;
  }
  const startDate = new Date(dropMs - leadMin * 60 * 1000);
  const timeStr = startDate.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  });
  const dateStr = startDate.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
  previewEl.textContent = `B2EMO starts polling from ${timeStr} ${dateStr}`;
}

function updateSeatOrientationState() {
  const count = Math.max(1, Number($("seatCount").value) || 1);
  $("seatOrientation").disabled = count <= 1;
}

function renderHallZoneMap(selectedZone) {
  const activeZone = selectedZone || "center";
  document.querySelectorAll("#hallZoneGrid .zone-cell").forEach((cell) => {
    cell.classList.toggle("active", cell.dataset.zone === activeZone);
  });
}

function populateForm() {
  renderMovieOptions();
  $("minDate").value = config.minDate || "";
  $("onlyEarliestDate").checked = Boolean(config.onlyEarliestDate);
  $("maxDate").value = config.maxDate || "";
  syncDateConstraints();
  $("scheduledDropIso").value = (config.scheduledDropIso || "").slice(0, 19);
  $("preDropMinutes").value = String(config.preDropMinutes || 15);
  updatePollStartPreview();
  $("formatPreference").value = config.formatPreference || "any";
  $("pollIntervalMs").value = config.pollIntervalMs || 300;

  $("seatCount").value = String(config.seatCount || 1);
  $("seatOrientation").value = config.seatOrientation || "adjacent";
  updateSeatOrientationState();

  const posPref = config.positionPreference || "center";
  $("positionPreference").value = posPref;
  renderHallZoneMap(posPref);

  const firstCat =
    Array.isArray(config.preferredCategories) && config.preferredCategories.length > 0
      ? config.preferredCategories[0]
      : "any";
  $("preferredCategory").value = firstCat;
  $("allowCategoryFallback").checked = config.allowCategoryFallback !== false;
  $("allowCategoryFallback").disabled = firstCat === "any";

  const pmVal = config.paymentMethod === "cards" ? "cards" : "banglaqr";
  const radio = document.querySelector(`input[name="paymentMethod"][value="${pmVal}"]`);
  if (radio) radio.checked = true;

  $("mobileNumber").value = config.mobileNumber || "";
  $("globalMaxPriceBdt").value = config.globalMaxPriceBdt ? String(config.globalMaxPriceBdt) : "";
  $("dryRun").checked = Boolean(config.dryRun);
  $("soundAlerts").checked = config.soundAlerts !== false;
  $("ntfyTopic").value = config.ntfyTopic || "";

  renderVenues();
}

function readFormIntoConfig() {
  const sel = $("movieSelect");
  const opt = sel.options[sel.selectedIndex];
  if (opt) {
    config.movieId = opt.value;
    config.movieSlug = opt.dataset.slug || config.movieSlug;
    config.movieTitle = opt.dataset.title || opt.textContent;
  }
  syncDateConstraints();
  config.minDate = $("minDate").value || "";
  config.onlyEarliestDate = $("onlyEarliestDate").checked;
  config.maxDate = config.onlyEarliestDate ? "" : $("maxDate").value || "";
  config.scheduledDropIso = $("scheduledDropIso").value || "";
  config.preDropMinutes = Math.max(5, Math.min(30, Number($("preDropMinutes").value) || 15));
  updatePollStartPreview();
  config.formatPreference = $("formatPreference").value || "any";
  config.pollIntervalMs = Math.max(200, Math.min(5000, Number($("pollIntervalMs").value) || 300));
  config.strictTimeMatch = false;

  config.seatCount = Math.max(1, Math.min(10, Number($("seatCount").value) || 1));
  updateSeatOrientationState();
  config.seatOrientation = $("seatOrientation").value || "adjacent";
  config.positionPreference = $("positionPreference").value || "center";
  renderHallZoneMap(config.positionPreference);

  const selectedCat = $("preferredCategory").value || "premium";
  config.preferredCategories = selectedCat === "any" ? [] : [selectedCat];
  $("allowCategoryFallback").disabled = selectedCat === "any";
  config.allowCategoryFallback = $("allowCategoryFallback").checked;

  const checkedPm = document.querySelector('input[name="paymentMethod"]:checked');
  config.paymentMethod = checkedPm ? checkedPm.value : "banglaqr";
  config.mobileNumber = $("mobileNumber").value.trim();
  const gm = Number($("globalMaxPriceBdt").value);
  config.globalMaxPriceBdt = Number.isFinite(gm) && gm > 0 ? gm : null;
  config.dryRun = $("dryRun").checked;
  config.soundAlerts = $("soundAlerts").checked;
  config.ntfyTopic = $("ntfyTopic").value.trim();
}

function scheduleSave() {
  $("saveIndicator").textContent = "Saving...";
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    readFormIntoConfig();
    await chrome.runtime.sendMessage({ type: "SAVE_CONFIG", config });
    $("saveIndicator").textContent = "Saved";
  }, 180);
}

async function refreshAuthStatus(showChecking = false) {
  const badge = $("authBadge");
  const label = document.querySelector(".auth-label");
  const userEl = $("authUser");
  const signInLink = $("authSignInLink");
  if (showChecking) {
    badge.textContent = "CHECKING...";
    badge.className = "auth-pill auth-checking";
    label.classList.remove("hidden");
    userEl.textContent = "";
  }
  try {
    const res = await chrome.runtime.sendMessage({ type: "CHECK_AUTH" });
    if (res?.ok && res.authenticated) {
      badge.textContent = "LOGGED IN";
      badge.className = "auth-pill auth-ok";
      label.classList.add("hidden");
      userEl.textContent = res.label || "";
      userEl.title = res.label || "";
      signInLink.classList.add("hidden");
    } else {
      badge.textContent = "NOT LOGGED IN";
      badge.className = "auth-pill auth-out";
      label.classList.remove("hidden");
      userEl.textContent = "";
      userEl.title = "";
      signInLink.classList.remove("hidden");
    }
  } catch {
    badge.textContent = "UNKNOWN";
    badge.className = "auth-pill auth-checking";
    label.classList.remove("hidden");
    signInLink.classList.remove("hidden");
  }
}

async function refreshStatus() {
  const resp = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
  if (resp?.ok) {
    state = resp.state;
    renderStatus();
  }
}

async function init() {
  const resp = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
  if (resp?.ok) {
    config = resp.config;
    state = resp.state;
    if (Array.isArray(resp.savedMovies) && resp.savedMovies.length > 0) {
      loadedMovies = sortMoviesList(resp.savedMovies);
      hasSavedMovies = true;
    }
  }
  populateForm();
  updateLoadMoviesButtonLabel();
  renderStatus();
  refreshAuthStatus(true);

  // Tabs
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });

  // Auto-save form controls
  [
    "minDate",
    "onlyEarliestDate",
    "maxDate",
    "scheduledDropIso",
    "preDropMinutes",
    "formatPreference",
    "pollIntervalMs",
    "seatCount",
    "seatOrientation",
    "positionPreference",
    "preferredCategory",
    "allowCategoryFallback",
    "mobileNumber",
    "globalMaxPriceBdt",
    "dryRun",
    "soundAlerts",
    "ntfyTopic"
  ].forEach((id) => {
    const el = $(id);
    el.addEventListener("change", scheduleSave);
    if (el.tagName === "INPUT" && el.type !== "checkbox") {
      el.addEventListener("input", scheduleSave);
    }
  });

  // Clicking cells on the 2D Hall Zone Map updates Position Preference directly
  document.querySelectorAll("#hallZoneGrid .zone-cell").forEach((cell) => {
    cell.addEventListener("click", () => {
      const z = cell.dataset.zone;
      if (z) {
        $("positionPreference").value = z;
        renderHallZoneMap(z);
        scheduleSave();
      }
    });
  });

  document.querySelectorAll('input[name="paymentMethod"]').forEach((r) => {
    r.addEventListener("change", scheduleSave);
  });

  $("movieSelect").addEventListener("change", () => {
    updateMovieSelectColor();
    const sel = $("movieSelect");
    const opt = sel.options[sel.selectedIndex];
    const tomorrowStr = getTomorrowDateStr();
    if (opt?.dataset.releaseDate) {
      $("minDate").value =
        opt.dataset.releaseDate >= tomorrowStr ? opt.dataset.releaseDate : tomorrowStr;
    } else {
      $("minDate").value = tomorrowStr;
    }
    syncDateConstraints();
    scheduleSave();
  });

  $("minDate").addEventListener("change", syncDateConstraints);
  $("onlyEarliestDate").addEventListener("change", syncDateConstraints);
  $("maxDate").addEventListener("change", syncDateConstraints);
  $("scheduledDropIso").addEventListener("change", updatePollStartPreview);
  $("scheduledDropIso").addEventListener("input", updatePollStartPreview);
  $("preDropMinutes").addEventListener("change", updatePollStartPreview);

  $("btnRefreshMovies").addEventListener("click", async () => {
    const btn = $("btnRefreshMovies");
    btn.textContent = "Loading...";
    const res = await chrome.runtime.sendMessage({ type: "FETCH_MOVIES" });
    if (res?.ok && Array.isArray(res.movies)) {
      loadedMovies = sortMoviesList(res.movies);
      hasSavedMovies = res.movies.length > 0;
      renderMovieOptions();
      updateLoadMoviesButtonLabel();
    } else {
      btn.textContent = "Retry load";
    }
  });

  $("btnPreview").addEventListener("click", async () => {
    readFormIntoConfig();
    const list = $("previewList");
    list.innerHTML = `<span class="muted">Checking live shows...</span>`;
    const res = await chrome.runtime.sendMessage({ type: "PREVIEW_SHOWS", config });
    if (!res?.ok) {
      list.innerHTML = `<span style="color:#8A332A;font-weight:700;">Error: ${res?.error || "Failed"}</span>`;
      return;
    }
    if (res.matchedCount === 0) {
      list.innerHTML = `<span class="muted">No sellable matching shows live yet (${res.totalShows} raw shows in catalog).</span>`;
      return;
    }
    list.innerHTML = "";
    res.topMatches.forEach((m, i) => {
      const row = document.createElement("div");
      row.className = "preview-item";
      const priceTxt = m.priceBdt ? `৳${m.priceBdt}` : "";
      row.innerHTML = `
        <div>
          <span class="rank-tag">#${i + 1}</span>
          <strong>${m.date}</strong> · ${m.venueName}
          <div class="muted">${m.time} · ${m.format} ${priceTxt ? `· from ${priceTxt}` : ""} · ${m.availableSeats} seats</div>
        </div>
      `;
      list.appendChild(row);
    });
  });

  $("btnStartNow").addEventListener("click", async () => {
    readFormIntoConfig();
    const res = await chrome.runtime.sendMessage({ type: "START_NOW", config });
    if (res?.ok) {
      state = res.state;
      renderStatus();
    }
  });

  $("btnArm").addEventListener("click", async () => {
    readFormIntoConfig();
    const res = await chrome.runtime.sendMessage({ type: "ARM_SCHEDULE", config });
    if (res?.ok) {
      state = res.state;
      renderStatus();
    }
  });

  $("btnStop").addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "STOP", reason: "Stopped from popup" });
    if (res?.ok) {
      state = res.state;
      renderStatus();
    }
  });

  $("btnReset").addEventListener("click", async () => {
    const res = await chrome.runtime.sendMessage({ type: "RESET" });
    if (res?.ok) {
      state = res.state;
      renderStatus();
    }
  });

  $("btnPaymentUrl").addEventListener("click", () => {
    if (state?.paymentUrl) chrome.tabs.create({ url: state.paymentUrl });
  });

  $("btnCopyPaymentUrl").addEventListener("click", async () => {
    if (!state?.paymentUrl) return;
    const btn = $("btnCopyPaymentUrl");
    try {
      await navigator.clipboard.writeText(state.paymentUrl);
      btn.textContent = "Copied!";
    } catch {
      btn.textContent = "Failed";
    }
    setTimeout(() => (btn.textContent = "Copy"), 1200);
  });

  const toggleHelp = (forceOpen) => {
    const box = $("helpBox");
    const btn = $("btnHelp");
    const willOpen = typeof forceOpen === "boolean" ? forceOpen : box.classList.contains("hidden");
    box.classList.toggle("hidden", !willOpen);
    btn.classList.toggle("active", willOpen);
  };

  $("btnHelp").addEventListener("click", () => toggleHelp());
  $("btnCloseHelp").addEventListener("click", () => toggleHelp(false));
  $("btnRecheckAuth").addEventListener("click", () => refreshAuthStatus(true));

  $("btnTestNtfy").addEventListener("click", async () => {
    const btn = $("btnTestNtfy");
    const topic = $("ntfyTopic").value.trim();
    if (!topic) {
      btn.textContent = "Enter topic first";
      setTimeout(() => (btn.textContent = "Test Alarm"), 1500);
      return;
    }
    btn.textContent = "Sending...";
    const res = await chrome.runtime.sendMessage({ type: "TEST_NTFY", topic });
    btn.textContent = res?.ok ? "Sent!" : "Failed";
    setTimeout(() => (btn.textContent = "Test Alarm"), 1800);
  });

  // --- ADD THIS BLOCK HERE ---
  const toggleNtfyHelp = (forceOpen) => {
    const box = $("ntfyHelpBox");
    const willOpen = typeof forceOpen === "boolean" ? forceOpen : box.classList.contains("hidden");
    box.classList.toggle("hidden", !willOpen);
  };

  $("btnNtfyHelp").addEventListener("click", () => toggleNtfyHelp());
  $("btnCloseNtfyHelp").addEventListener("click", () => toggleNtfyHelp(false));
  // ---------------------------

  $("btnResetDefaults").addEventListener("click", async () => {
    config = structuredClone(DEFAULT_CONFIG);
    await chrome.runtime.sendMessage({ type: "SAVE_CONFIG", config });
    populateForm();
    $("saveIndicator").textContent = "Defaults restored";
  });

  // Live poll status & countdown every second while popup is open
  setInterval(refreshStatus, 1000);
  // Re-check login status periodically while popup stays open
  setInterval(() => refreshAuthStatus(false), 12000);

  // Smooth terminal ASCII spinner (/ — \ |) at 140ms when active
  setInterval(() => {
    const st = state?.status || "idle";
    if (["scheduled", "polling", "selecting", "waiting_room", "checkout"].includes(st)) {
      spinnerIdx = (spinnerIdx + 1) % SPINNER_FRAMES.length;
      const termSpinner = $("termSpinner");
      if (termSpinner) {
        termSpinner.textContent = `[${SPINNER_FRAMES[spinnerIdx]}]`;
      }
    }
  }, 140);
}

init();
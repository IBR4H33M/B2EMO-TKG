import {
  ORG_ID,
  API_BASE,
  SITE_ORIGIN,
  DEFAULT_CONFIG,
  STORAGE_KEYS
} from "./lib/constants.js";
import "./lib/matcher-global.js";

const ALARM_DROP_WAKE = "sc_drop_wake";
const ALARM_KEEPALIVE = "sc_keepalive";

function getPreDropLeadMinutes(config) {
  const n = Number(config?.preDropMinutes);
  if (!Number.isFinite(n)) return 15;
  return Math.max(5, Math.min(30, Math.round(n)));
}

let pollTimer = null;
let pollInFlight = false;
let excludedShowIds = new Set();

async function getConfig() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.CONFIG);
  return mergeConfig(data[STORAGE_KEYS.CONFIG]);
}

function mergeConfig(saved) {
  if (!saved || typeof saved !== "object") {
    return structuredClone(DEFAULT_CONFIG);
  }
  const merged = { ...DEFAULT_CONFIG, ...saved };
  // Ensure all default venues exist even if schema evolves
  if (!Array.isArray(merged.venues) || merged.venues.length === 0) {
    merged.venues = structuredClone(DEFAULT_CONFIG.venues);
  }
  return merged;
}

async function getState() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.STATE);
  return (
    data[STORAGE_KEYS.STATE] || {
      status: "idle", // idle | scheduled | polling | selecting | waiting_room | checkout | done | error
      message: "Ready",
      pollCount: 0,
      lastPollAt: null,
      matchedShow: null,
      selectedSeats: [],
      salesOpenAtUtc: null,
      paymentUrl: null,
      paymentTabId: null,
      error: null
    }
  );
}

async function setState(patch) {
  const current = await getState();
  const next = { ...current, ...patch, updatedAt: Date.now() };
  await chrome.storage.local.set({ [STORAGE_KEYS.STATE]: next });
  updateBadge(next.status);
  return next;
}

function updateBadge(status) {
  const badgeMap = {
    idle: { text: "", bg: "#7D481E", fg: "#FFFFFF" },
    scheduled: { text: "ARM", bg: "#BD7338", fg: "#FFFFFF" },
    polling: { text: "PLL", bg: "#86EFAC", fg: "#064E3B" },
    selecting: { text: "SEAT", bg: "#9C5C29", fg: "#FFFFFF" },
    waiting_room: { text: "WAIT", bg: "#A44339", fg: "#FFFFFF" },
    checkout: { text: "PAY", bg: "#6E261F", fg: "#FFFFFF" },
    done: { text: "PMT", bg: "#86EFAC", fg: "#064E3B" },
    error: { text: "ERR", bg: "#38120E", fg: "#FFFFFF" }
  };
  const b = badgeMap[status] || badgeMap.idle;
  chrome.action.setBadgeText({ text: b.text });
  chrome.action.setBadgeBackgroundColor({ color: b.bg });
  if (typeof chrome.action.setBadgeTextColor === "function") {
    chrome.action.setBadgeTextColor({ color: b.fg }).catch(() => { });
  }
}

async function getActiveJob() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_JOB);
  return data[STORAGE_KEYS.ACTIVE_JOB] || null;
}

async function setActiveJob(job) {
  if (job) {
    await chrome.storage.local.set({ [STORAGE_KEYS.ACTIVE_JOB]: job });
  } else {
    await chrome.storage.local.remove(STORAGE_KEYS.ACTIVE_JOB);
  }
}

function clearPollTimer() {
  if (pollTimer !== null) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

async function stopAll(reasonMessage = "Stopped by user") {
  clearPollTimer();
  pollInFlight = false;
  excludedShowIds.clear();
  await chrome.alarms.clear(ALARM_DROP_WAKE);
  await chrome.alarms.clear(ALARM_KEEPALIVE);
  await setActiveJob(null);
  await setState({
    status: "idle",
    message: reasonMessage,
    salesOpenAtUtc: null,
    error: null
  });
}

async function resetBooking() {
  clearPollTimer();
  pollInFlight = false;
  excludedShowIds.clear();
  await chrome.alarms.clear(ALARM_DROP_WAKE);
  await chrome.alarms.clear(ALARM_KEEPALIVE);
  await setActiveJob(null);
  // Only booking/session state is cleared; saved preferences (config) are untouched.
  await setState({
    status: "idle",
    message: "Booking state reset. Preferences kept.",
    pollCount: 0,
    lastPollAt: null,
    matchedShow: null,
    selectedSeats: [],
    salesOpenAtUtc: null,
    paymentUrl: null,
    paymentTabId: null,
    error: null
  });
}

function isPaymentUrl(url) {
  if (!url || typeof url !== "string") return false;
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return false;
    if (u.origin === SITE_ORIGIN) {
      return u.pathname.startsWith("/payment/");
    }
    return true; // external payment gateway (e.g. card gateway)
  } catch {
    return false;
  }
}

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  const url = changeInfo.url || (changeInfo.status === "complete" ? tab?.url : null);
  if (!url) return;
  const st = await getState();
  if (st.paymentTabId !== tabId || st.status !== "done") return;
  if (isPaymentUrl(url) && st.paymentUrl !== url) {
    await setState({ paymentUrl: url });
  }
});

async function fetchMovieShows(movieId) {
  const url = `${API_BASE}/inventory/api/shows?orgId=${encodeURIComponent(ORG_ID)}&movieId=${encodeURIComponent(movieId)}&_t=${Date.now()}`;
  const resp = await fetch(url, { cache: "no-store" });
  if (!resp.ok) {
    throw new Error(`Shows API HTTP ${resp.status}`);
  }
  const data = await resp.json();
  return Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
}

async function fetchShowAvailability(showId) {
  const url = `${API_BASE}/inventory/api/shows/${encodeURIComponent(showId)}/availability?_t=${Date.now()}`;
  const resp = await fetch(url, { cache: "no-store" });
  if (!resp.ok) {
    throw new Error(`Availability API HTTP ${resp.status}`);
  }
  return await resp.json();
}

async function openOrReuseStarCineplexTab(targetUrl) {
  // Prefer an already-open Star Cineplex tab so existing session/cookies are warm
  const existingTabs = await chrome.tabs.query({ url: `${SITE_ORIGIN}/*` });
  if (existingTabs.length > 0) {
    // Prefer active tab in current window if available
    const preferred =
      existingTabs.find((t) => t.active) || existingTabs[existingTabs.length - 1];
    await chrome.tabs.update(preferred.id, { url: targetUrl, active: true });
    if (preferred.windowId) {
      await chrome.windows.update(preferred.windowId, { focused: true }).catch(() => { });
    }
    return preferred.id;
  }
  const created = await chrome.tabs.create({ url: targetUrl, active: true });
  return created.id;
}

async function startPollingNow() {
  clearPollTimer();
  await chrome.alarms.clear(ALARM_DROP_WAKE);
  // Keep SW alive during active polling
  await chrome.alarms.create(ALARM_KEEPALIVE, { periodInMinutes: 0.5 });

  const config = await getConfig();
  await setState({
    status: "polling",
    message: `Polling for ${config.movieTitle || config.movieSlug}...`,
    pollCount: 0,
    matchedShow: null,
    selectedSeats: [],
    salesOpenAtUtc: null,
    error: null
  });

  scheduleNextPoll(10);
}

function scheduleNextPoll(delayMs) {
  clearPollTimer();
  pollTimer = setTimeout(() => {
    runPollCycle();
  }, Math.max(100, delayMs));
}

async function runPollCycle() {
  if (pollInFlight) return;
  const state = await getState();
  if (state.status !== "polling") {
    clearPollTimer();
    return;
  }

  pollInFlight = true;
  const config = await getConfig();
  const pollInterval = Math.max(200, Math.min(5000, Number(config.pollIntervalMs) || 300));

  try {
    const shows = await fetchMovieShows(config.movieId);
    const ranked = globalThis.SCMatcher.rankShows(shows, config, excludedShowIds);
    const nextPollCount = (state.pollCount || 0) + 1;

    if (ranked.length === 0) {
      await setState({
        pollCount: nextPollCount,
        lastPollAt: Date.now(),
        salesOpenAtUtc: null,
        message: `Watching (${nextPollCount} checks) — no matching shows live yet`
      });
      pollInFlight = false;
      scheduleNextPoll(pollInterval);
      return;
    }

    // Inspect top candidates (up to 4) for live availability and valid middle seat(s)
    let earliestFutureOpenUtc = null;
    for (const candidate of ranked.slice(0, 4)) {
      const show = candidate.show;
      let availability;
      try {
        availability = await fetchShowAvailability(show.id);
      } catch {
        continue;
      }

      const openAtMs = availability?.salesOpenAtUtc ? Date.parse(availability.salesOpenAtUtc) : NaN;
      const msUntilOpen = Number.isFinite(openAtMs) ? openAtMs - Date.now() : -1;

      const isWindowOpen =
        availability?.onlineSalesOpen === true && availability?.salesWindowOpen !== false;
      const isOpeningImminently = Number.isFinite(msUntilOpen) && msUntilOpen > 0 && msUntilOpen <= 15000;

      if (!isWindowOpen && !isOpeningImminently) {
        if (Number.isFinite(openAtMs) && openAtMs > Date.now()) {
          if (!earliestFutureOpenUtc || openAtMs < Date.parse(earliestFutureOpenUtc)) {
            earliestFutureOpenUtc = availability.salesOpenAtUtc;
          }
        }
        continue;
      }

      // If window is already open, verify there is at least 1 valid seat group before navigating
      if (isWindowOpen) {
        const seatGroups = globalThis.SCMatcher.rankSeatGroups(
          { ...availability, pricing: show.pricing, venueId: show.venueId },
          config
        );
        if (seatGroups.length === 0) {
          excludedShowIds.add(show.id);
          continue;
        }
      }

      // FOUND A LIVE TARGET SHOW! Navigate straight to its seat map
      const targetUrl = `${SITE_ORIGIN}/shows/${encodeURIComponent(show.id)}/seats`;
      const formattedTime = globalThis.SCMatcher.formatTime12h(show.time);
      const showSummary = {
        id: show.id,
        date: candidate.date,
        time: show.time,
        formattedTime,
        format: show.format,
        venueId: show.venueId,
        venueName: candidate.venueName,
        priceBdt: candidate.effectivePriceBdt,
        pricing: Array.isArray(show.pricing) ? show.pricing : []
      };

      const tabId = await openOrReuseStarCineplexTab(targetUrl);

      await setActiveJob({
        showId: show.id,
        showSummary,
        stage: "selecting",
        tabId,
        startedAt: Date.now()
      });

      await setState({
        status: "selecting",
        pollCount: nextPollCount,
        lastPollAt: Date.now(),
        matchedShow: showSummary,
        salesOpenAtUtc: availability?.salesOpenAtUtc || null,
        message: `Locked onto ${candidate.venueName} (${candidate.date} ${formattedTime} ${show.format}) — opening seat map!`
      });

      clearPollTimer();
      pollInFlight = false;
      return;
    }

    // Shows exist in catalog, but sales window isn't open yet
    if (earliestFutureOpenUtc) {
      const secs = Math.max(0, Math.ceil((Date.parse(earliestFutureOpenUtc) - Date.now()) / 1000));
      await setState({
        pollCount: nextPollCount,
        lastPollAt: Date.now(),
        salesOpenAtUtc: earliestFutureOpenUtc,
        message: `Shows found! Online sales open in ${secs}s (${ranked[0].venueName} ${ranked[0].date})`
      });
    } else {
      await setState({
        pollCount: nextPollCount,
        lastPollAt: Date.now(),
        message: `Watching (${nextPollCount} checks) — ${ranked.length} show(s) found, waiting for online sales to open...`
      });
    }
  } catch (err) {
    await setState({
      lastPollAt: Date.now(),
      message: `Poll retry: ${err?.message || "Network error"}`
    });
  } finally {
    pollInFlight = false;
    const latest = await getState();
    if (latest.status === "polling") {
      scheduleNextPoll(pollInterval);
    }
  }
}

async function armScheduledDrop() {
  clearPollTimer();
  const config = await getConfig();
  const targetMs = Date.parse(config.scheduledDropIso);
  if (!Number.isFinite(targetMs)) {
    await setState({
      status: "error",
      message: "Invalid scheduled drop date/time",
      error: "Please set a valid release drop date & time."
    });
    return;
  }

  const now = Date.now();
  const leadMin = getPreDropLeadMinutes(config);
  const wakeMs = targetMs - leadMin * 60 * 1000;

  if (wakeMs <= now) {
    await startPollingNow();
    return;
  }

  await chrome.alarms.clear(ALARM_DROP_WAKE);
  await chrome.alarms.create(ALARM_DROP_WAKE, { when: wakeMs });
  await chrome.alarms.create(ALARM_KEEPALIVE, { periodInMinutes: 0.5 });

  await setState({
    status: "scheduled",
    message: `Armed for ${new Date(targetMs).toLocaleString()} (starts polling ${leadMin}m early at ${new Date(wakeMs).toLocaleTimeString()})`,
    error: null
  });
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_DROP_WAKE) {
    const state = await getState();
    if (state.status === "scheduled") {
      await startPollingNow();
    }
  } else if (alarm.name === ALARM_KEEPALIVE) {
    const state = await getState();
    if (state.status === "polling" && pollTimer === null && !pollInFlight) {
      scheduleNextPoll(150);
    } else if (state.status === "scheduled") {
      const config = await getConfig();
      const targetMs = Date.parse(config.scheduledDropIso);
      const leadMs = getPreDropLeadMinutes(config) * 60 * 1000;
      if (Number.isFinite(targetMs) && targetMs - Date.now() <= leadMs + 2000) {
        await startPollingNow();
      }
    } else if (state.status === "idle" || state.status === "done") {
      await chrome.alarms.clear(ALARM_KEEPALIVE);
    }
  }
});

/**
 * Sends a push alarm via ntfy.sh to the user's configured topic.
 * Runs fire-and-forget — adds zero delay to the booking flow.
 */
async function sendNtfyAlert({
  title,
  message,
  priority = "urgent",
  tags = "rotating_light,ticket",
  topicOverride = null
}) {
  const config = await getConfig();
  const rawTopic = (topicOverride ?? config.ntfyTopic ?? "").trim();
  if (!rawTopic) return { ok: false, error: "No ntfy.sh topic configured" };

  // Strip full URL if user pasted https://ntfy.sh/my-topic
  const topic = rawTopic.replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+|\/+$/g, "");
  if (!topic) return { ok: false, error: "Invalid ntfy.sh topic" };

  const resp = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
    method: "POST",
    headers: {
      Title: title || "B2EMO-TKG Alert",
      Priority: priority,
      Tags: tags
    },
    body: message || "Check Chrome now!"
  });

  if (!resp.ok) {
    throw new Error(`ntfy HTTP ${resp.status}`);
  }
  return { ok: true };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      switch (msg?.type) {
        case "GET_STATUS": {
          const [config, state, activeJob, moviesWrap] = await Promise.all([
            getConfig(),
            getState(),
            getActiveJob(),
            chrome.storage.local.get(STORAGE_KEYS.MOVIES)
          ]);
          const savedMovies = Array.isArray(moviesWrap[STORAGE_KEYS.MOVIES])
            ? moviesWrap[STORAGE_KEYS.MOVIES]
            : [];
          sendResponse({ ok: true, config, state, activeJob, savedMovies });
          break;
        }

        case "SAVE_CONFIG": {
          const merged = mergeConfig(msg.config);
          await chrome.storage.local.set({ [STORAGE_KEYS.CONFIG]: merged });
          sendResponse({ ok: true, config: merged });
          break;
        }

        case "START_NOW": {
          if (msg.config) {
            await chrome.storage.local.set({ [STORAGE_KEYS.CONFIG]: mergeConfig(msg.config) });
          }
          excludedShowIds.clear();
          await startPollingNow();
          sendResponse({ ok: true, state: await getState() });
          break;
        }

        case "ARM_SCHEDULE": {
          if (msg.config) {
            await chrome.storage.local.set({ [STORAGE_KEYS.CONFIG]: mergeConfig(msg.config) });
          }
          excludedShowIds.clear();
          await armScheduledDrop();
          sendResponse({ ok: true, state: await getState() });
          break;
        }

        case "STOP": {
          await stopAll(msg.reason || "Stopped");
          sendResponse({ ok: true, state: await getState() });
          break;
        }

        case "CHECK_AUTH": {
          let user = null;
          try {
            const resp = await fetch(`${SITE_ORIGIN}/api/auth/me?_t=${Date.now()}`, {
              credentials: "include",
              cache: "no-store"
            });
            if (resp.ok) {
              const data = await resp.json();
              user = data?.user || null;
            }
          } catch {
            // Fallback below if open tab exists
          }

          // Fallback: ask an open starcineplex.com content script (same-origin) if direct fetch returned null
          if (!user?.id) {
            try {
              const tabs = await chrome.tabs.query({ url: `${SITE_ORIGIN}/*` });
              if (tabs.length > 0 && tabs[0].id) {
                const pageAuth = await chrome.tabs.sendMessage(tabs[0].id, {
                  type: "CHECK_PAGE_AUTH"
                });
                if (pageAuth?.user?.id) {
                  user = pageAuth.user;
                }
              }
            } catch {
              // No active content script or tab closed
            }
          }

          if (user && (user.id || user.email || user.phone)) {
            const label =
              user.email ||
              user.name ||
              user.fullName ||
              user.displayName ||
              user.phone ||
              user.mobile ||
              "Active session";
            sendResponse({ ok: true, authenticated: true, label });
          } else {
            sendResponse({ ok: true, authenticated: false, label: null });
          }
          break;
        }

        case "FETCH_MOVIES": {
          const url = `${API_BASE}/catalog/api/movies?orgId=${encodeURIComponent(ORG_ID)}&listing=active&_t=${Date.now()}`;
          const resp = await fetch(url, { cache: "no-store" });
          if (!resp.ok) throw new Error(`Movies API HTTP ${resp.status}`);
          const data = await resp.json();
          const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
          const activeItems = items.filter(
            (m) =>
              m &&
              (!m.organizerOrgId || m.organizerOrgId === ORG_ID) &&
              !m.manuallyArchivedAtUtc &&
              (m.isNowShowing || m.isUpcoming)
          );
          const movies = activeItems.map((m) => ({
            id: m.id,
            slug: m.slug,
            title: m.title?.en || m.title?.bn || m.slug,
            isNowShowing: Boolean(m.isNowShowing),
            isUpcoming: Boolean(m.isUpcoming),
            releaseDate: m.releaseDate || m.localReleaseDate || ""
          }));
          await chrome.storage.local.remove("sc_grabber_movies_v1").catch(() => { });
          await chrome.storage.local.set({ [STORAGE_KEYS.MOVIES]: movies });
          sendResponse({ ok: true, movies });
          break;
        }

        case "PREVIEW_SHOWS": {
          const config = msg.config ? mergeConfig(msg.config) : await getConfig();
          const shows = await fetchMovieShows(config.movieId);
          const ranked = globalThis.SCMatcher.rankShows(shows, config, new Set());
          sendResponse({
            ok: true,
            totalShows: shows.length,
            matchedCount: ranked.length,
            topMatches: ranked.slice(0, 6).map((c) => ({
              id: c.show.id,
              date: c.date,
              time: globalThis.SCMatcher.formatTime12h(c.show.time),
              rawTime: c.show.time,
              format: c.show.format,
              venueName: c.venueName,
              availableSeats: c.show.availableSeats,
              priceBdt: c.effectivePriceBdt,
              timeMatched: c.timeMatched
            }))
          });
          break;
        }

        case "CONTENT_UPDATE": {
          const job = await getActiveJob();
          if (!job) {
            sendResponse({ ok: true });
            break;
          }
          if (msg.stage) {
            job.stage = msg.stage;
            await setActiveJob(job);
          }
          await setState({
            status: msg.status || (await getState()).status,
            message: msg.message || (await getState()).message,
            selectedSeats: msg.selectedSeats ?? (await getState()).selectedSeats,
            error: msg.error ?? null
          });

          if (msg.notify) {
            chrome.notifications.create({
              type: "basic",
              iconUrl: "icons/icon128.png",
              title: msg.notifyTitle || "B2EMO-TKG",
              message: msg.message || "Action needed!"
            });
            sendNtfyAlert({
              title: msg.notifyTitle || "B2EMO-TKG: Action Needed!",
              message: msg.message || "Check Chrome immediately!",
              priority: "urgent",
              tags: "warning,rotating_light"
            }).catch(() => { });
          }
          sendResponse({ ok: true });
          break;
        }

        case "CONTENT_DONE": {
          await chrome.alarms.clear(ALARM_KEEPALIVE);
          // Capture job BEFORE clearing it — needed for alert details
          const doneJob = await getActiveJob();
          await setActiveJob(null);
          await setState({
            status: "done",
            message: msg.message || "Payment initiated! Complete payment now.",
            selectedSeats: msg.selectedSeats ?? (await getState()).selectedSeats,
            paymentUrl: null,
            paymentTabId: msg.paid && sender?.tab?.id ? sender.tab.id : null,
            error: null
          });
          chrome.notifications.create({
            type: "basic",
            iconUrl: "icons/icon128.png",
            title: "Seats Locked & Payment Ready!",
            message: msg.message || "Scan Bangla QR / complete payment now!"
          });

          const s = doneJob?.showSummary;
          const showInfo = s
            ? [s.venueName, s.date, s.formattedTime, s.format ? `(${s.format})` : null]
              .filter(Boolean)
              .join(" · ")
            : "Star Cineplex";
          const seatsInfo =
            Array.isArray(msg.selectedSeats) && msg.selectedSeats.length
              ? `Seats: ${msg.selectedSeats.join(", ")}. `
              : "";

          sendNtfyAlert({
            title: msg.paid ? "B2EMO-TKG: PAY NOW!" : "B2EMO-TKG: Dry-Run Complete",
            message: `${seatsInfo}${showInfo} — ${msg.message || "Open Chrome and complete payment now!"}`,
            priority: "urgent",
            tags: "rotating_light,ticket"
          }).catch(() => { });

          sendResponse({ ok: true });
          break;
        }

        case "RESET": {
          await resetBooking();
          sendResponse({ ok: true, state: await getState() });
          break;
        }

        case "PAYMENT_URL": {
          if (msg.url && isPaymentUrl(msg.url)) {
            await setState({ paymentUrl: msg.url, status: "done" });
          }
          sendResponse({ ok: true });
          break;
        }

        case "CONTENT_SHOW_FAILED": {
          const job = await getActiveJob();
          if (job?.showId) {
            excludedShowIds.add(job.showId);
          }
          await setActiveJob(null);
          await setState({
            status: "polling",
            message: `Show failed (${msg.reason || "unavailable"}) — switching to next priority show...`
          });
          await chrome.alarms.create(ALARM_KEEPALIVE, { periodInMinutes: 0.5 });
          scheduleNextPoll(150);
          sendResponse({ ok: true });
          break;
        }

        case "TEST_NTFY": {
          const result = await sendNtfyAlert({
            title: "B2EMO-TKG Test Alarm",
            message: "Your phone alarm is connected and ready for the ticket drop!",
            priority: "urgent",
            tags: "bell,white_check_mark",
            topicOverride: msg.topic
          });
          sendResponse(result);
          break;
        }

        default:
          sendResponse({ ok: false, error: "Unknown message type" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || String(err) });
    }
  })();
  return true; // keep async channel open
});

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get(STORAGE_KEYS.CONFIG);
  if (!existing[STORAGE_KEYS.CONFIG]) {
    await chrome.storage.local.set({ [STORAGE_KEYS.CONFIG]: DEFAULT_CONFIG });
  }
  updateBadge("idle");
});
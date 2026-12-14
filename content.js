(function () {
  "use strict";

  const API_BASE = "https://api.kichole.com";
  const STORAGE_KEYS = {
    CONFIG: "sc_grabber_config_v1",
    STATE: "sc_grabber_state_v1",
    ACTIVE_JOB: "sc_grabber_active_job_v1"
  };

  let currentJob = null;
  let currentConfig = null;
  let seatFlowRunning = false;
  let checkoutFlowRunning = false;
  let lastPath = "";
  let waitingRoomNotified = false;
  let loginNotified = false;
  let hudEl = null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function playBeep(kind = "success") {
    if (currentConfig && currentConfig.soundAlerts === false) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const notes =
        kind === "attention"
          ? [
              { freq: 880, start: 0, dur: 0.14 },
              { freq: 880, start: 0.2, dur: 0.14 },
              { freq: 1175, start: 0.4, dur: 0.25 }
            ]
          : [
              { freq: 523.25, start: 0, dur: 0.12 },
              { freq: 659.25, start: 0.13, dur: 0.12 },
              { freq: 783.99, start: 0.26, dur: 0.15 },
              { freq: 1046.5, start: 0.42, dur: 0.3 }
            ];

      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = kind === "attention" ? "square" : "triangle";
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.18, now + n.start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      }
      setTimeout(() => ctx.close().catch(() => {}), 1500);
    } catch {
      // Ignore audio autoplay blocks gracefully
    }
  }

  function ensureHud() {
    if (hudEl && document.body.contains(hudEl)) return hudEl;
    hudEl = document.createElement("div");
    hudEl.id = "sc-ticket-grabber-hud";
    Object.assign(hudEl.style, {
      position: "fixed",
      top: "14px",
      right: "14px",
      zIndex: "2147483647",
      background: "#181024",
      color: "#f8f5fc",
      border: "1px solid #9333ea",
      borderRadius: "10px",
      padding: "10px 14px",
      fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
      fontSize: "12px",
      lineHeight: "1.4",
      boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
      maxWidth: "320px",
      pointerEvents: "auto"
    });
    hudEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px;">
        <strong style="color:#d8b4fe;font-size:12px;">Star Cineplex Grabber</strong>
        <button id="sc-hud-stop" style="background:#dc2626;color:#fff;border:none;border-radius:5px;padding:2px 8px;font-size:11px;font-weight:600;cursor:pointer;">STOP</button>
      </div>
      <div id="sc-hud-msg" style="color:#e9d5ff;">Active...</div>
    `;
    document.body.appendChild(hudEl);
    hudEl.querySelector("#sc-hud-stop").addEventListener("click", async () => {
      await chrome.runtime.sendMessage({ type: "STOP", reason: "Stopped from page HUD" });
      removeHud();
    });
    return hudEl;
  }

  function updateHud(message, accentColor = "#9333ea") {
    if (!document.body) return;
    const el = ensureHud();
    el.style.borderColor = accentColor;
    const msgEl = el.querySelector("#sc-hud-msg");
    if (msgEl) msgEl.textContent = message;
  }

  function removeHud() {
    if (hudEl) {
      hudEl.remove();
      hudEl = null;
    }
  }

  async function reportUpdate(patch) {
    try {
      await chrome.runtime.sendMessage({ type: "CONTENT_UPDATE", ...patch });
    } catch {
      // ignore if extension reloaded
    }
  }

  async function loadJobAndConfig() {
    const data = await chrome.storage.local.get([STORAGE_KEYS.ACTIVE_JOB, STORAGE_KEYS.CONFIG]);
    currentJob = data[STORAGE_KEYS.ACTIVE_JOB] || null;
    currentConfig = data[STORAGE_KEYS.CONFIG] || null;
    return { job: currentJob, config: currentConfig };
  }

  function isSignInScreen() {
    if (location.pathname.includes("/sign-in") || location.pathname.includes("/login")) return true;
    return Boolean(
      document.querySelector('[data-testid="password-sign-in"]') ||
        document.querySelector('[data-testid="tenant-password-sign-in"]')
    );
  }

  function isWaitingRoomOrTurnstile() {
    if (document.querySelector('[data-testid="waiting-room-turnstile"]')) return true;
    if (document.querySelector('iframe[src*="challenges.cloudflare.com"]')) return true;
    const bodyText = document.body?.innerText || "";
    if (
      /Tickets for this show go on sale soon|place in the queue|You are in the queue|Checking availability/i.test(
        bodyText
      ) &&
      !document.querySelector('[data-testid="seat-grid"]')
    ) {
      return true;
    }
    return false;
  }

  async function waitForSelector(selector, timeoutMs = 10000, pollMs = 80) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const el = document.querySelector(selector);
      if (el) return el;
      await sleep(pollMs);
    }
    return null;
  }

  function setReactInputValue(input, value) {
    const proto = window.HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) {
      descriptor.set.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function scrapeAvailabilityFromDom() {
    const nodes = Array.from(document.querySelectorAll("[data-seat-id]"));
    const seats = nodes.map((el, idx) => {
      const id = el.getAttribute("data-seat-id") || "";
      const state = (el.getAttribute("data-seat-state") || "").toLowerCase();
      const category = (el.getAttribute("data-category") || "premium").toLowerCase();
      const match = id.match(/^([A-Z]+)(\d+)$/i);
      const row = match ? match[1].toUpperCase() : "A";
      const col = match ? parseInt(match[2], 10) : idx + 1;
      return {
        seatId: id,
        label: id,
        row,
        column: col,
        width: Number(el.getAttribute("data-seat-width")) || 1,
        category,
        status: state === "available" ? "Available" : "Booked",
        onlineLocked: state === "counter-only",
        onlineHold: false,
        wheelchair: Boolean(el.querySelector('[data-testid="seat-wheelchair-icon"]'))
      };
    });
    return { seats, orientation: {} };
  }

  async function fetchLiveAvailability(showId) {
    try {
      const resp = await fetch(
        `${API_BASE}/inventory/api/shows/${encodeURIComponent(showId)}/availability?_t=${Date.now()}`,
        { cache: "no-store" }
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } catch {
      return scrapeAvailabilityFromDom();
    }
  }

  function findContinueButton() {
    const byAria = document.querySelector('button[aria-label^="Proceed to checkout"]');
    if (byAria) return byAria;
    const summaryRegion = document.querySelector('[role="region"][aria-label="Booking summary"]');
    if (summaryRegion) {
      const btns = Array.from(summaryRegion.querySelectorAll("button"));
      const cont = btns.find((b) => /continue/i.test(b.textContent || ""));
      if (cont) return cont;
    }
    const allBtns = Array.from(document.querySelectorAll("button"));
    return allBtns.find((b) => /^continue\b/i.test((b.textContent || "").trim())) || null;
  }

  async function ensureSeatsHydratedInDom(seatIds, timeoutMs = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const els = seatIds.map((id) =>
        document.querySelector(`[data-seat-id="${CSS.escape(id)}"]`)
      );
      if (els.every(Boolean)) return els;

      // Gently nudge seat map scroller if needed for hydration
      const scroller = document.querySelector('[data-testid="seat-map-scroller"]');
      if (scroller && Date.now() - start > 600) {
        scroller.scrollTop = scroller.scrollHeight / 2;
      }
      await sleep(75);
    }
    return null;
  }

  async function deselectAllSelectedSeats() {
    const selected = Array.from(document.querySelectorAll('[data-seat-id][data-seat-state="selected"]'));
    for (const el of selected) {
      el.click();
      await sleep(40);
    }
  }

  async function runSeatSelectionFlow(showId) {
    if (seatFlowRunning) return;
    seatFlowRunning = true;

    try {
      const { job, config } = await loadJobAndConfig();
      if (!job || !config) return;
      if (job.showId && job.showId !== showId) return;

      updateHud(`On seat map (${job.showSummary?.venueName || showId}) — waiting for seat grid...`);

      // Wait until seat grid appears, pausing safely if Waiting Room / Turnstile / Sign-In appears
      const waitStart = Date.now();
      while (Date.now() - waitStart < 10 * 60 * 1000) {
        const fresh = await loadJobAndConfig();
        if (!fresh.job) {
          removeHud();
          return;
        }
        if (location.pathname.startsWith("/checkout")) {
          return;
        }
        if (isSignInScreen()) {
          if (!loginNotified) {
            loginNotified = true;
            playBeep("attention");
            updateHud("Sign in required! Log in now — automation will resume.", "#dc2626");
            await reportUpdate({
              status: "waiting_room",
              message: "Sign in required on starcineplex.com!",
              notify: true,
              notifyTitle: "Sign In Required!"
            });
          }
          await sleep(400);
          continue;
        }
        if (document.querySelector('[data-testid="seat-grid"]')) {
          break;
        }
        if (isWaitingRoomOrTurnstile()) {
          if (!waitingRoomNotified) {
            waitingRoomNotified = true;
            playBeep("attention");
            updateHud(
              "Waiting room / verification detected! Complete it here — seat grab resumes automatically.",
              "#ea580c"
            );
            await reportUpdate({
              status: "waiting_room",
              message: "Waiting room / Turnstile detected — complete in tab!",
              notify: true,
              notifyTitle: "Waiting Room / Verification!"
            });
          }
          await sleep(300);
          continue;
        }
        await sleep(100);
      }

      const seatGrid = document.querySelector('[data-testid="seat-grid"]');
      if (!seatGrid) {
        updateHud("Seat map timed out.", "#dc2626");
        return;
      }

      // Attempt up to 3 full rounds in case someone grabs our chosen seat mid-click
      for (let round = 1; round <= 3; round++) {
        const fresh = await loadJobAndConfig();
        if (!fresh.job) {
          removeHud();
          return;
        }
        if (location.pathname.startsWith("/checkout")) return;

        updateHud(`Computing middlest seat(s) (attempt ${round})...`, "#2563eb");
        const availability = await fetchLiveAvailability(showId);

        if (availability?.onlineSalesOpen === false) {
          await chrome.runtime.sendMessage({
            type: "CONTENT_SHOW_FAILED",
            reason: "Online sales closed for this show"
          });
          return;
        }

        const groups = window.SCMatcher.rankSeatGroups(availability, config);
        if (groups.length === 0) {
          updateHud("No matching available seats in this show — falling back...", "#ea580c");
          await chrome.runtime.sendMessage({
            type: "CONTENT_SHOW_FAILED",
            reason: "No matching available seats"
          });
          return;
        }

        let lockedGroup = null;

        for (const group of groups.slice(0, 8)) {
          const freshCheck = await loadJobAndConfig();
          if (!freshCheck.job) return;

          const seatEls = await ensureSeatsHydratedInDom(group.seatIds, 3500);
          if (!seatEls) continue;

          // Check all seats are currently available in DOM
          const allAvailable = seatEls.every((el) => {
            const st = (el.getAttribute("data-seat-state") || "").toLowerCase();
            return st === "available" || st === "selected";
          });
          if (!allAvailable) continue;

          await deselectAllSelectedSeats();

          updateHud(`Selecting ${group.labels.join(", ")} (${group.category})...`, "#2563eb");

          let selectionOk = true;
          for (let i = 0; i < seatEls.length; i++) {
            const el = seatEls[i];
            const st = (el.getAttribute("data-seat-state") || "").toLowerCase();
            if (st !== "selected") {
              // Programmatic .click() fires detail=0 -> always selects even if zoomed out!
              el.click();
            }
            // Wait up to 450ms for React state to reflect selected
            const t0 = Date.now();
            while (Date.now() - t0 < 450) {
              if ((el.getAttribute("data-seat-state") || "").toLowerCase() === "selected") {
                break;
              }
              await sleep(30);
            }
            if ((el.getAttribute("data-seat-state") || "").toLowerCase() !== "selected") {
              selectionOk = false;
              break;
            }
          }

          if (selectionOk) {
            lockedGroup = group;
            break;
          }
        }

        if (!lockedGroup) {
          await sleep(250);
          continue;
        }

        await reportUpdate({
          stage: "selecting",
          status: "selecting",
          selectedSeats: lockedGroup.labels,
          message: `Selected ${lockedGroup.labels.join(", ")} — clicking Continue...`
        });
        updateHud(`Selected ${lockedGroup.labels.join(", ")} — clicking Continue!`, "#059669");

        // Wait for Continue button to become enabled and click it
        const cStart = Date.now();
        let clickedContinue = false;
        while (Date.now() - cStart < 3500) {
          const btn = findContinueButton();
          if (btn && !btn.disabled) {
            btn.click();
            clickedContinue = true;
            break;
          }
          await sleep(60);
        }

        if (!clickedContinue) {
          continue;
        }

        // Wait up to 6s to transition to /checkout or detect sign-in / seat-taken error
        const navStart = Date.now();
        while (Date.now() - navStart < 6000) {
          if (location.pathname.startsWith("/checkout")) {
            await reportUpdate({
              stage: "checkout",
              status: "checkout",
              selectedSeats: lockedGroup.labels,
              message: `Seats ${lockedGroup.labels.join(", ")} held! Completing checkout...`
            });
            return;
          }
          if (isSignInScreen()) {
            playBeep("attention");
            updateHud("Sign in required to lock seats! Sign in now.", "#dc2626");
            await reportUpdate({
              status: "waiting_room",
              message: "Sign in required to proceed to checkout!",
              notify: true,
              notifyTitle: "Sign In Required!"
            });
            return;
          }
          const alertText = Array.from(document.querySelectorAll('[role="alert"]'))
            .map((a) => a.textContent || "")
            .join(" ");
          if (/taken|already|unavailable|no longer/i.test(alertText)) {
            updateHud("Seat taken just now — trying next middlest seat...", "#ea580c");
            break;
          }
          await sleep(100);
        }
      }

      updateHud("Could not lock seats on this show — switching show...", "#ea580c");
      await chrome.runtime.sendMessage({
        type: "CONTENT_SHOW_FAILED",
        reason: "Seat lock rejected after retries"
      });
    } finally {
      seatFlowRunning = false;
    }
  }

  function findPaymentMethodButton(paymentMethod) {
    const targetPattern =
      paymentMethod === "cards" ? /cards\s*(&|and)\s*more/i : /bangla\s*qr/i;

    const candidates = Array.from(
      document.querySelectorAll('button, [role="radio"], [role="button"], label')
    );
    return (
      candidates.find((el) => {
        const txt = (el.textContent || "").trim();
        return txt.length > 0 && txt.length < 60 && targetPattern.test(txt);
      }) || null
    );
  }

  function findTermsCheckbox() {
    const checkboxes = Array.from(document.querySelectorAll('input[type="checkbox"]'));
    if (checkboxes.length === 1) return checkboxes[0];
    return (
      checkboxes.find((cb) => {
        const container = cb.closest("label, div");
        return container && /terms|conditions|proceeding to payment/i.test(container.textContent || "");
      }) ||
      checkboxes[0] ||
      null
    );
  }

  function findMobileInput() {
    // 1. Label explicitly mentioning Mobile number / e-ticket
    const labels = Array.from(document.querySelectorAll("label"));
    for (const lbl of labels) {
      if (/mobile\s*number|e-ticket|phone/i.test(lbl.textContent || "")) {
        const forId = lbl.getAttribute("for");
        if (forId) {
          const byFor = document.getElementById(forId);
          if (byFor) return byFor;
        }
        const inside = lbl.querySelector("input");
        if (inside) return inside;
        const sibling = lbl.parentElement?.querySelector("input");
        if (sibling) return sibling;
      }
    }
    // 2. Fallback to tel / numeric phone input
    const inputs = Array.from(document.querySelectorAll("input"));
    return (
      inputs.find((i) => i.type === "tel") ||
      inputs.find((i) => /phone|mobile|01\d/i.test(i.placeholder || i.name || i.id || i.value || "")) ||
      inputs.find((i) => i.type === "text" && !i.readOnly && !i.disabled) ||
      null
    );
  }

  function findPayButton() {
    const buttons = Array.from(document.querySelectorAll("button"));
    // Primary match: "Pay ৳700.00" (explicitly NOT "CANCEL AND RELEASE MY SEATS")
    const exact = buttons.find((b) => {
      const txt = (b.textContent || "").trim();
      return /^pay\s*৳/i.test(txt) || (/^pay\b/i.test(txt) && !/cancel|release/i.test(txt));
    });
    return exact || null;
  }

  async function runCheckoutFlow() {
    if (checkoutFlowRunning) return;
    checkoutFlowRunning = true;

    try {
      const { job, config } = await loadJobAndConfig();
      if (!job || !config) return;
      if (job.stage === "done") return;

      updateHud("On checkout — configuring payment method & terms...", "#059669");

      // Wait up to 15s for checkout UI (Pay button + payment methods) to finish hydrating
      let payBtn = null;
      const start = Date.now();
      while (Date.now() - start < 15000) {
        const fresh = await loadJobAndConfig();
        if (!fresh.job) {
          removeHud();
          return;
        }
        if (isSignInScreen()) {
          playBeep("attention");
          updateHud("Sign in required at checkout! Please sign in now.", "#dc2626");
          await reportUpdate({
            status: "waiting_room",
            message: "Sign in required at checkout!",
            notify: true,
            notifyTitle: "Sign In Required!"
          });
          return;
        }
        payBtn = findPayButton();
        const pmBtn = findPaymentMethodButton(config.paymentMethod || "banglaqr");
        if (payBtn && pmBtn) break;
        await sleep(100);
      }

      if (!payBtn) {
        updateHud("Checkout form did not load in time — please complete manually!", "#ea580c");
        playBeep("attention");
        return;
      }

      // 1. Select Payment Method (default: Bangla QR)
      const desiredMethod = config.paymentMethod === "cards" ? "cards" : "banglaqr";
      const pmBtn = findPaymentMethodButton(desiredMethod);
      if (pmBtn) {
        pmBtn.click();
        updateHud(
          `Selected ${desiredMethod === "cards" ? "Cards & more" : "Bangla QR"}...`,
          "#059669"
        );
        await sleep(150);
      }

      // 2. Check Terms & Conditions checkbox
      const termsCb = findTermsCheckbox();
      if (termsCb && !termsCb.checked) {
        termsCb.click();
        await sleep(100);
        if (!termsCb.checked && termsCb.labels?.[0]) {
          termsCb.labels[0].click();
          await sleep(100);
        }
      }

      // 3. Fill Mobile Number (if configured in popup; otherwise keep pre-filled number)
      const mobileInput = findMobileInput();
      const desiredPhone = (config.mobileNumber || "").trim();
      if (mobileInput) {
        if (desiredPhone && mobileInput.value.trim() !== desiredPhone) {
          mobileInput.focus();
          setReactInputValue(mobileInput, desiredPhone);
          await sleep(100);
        }
        if (!mobileInput.value.trim()) {
          playBeep("attention");
          updateHud(
            "Mobile number is empty! Enter your phone number & click Pay.",
            "#ea580c"
          );
          await reportUpdate({
            status: "checkout",
            message: "Mobile number required before clicking Pay!",
            notify: true,
            notifyTitle: "Enter Mobile Number!"
          });
          return;
        }
      }

      // 4. Dry-Run check vs Click Pay and STOP
      if (config.dryRun) {
        payBtn.style.outline = "4px solid #22c55e";
        payBtn.style.outlineOffset = "3px";
        playBeep("success");
        const msg = `DRY-RUN COMPLETE (${desiredMethod === "cards" ? "Cards & more" : "Bangla QR"} ready). Stopped before clicking Pay!`;
        updateHud(msg, "#16a34a");
        await chrome.runtime.sendMessage({
          type: "CONTENT_DONE",
          message: msg
        });
        return;
      }

      // Wait briefly for Pay button to become enabled
      const pStart = Date.now();
      while (Date.now() - pStart < 3000) {
        payBtn = findPayButton();
        if (payBtn && !payBtn.disabled) break;
        await sleep(80);
      }

      if (!payBtn || payBtn.disabled) {
        playBeep("attention");
        updateHud("Pay button is still disabled — check form fields & click Pay!", "#ea580c");
        return;
      }

      const payText = (payBtn.textContent || "Pay").trim();
      updateHud(`Clicking "${payText}" (${desiredMethod === "cards" ? "Cards & more" : "Bangla QR"})...`, "#16a34a");
      payBtn.click();

      playBeep("success");
      const doneMsg = `Clicked "${payText}" via ${desiredMethod === "cards" ? "Cards & more" : "Bangla QR"}! Complete payment now.`;
      updateHud(doneMsg, "#16a34a");
      await chrome.runtime.sendMessage({
        type: "CONTENT_DONE",
        message: doneMsg
      });
    } finally {
      checkoutFlowRunning = false;
    }
  }

  async function checkCurrentRoute() {
    const { job } = await loadJobAndConfig();
    if (!job) {
      if (hudEl) removeHud();
      return;
    }

    const path = location.pathname;
    if (path !== lastPath) {
      lastPath = path;
      waitingRoomNotified = false;
      loginNotified = false;
    }

    const seatsMatch = path.match(/^\/shows\/([^/]+)\/seats\/?$/);
    if (seatsMatch) {
      const showId = decodeURIComponent(seatsMatch[1]);
      if (!seatFlowRunning) {
        runSeatSelectionFlow(showId);
      }
      return;
    }

    if (path.startsWith("/checkout")) {
      if (!checkoutFlowRunning) {
        runCheckoutFlow();
      }
      return;
    }

    if (isSignInScreen() && !loginNotified) {
      loginNotified = true;
      playBeep("attention");
      updateHud("Sign in required! Please log in to starcineplex.com.", "#dc2626");
      await reportUpdate({
        status: "waiting_room",
        message: "Sign in required on starcineplex.com!",
        notify: true,
        notifyTitle: "Sign In Required!"
      });
    }
  }

  // Watch for Next.js SPA route transitions & storage job updates
  setInterval(checkCurrentRoute, 200);
  window.addEventListener("popstate", checkCurrentRoute);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[STORAGE_KEYS.ACTIVE_JOB]) {
      checkCurrentRoute();
    }
  });

  // Initial check
  checkCurrentRoute();
})();

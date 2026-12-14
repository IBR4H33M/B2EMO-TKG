(function (root) {
  "use strict";

  const TIME_WINDOWS = {
    morning: { start: 9 * 60, end: 12 * 60 + 59 },
    afternoon: { start: 13 * 60, end: 17 * 60 + 29 },
    evening: { start: 17 * 60 + 30, end: 23 * 60 + 59 },
    night: { start: 20 * 60, end: 23 * 60 + 59 }
  };

  /**
   * Parse "19:00", "7:00 PM", "3:45pm", "11:30 AM" into minutes from midnight.
   * Returns null if not a clock time.
   */
  function parseClockTimeToMinutes(str) {
    if (!str || typeof str !== "string") return null;
    const clean = str.trim().toLowerCase();
    // 12-hour format: 7:00 pm, 7pm, 11:30am
    const m12 = clean.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
    if (m12) {
      let h = parseInt(m12[1], 10);
      const min = m12[2] ? parseInt(m12[2], 10) : 0;
      const meridiem = m12[3];
      if (h < 1 || h > 12 || min < 0 || min > 59) return null;
      if (meridiem === "am") {
        h = h === 12 ? 0 : h;
      } else {
        h = h === 12 ? 12 : h + 12;
      }
      return h * 60 + min;
    }
    // 24-hour format: 19:00, 9:30
    const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
      const h = parseInt(m24[1], 10);
      const min = parseInt(m24[2], 10);
      if (h < 0 || h > 23 || min < 0 || min > 59) return null;
      return h * 60 + min;
    }
    return null;
  }

  /**
   * Parse a preferred slot string (exact time, range "14:00-18:00", or window "evening"/"afternoon"/"morning"/"any").
   */
  function parseSlotSpec(raw) {
    if (!raw || typeof raw !== "string") return null;
    const clean = raw.trim().toLowerCase();
    if (!clean) return null;
    if (clean === "any" || clean === "*") return { kind: "any" };
    if (TIME_WINDOWS[clean]) {
      return { kind: "window", ...TIME_WINDOWS[clean], label: clean };
    }
    const rangeMatch = clean.split(/\s*-\s*/);
    if (rangeMatch.length === 2) {
      const s = parseClockTimeToMinutes(rangeMatch[0]);
      const e = parseClockTimeToMinutes(rangeMatch[1]);
      if (s !== null && e !== null) {
        return { kind: "window", start: Math.min(s, e), end: Math.max(s, e), label: clean };
      }
    }
    const exact = parseClockTimeToMinutes(clean);
    if (exact !== null) {
      return { kind: "exact", minutes: exact, label: clean };
    }
    return null;
  }

  /**
   * Score how well a show's time matches a venue's ordered preferredTimes list.
   * Lower rank = better match. Returns { matched: boolean, rank: number, minDistance: number }.
   */
  function scoreShowTime(showTimeStr, preferredTimes) {
    const showMin = parseClockTimeToMinutes(showTimeStr);
    if (showMin === null) return { matched: false, rank: 99999, minDistance: 99999 };
    const specs = (Array.isArray(preferredTimes) ? preferredTimes : [])
      .map(parseSlotSpec)
      .filter(Boolean);

    if (specs.length === 0) {
      return { matched: true, rank: 0, minDistance: 0 };
    }

    let bestDist = Infinity;
    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      if (spec.kind === "any") {
        return { matched: true, rank: i * 10, minDistance: 0 };
      }
      if (spec.kind === "exact") {
        const diff = Math.abs(showMin - spec.minutes);
        if (diff < bestDist) bestDist = diff;
        if (diff <= 15) {
          // Within ±15 mins counts as matching that preferred slot (exact 0 diff beats ±15)
          return { matched: true, rank: i * 20 + diff, minDistance: diff };
        }
      } else if (spec.kind === "window") {
        if (showMin >= spec.start && showMin <= spec.end) {
          return { matched: true, rank: i * 20, minDistance: 0 };
        }
        const dist = showMin < spec.start ? spec.start - showMin : showMin - spec.end;
        if (dist < bestDist) bestDist = dist;
      }
    }

    return {
      matched: false,
      rank: 10000 + (Number.isFinite(bestDist) ? bestDist : 9999),
      minDistance: Number.isFinite(bestDist) ? bestDist : 9999
    };
  }

  function getShowEffectivePriceBdt(show, preferredCategories) {
    const pricing = Array.isArray(show?.pricing) ? show.pricing : [];
    const prefSet = new Set(
      (Array.isArray(preferredCategories) ? preferredCategories : []).map((c) => String(c).toLowerCase())
    );
    const matchingPrices = pricing
      .filter((p) => prefSet.size === 0 || prefSet.has(String(p.category || "").toLowerCase()))
      .map((p) => Number(p.price) / 100)
      .filter((v) => Number.isFinite(v) && v > 0);

    if (matchingPrices.length > 0) {
      return Math.min(...matchingPrices);
    }
    const allPrices = pricing
      .map((p) => Number(p.price) / 100)
      .filter((v) => Number.isFinite(v) && v > 0);
    if (allPrices.length > 0) {
      return Math.min(...allPrices);
    }
    if (show?.priceRange && Number.isFinite(show.priceRange.minPaisa)) {
      return show.priceRange.minPaisa / 100;
    }
    return null;
  }

  function scoreFormat(formatStr, formatPreference) {
    const fmt = String(formatStr || "").toUpperCase();
    switch (formatPreference) {
      case "3D-only":
        return fmt === "3D" ? 0 : -1;
      case "2D-only":
        return fmt === "2D" ? 0 : -1;
      case "3D-first":
        return fmt === "3D" ? 0 : 1;
      case "2D-first":
        return fmt === "2D" ? 0 : 1;
      default:
        return 0;
    }
  }

  /**
   * Filter and rank Star Cineplex shows according to user priorities:
   * 1. Earliest date (>= minDate)
   * 2. Priority venue order
   * 3. Venue's preferred timeslot order
   * 4. Format preference
   * 5. Higher availableSeats
   */
  function rankShows(shows, config, excludedShowIds) {
    if (!Array.isArray(shows) || shows.length === 0) return [];
    const excluded = excludedShowIds instanceof Set ? excludedShowIds : new Set(excludedShowIds || []);
    const seatCount = Math.max(1, Number(config?.seatCount) || 1);
    const venues = Array.isArray(config?.venues) ? config.venues : [];

    // Build lookup for enabled venues in priority order
    const enabledVenueMap = new Map();
    let priorityIdx = 0;
    for (const v of venues) {
      if (v && v.enabled && v.id) {
        enabledVenueMap.set(v.id, { venue: v, priority: priorityIdx++ });
      }
    }

    const minDate = (config?.minDate || "").trim();
    const maxDate = (config?.maxDate || "").trim();
    const strictTimeMatch = Boolean(config?.strictTimeMatch);
    const globalMaxPrice = config?.globalMaxPriceBdt ? Number(config.globalMaxPriceBdt) : null;

    const candidates = [];

    for (const show of shows) {
      if (!show || !show.id) continue;
      if (excluded.has(show.id)) continue;
      if (String(show.status || "").toLowerCase() !== "selling") continue;
      if (String(show.effectiveSalesChannel || "").toLowerCase() === "counteronly") continue;
      if (typeof show.availableSeats === "number" && show.availableSeats < seatCount) continue;

      const showDate = String(show.date || "").slice(0, 10);
      if (!showDate) continue;
      if (minDate && showDate < minDate) continue;
      if (maxDate && showDate > maxDate) continue;

      const venueEntry = enabledVenueMap.get(show.venueId);
      if (!venueEntry) continue;

      const fmtScore = scoreFormat(show.format, config?.formatPreference || "any");
      if (fmtScore < 0) continue;

      const effectivePrice = getShowEffectivePriceBdt(show, config?.preferredCategories);
      const venueMaxPrice = venueEntry.venue.maxPriceBdt ? Number(venueEntry.venue.maxPriceBdt) : null;
      const cap =
        venueMaxPrice && globalMaxPrice
          ? Math.min(venueMaxPrice, globalMaxPrice)
          : venueMaxPrice || globalMaxPrice;
      if (cap && effectivePrice !== null && effectivePrice > cap) continue;

      const timeScore = scoreShowTime(show.time, venueEntry.venue.preferredTimes);
      if (strictTimeMatch && !timeScore.matched) continue;

      candidates.push({
        show,
        date: showDate,
        venuePriority: venueEntry.priority,
        venueName: venueEntry.venue.shortName || venueEntry.venue.name,
        timeRank: timeScore.rank,
        timeMatched: timeScore.matched,
        formatScore: fmtScore,
        effectivePriceBdt: effectivePrice
      });
    }

    candidates.sort((a, b) => {
      // 1. Earliest date FIRST
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      // 2. Priority venue order
      if (a.venuePriority !== b.venuePriority) return a.venuePriority - b.venuePriority;
      // 3. Venue's preferred timeslot order
      if (a.timeRank !== b.timeRank) return a.timeRank - b.timeRank;
      // 4. Format preference
      if (a.formatScore !== b.formatScore) return a.formatScore - b.formatScore;
      // 5. Earlier showtime on exact tie
      const tA = parseClockTimeToMinutes(a.show.time) ?? 9999;
      const tB = parseClockTimeToMinutes(b.show.time) ?? 9999;
      if (tA !== tB) return tA - tB;
      // 6. More available seats
      return (b.show.availableSeats || 0) - (a.show.availableSeats || 0);
    });

    return candidates;
  }

  /**
   * Normalize seat availability object into ordered rows and select the best middle seat group(s).
   * Returns an array of candidate groups sorted best-first:
   *   [{ seatIds: [...], labels: [...], row: "F", category: "premium", score: 0.25 }, ...]
   */
  function rankSeatGroups(availabilityData, config) {
    const rawSeats = Array.isArray(availabilityData?.seats) ? availabilityData.seats : [];
    if (rawSeats.length === 0) return [];

    const seatCount = Math.max(1, Number(config?.seatCount) || 1);
    const prefCategories = (Array.isArray(config?.preferredCategories) ? config.preferredCategories : ["premium"])
      .map((c) => String(c).toLowerCase().trim())
      .filter((c) => Boolean(c) && c !== "any");
    const allowCategoryFallback = config?.allowCategoryFallback !== false;
    const centerMode = config?.seatCenterMode || "category-center";

    // Determine effective Max BDT price cap (from venue maxPriceBdt and/or globalMaxPriceBdt)
    const globalCap = config?.globalMaxPriceBdt ? Number(config.globalMaxPriceBdt) : null;
    let venueCap = null;
    if (availabilityData?.venueId && Array.isArray(config?.venues)) {
      const v = config.venues.find((x) => x && x.id === availabilityData.venueId);
      if (v && v.maxPriceBdt) venueCap = Number(v.maxPriceBdt);
    }
    const maxPriceCapBdt =
      venueCap && globalCap ? Math.min(venueCap, globalCap) : venueCap || globalCap;

    // Build category -> priceBdt lookup when show pricing array is available
    const categoryPriceBdt = new Map();
    if (Array.isArray(availabilityData?.pricing)) {
      for (const p of availabilityData.pricing) {
        const cat = String(p?.category || "").toLowerCase().trim();
        const bdt = Number(p?.price) / 100;
        if (cat && Number.isFinite(bdt) && bdt > 0) {
          categoryPriceBdt.set(cat, bdt);
        }
      }
    }

    // Preserve row order as given by API (front-to-back A, B, C, ..., S)
    const rowOrder = [];
    const rowSeen = new Set();
    let minCol = Infinity;
    let maxCol = -Infinity;

    const normalized = rawSeats.map((s) => {
      const id = s.seatId || s.id;
      const row = String(s.row || "").trim();
      const col = Number(s.column);
      const width = Number.isFinite(Number(s.width)) && Number(s.width) >= 1 ? Math.floor(Number(s.width)) : 1;
      const category = String(s.category || "regular").toLowerCase().trim();
      const status = String(s.status || "").toLowerCase().trim();
      const catPrice = categoryPriceBdt.get(category);
      const overBudget =
        Boolean(maxPriceCapBdt) && catPrice !== undefined && catPrice > maxPriceCapBdt;
      const available =
        status === "available" &&
        !s.onlineLocked &&
        !s.onlineHold &&
        !s.disabled &&
        !s.wheelchair &&
        !overBudget;

      if (row && !rowSeen.has(row)) {
        rowSeen.add(row);
        rowOrder.push(row);
      }
      if (Number.isFinite(col)) {
        if (col < minCol) minCol = col;
        if (col + width - 1 > maxCol) maxCol = col + width - 1;
      }

      return {
        id,
        label: s.label || id,
        row,
        column: col,
        width,
        category,
        available
      };
    });

    if (rowOrder.length === 0 || !Number.isFinite(minCol) || !Number.isFinite(maxCol)) {
      return [];
    }

    const rowIndexMap = new Map(rowOrder.map((r, i) => [r, i]));
    const hallCenterCol = (minCol + maxCol) / 2;
    const hallCenterRowIdx = (rowOrder.length - 1) / 2;

    // Build category tiers: each preferred category in order, then fallback categories if allowed
    const allCategoriesPresent = Array.from(new Set(normalized.map((s) => s.category)));
    const categoryTiers = [];
    if (prefCategories.length > 0) {
      for (const cat of prefCategories) {
        if (allCategoriesPresent.includes(cat)) {
          categoryTiers.push([cat]);
        }
      }
      if (allowCategoryFallback) {
        const remaining = allCategoriesPresent.filter((c) => !prefCategories.includes(c));
        if (remaining.length > 0) categoryTiers.push(remaining);
      }
    } else {
      categoryTiers.push(allCategoriesPresent);
    }

    const results = [];

    for (let tierIdx = 0; tierIdx < categoryTiers.length; tierIdx++) {
      const allowedSet = new Set(categoryTiers[tierIdx]);
      const tierSeats = normalized.filter((s) => allowedSet.has(s.category));
      if (tierSeats.length === 0) continue;

      // Determine row blocks for this tier.
      // In halls like Centrepoint Hall 1, Premium exists both in front (A..J) and back (L..S) separated by Semi Recliner (K).
      // For "category-center", compute the target row center cleanly:
      // - If rows form a single contiguous block (most halls), use its midpoint.
      // - If split by a middle VIP/recliner row, use the overall hall center row (or slightly front/back of center) so seats sit right in the middle of the auditorium!
      const tierRowIndices = Array.from(new Set(tierSeats.map((s) => rowIndexMap.get(s.row)))).sort((a, b) => a - b);
      const minTierRow = tierRowIndices[0];
      const maxTierRow = tierRowIndices[tierRowIndices.length - 1];
      const hasSplitGap = tierRowIndices.some((idx, i) => i > 0 && idx - tierRowIndices[i - 1] > 1);

      let targetRowIdx;
      if (centerMode === "hall-center") {
        targetRowIdx = hallCenterRowIdx;
      } else if (centerMode === "back-center") {
        // Classic cinema sweet spot (~58% from screen to back)
        targetRowIdx = (rowOrder.length - 1) * 0.58;
      } else {
        // "category-center"
        if (hasSplitGap) {
          // Pick the geometric center of the front-main block if it spans rows near the middle, or hall center
          // Specifically, find the first contiguous sub-block (e.g., A..J) vs whole hall center:
          // Actually in a split hall (A..J, K recliner, L..S), row F/G/H/J or L are all near the center;
          // using 0.45..0.50 of the hall puts us right around G-H-J (or F in a 10-row hall).
          targetRowIdx = (minTierRow + maxTierRow) / 2;
        } else {
          targetRowIdx = (minTierRow + maxTierRow) / 2;
        }
      }

      // Compute horizontal center: use hall bounding box center so seats align with screen center
      const tierMinCol = Math.min(...tierSeats.map((s) => s.column));
      const tierMaxCol = Math.max(...tierSeats.map((s) => s.column + s.width - 1));
      const targetCol = centerMode === "hall-center" ? hallCenterCol : (hallCenterCol * 0.7 + ((tierMinCol + tierMaxCol) / 2) * 0.3);

      // Group available seats in this tier by row and sort by column
      const byRow = new Map();
      for (const s of tierSeats) {
        if (!s.available) continue;
        if (!byRow.has(s.row)) byRow.set(s.row, []);
        byRow.get(s.row).push(s);
      }

      const tierCandidates = [];

      for (const [rowLabel, rowSeats] of byRow.entries()) {
        rowSeats.sort((a, b) => a.column - b.column);
        const rIdx = rowIndexMap.get(rowLabel);

        // Find contiguous sliding windows of size `seatCount` with NO column gaps (no splitting across aisles)
        for (let i = 0; i <= rowSeats.length - seatCount; i++) {
          const group = [rowSeats[i]];
          let contiguous = true;
          for (let k = 1; k < seatCount; k++) {
            const prev = rowSeats[i + k - 1];
            const curr = rowSeats[i + k];
            if (curr.column !== prev.column + prev.width) {
              contiguous = false;
              break;
            }
            group.push(curr);
          }
          if (!contiguous) continue;

          const startCol = group[0].column;
          const last = group[group.length - 1];
          const endCol = last.column + last.width - 1;
          const groupMidCol = (startCol + endCol) / 2;

          // Weighted Euclidean distance:
          // Horizontal alignment with screen center matters slightly more than row offset
          const colDist = Math.abs(groupMidCol - targetCol);
          const rowDist = Math.abs(rIdx - targetRowIdx);
          // Slight tie-breaker favoring middle/slightly-back over very front rows
          const frontBiasPenalty = rIdx < targetRowIdx ? 0.05 * rowDist : 0;
          const score = Math.hypot(colDist * 1.15, rowDist * 1.4) + frontBiasPenalty;

          tierCandidates.push({
            tier: tierIdx,
            seatIds: group.map((g) => g.id),
            labels: group.map((g) => g.label),
            row: rowLabel,
            category: group[0].category,
            midCol: groupMidCol,
            rowIdx: rIdx,
            score
          });
        }
      }

      tierCandidates.sort((a, b) => a.score - b.score);
      results.push(...tierCandidates);
    }

    return results;
  }

  function formatTime12h(time24) {
    const mins = parseClockTimeToMinutes(time24);
    if (mins === null) return String(time24 || "");
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  }

  const api = {
    parseClockTimeToMinutes,
    parseSlotSpec,
    scoreShowTime,
    getShowEffectivePriceBdt,
    rankShows,
    rankSeatGroups,
    formatTime12h
  };

  root.SCMatcher = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);

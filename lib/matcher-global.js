(function (root) {
  "use strict";

  const TIME_WINDOWS = {
    morning: { start: 9 * 60, end: 12 * 60 + 59 },
    afternoon: { start: 13 * 60, end: 17 * 60 + 29 },
    evening: { start: 17 * 60 + 30, end: 20 * 60 + 29 },
    night: { start: 20 * 60 + 30, end: 23 * 60 + 59 }
  };

  // Canonical fallback priority order when preferred zone is unavailable:
  // center > center-right > center-left > center-back > right-back > left-back > center-front > front-right > front-left
  const ZONE_FALLBACK_ORDER = [
    "center",
    "center-right",
    "center-left",
    "center-back",
    "right-back",
    "left-back",
    "center-front",
    "front-right",
    "front-left"
  ];

  // Large Center box boundaries (normalized 0..1 visual coordinates: X left->right, Y front/screen->back)
  // Matches the wide middle seating block & middle rows (F..L in a 15-row hall)
  const ZONE_BOUNDS = {
    X_LEFT_MAX: 0.24,
    X_RIGHT_MIN: 0.76,
    Y_FRONT_MAX: 0.30,
    Y_BACK_MIN: 0.76
  };

  // Target anchor points (xNorm, yNorm) inside each of the 9 zones (hugging inward toward screen center)
  const ZONE_ANCHORS = {
    "center": { x: 0.50, y: 0.53 },
    "center-right": { x: 0.82, y: 0.53 },
    "center-left": { x: 0.18, y: 0.53 },
    "center-back": { x: 0.50, y: 0.84 },
    "right-back": { x: 0.82, y: 0.84 },
    "left-back": { x: 0.18, y: 0.84 },
    "center-front": { x: 0.50, y: 0.20 },
    "front-right": { x: 0.82, y: 0.20 },
    "front-left": { x: 0.18, y: 0.20 }
  };

  function classifyZone(xNorm, yNorm) {
    const xBand =
      xNorm < ZONE_BOUNDS.X_LEFT_MAX
        ? "left"
        : xNorm > ZONE_BOUNDS.X_RIGHT_MIN
          ? "right"
          : "center";
    const yBand =
      yNorm < ZONE_BOUNDS.Y_FRONT_MAX
        ? "front"
        : yNorm > ZONE_BOUNDS.Y_BACK_MIN
          ? "back"
          : "center";

    if (yBand === "center") {
      if (xBand === "center") return "center";
      if (xBand === "right") return "center-right";
      return "center-left";
    }
    if (yBand === "back") {
      if (xBand === "center") return "center-back";
      if (xBand === "right") return "right-back";
      return "left-back";
    }
    // front
    if (xBand === "center") return "center-front";
    if (xBand === "right") return "front-right";
    return "front-left";
  }

  function buildZoneRankMap(preferredZone) {
    const pref = ZONE_ANCHORS[preferredZone] ? preferredZone : "center";
    const ordered = [pref, ...ZONE_FALLBACK_ORDER.filter((z) => z !== pref)];
    const map = new Map();
    ordered.forEach((z, idx) => map.set(z, idx));
    return map;
  }

  /**
   * Parse "19:00", "7:00 PM", "3:45pm", "11:30 AM" into minutes from midnight.
   */
  function parseClockTimeToMinutes(str) {
    if (!str || typeof str !== "string") return null;
    const clean = str.trim().toLowerCase();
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
    const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) {
      const h = parseInt(m24[1], 10);
      const min = parseInt(m24[2], 10);
      if (h < 0 || h > 23 || min < 0 || min > 59) return null;
      return h * 60 + min;
    }
    return null;
  }

  function parseSlotSpec(raw) {
    if (!raw || typeof raw !== "string") return null;
    const clean = raw.trim().toLowerCase();
    if (!clean) return null;
    if (clean === "any" || clean === "*") return { kind: "any" };

    // Support optional "|category" tag (e.g. "18:45|premium" or "19:15|royal")
    let timePart = clean;
    let categoryTag = null;
    if (clean.includes("|")) {
      const [tp, cp] = clean.split("|");
      timePart = tp.trim();
      categoryTag = cp ? cp.trim() : null;
    }

    if (TIME_WINDOWS[timePart]) {
      return { kind: "window", ...TIME_WINDOWS[timePart], category: categoryTag, label: clean };
    }
    const rangeMatch = timePart.split(/\s*-\s*/);
    if (rangeMatch.length === 2) {
      const s = parseClockTimeToMinutes(rangeMatch[0]);
      const e = parseClockTimeToMinutes(rangeMatch[1]);
      if (s !== null && e !== null) {
        return {
          kind: "window",
          start: Math.min(s, e),
          end: Math.max(s, e),
          category: categoryTag,
          label: clean
        };
      }
    }
    const exact = parseClockTimeToMinutes(timePart);
    if (exact !== null) {
      return { kind: "exact", minutes: exact, category: categoryTag, label: clean };
    }
    return null;
  }

  function scoreShowTime(showTimeStr, preferredTimes, showPricing) {
    const showMin = parseClockTimeToMinutes(showTimeStr);
    if (showMin === null) return { matched: false, rank: 99999, minDistance: 99999 };
    const specs = (Array.isArray(preferredTimes) ? preferredTimes : [])
      .map(parseSlotSpec)
      .filter(Boolean);

    if (specs.length === 0) {
      return { matched: true, rank: 0, minDistance: 0 };
    }

    const showCats = new Set(
      (Array.isArray(showPricing) ? showPricing : []).map((p) =>
        String(p?.category || "").toLowerCase().trim()
      )
    );

    let bestDist = Infinity;
    let bestMatchRank = Infinity;
    let matchedAny = false;

    for (let i = 0; i < specs.length; i++) {
      const spec = specs[i];
      const catPenalty =
        spec.category && showCats.size > 0 && !showCats.has(spec.category) ? 12 : 0;

      if (spec.kind === "any") {
        const r = i * 30 + catPenalty;
        if (r < bestMatchRank) bestMatchRank = r;
        matchedAny = true;
        bestDist = 0;
        continue;
      }
      if (spec.kind === "exact") {
        const diff = Math.abs(showMin - spec.minutes);
        if (diff < bestDist) bestDist = diff;
        if (diff <= 15) {
          matchedAny = true;
          const r = i * 30 + diff + catPenalty;
          if (r < bestMatchRank) bestMatchRank = r;
        }
      } else if (spec.kind === "window") {
        if (showMin >= spec.start && showMin <= spec.end) {
          matchedAny = true;
          const r = i * 30 + catPenalty;
          if (r < bestMatchRank) bestMatchRank = r;
          bestDist = 0;
        } else {
          const dist = showMin < spec.start ? spec.start - showMin : showMin - spec.end;
          if (dist < bestDist) bestDist = dist;
        }
      }
    }

    if (matchedAny) {
      return {
        matched: true,
        rank: bestMatchRank,
        minDistance: Number.isFinite(bestDist) ? bestDist : 0
      };
    }

    // Automatic fallback to any available timeslot at this venue (closest time first)
    return {
      matched: false,
      rank: 10000 + (Number.isFinite(bestDist) ? bestDist : 9999),
      minDistance: Number.isFinite(bestDist) ? bestDist : 9999
    };
  }

  function getShowEffectivePriceBdt(show, preferredCategories) {
    const pricing = Array.isArray(show?.pricing) ? show.pricing : [];
    const prefSet = new Set(
      (Array.isArray(preferredCategories) ? preferredCategories : [])
        .map((c) => String(c).toLowerCase().trim())
        .filter((c) => Boolean(c) && c !== "any")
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

  function rankShows(shows, config, excludedShowIds) {
    if (!Array.isArray(shows) || shows.length === 0) return [];
    const excluded = excludedShowIds instanceof Set ? excludedShowIds : new Set(excludedShowIds || []);
    const seatCount = Math.max(1, Number(config?.seatCount) || 1);
    const venues = Array.isArray(config?.venues) ? config.venues : [];

    const enabledVenueMap = new Map();
    let priorityIdx = 0;
    for (const v of venues) {
      if (v && v.enabled && v.id) {
        enabledVenueMap.set(v.id, { venue: v, priority: priorityIdx++ });
      }
    }

    const minDate = (config?.minDate || "").trim();
    const maxDate = config?.onlyEarliestDate && minDate ? minDate : (config?.maxDate || "").trim();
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

      const timeScore = scoreShowTime(show.time, venueEntry.venue.preferredTimes, show.pricing);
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
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.venuePriority !== b.venuePriority) return a.venuePriority - b.venuePriority;
      if (a.timeRank !== b.timeRank) return a.timeRank - b.timeRank;
      if (a.formatScore !== b.formatScore) return a.formatScore - b.formatScore;
      const tA = parseClockTimeToMinutes(a.show.time) ?? 9999;
      const tB = parseClockTimeToMinutes(b.show.time) ?? 9999;
      if (tA !== tB) return tA - tB;
      return (b.show.availableSeats || 0) - (a.show.availableSeats || 0);
    });

    return candidates;
  }

  /**
   * Generate balanced integer partitions of `total` across `numRows` rows (differing by at most 1).
   * Example: total=5, numRows=2 -> [[2, 3], [3, 2]] (puts front-smaller/back-larger first like sample images).
   * Example: total=7, numRows=2 -> [[3, 4], [4, 3]].
   * Example: total=5, numRows=3 -> [[1, 2, 2], [2, 2, 1], [2, 1, 2]].
   */
  function getBalancedRowSplits(total, numRows) {
    if (numRows <= 1 || total <= 1) return [[total]];
    const k = Math.min(numRows, total);
    const base = Math.floor(total / k);
    const rem = total % k;
    if (rem === 0) {
      return [Array(k).fill(base)];
    }
    // Generate unique permutations of (k - rem) copies of `base` and `rem` copies of `base + 1`
    const results = [];
    function backtrack(current, countPlus) {
      if (current.length === k) {
        if (countPlus === rem) results.push(current);
        return;
      }
      const slotsLeft = k - current.length;
      // Prefer `base` in earlier (front) rows and `base + 1` in later (back) rows first
      if (slotsLeft > rem - countPlus) {
        backtrack([...current, base], countPlus);
      }
      if (countPlus < rem) {
        backtrack([...current, base + 1], countPlus + 1);
      }
    }
    backtrack([], 0);
    return results;
  }

  /**
   * Build all contiguous runs of length `len` in a column-sorted array of available seats for one row.
   */
  function buildRowSegments(rowSeats, len, rIdx, rowLabel) {
    const segs = [];
    if (rowSeats.length < len) return segs;
    for (let i = 0; i <= rowSeats.length - len; i++) {
      const seats = [rowSeats[i]];
      let contiguous = true;
      for (let m = 1; m < len; m++) {
        const prev = rowSeats[i + m - 1];
        const curr = rowSeats[i + m];
        if (curr.column !== prev.column + prev.width) {
          contiguous = false;
          break;
        }
        seats.push(curr);
      }
      if (!contiguous) continue;
      const startCol = seats[0].column;
      const last = seats[seats.length - 1];
      const endCol = last.column + last.width - 1;
      segs.push({
        seats,
        rIdx,
        rowLabel,
        len,
        startCol,
        endCol,
        midCol: (startCol + endCol) / 2
      });
    }
    return segs;
  }

  /**
   * Check whether two back-to-back row segments align cleanly as a tight block
   * (matching the sample images: directly stacked or sharing a clean left/right edge without diagonal drift).
   */
  function areRowSegmentsAligned(segA, segB) {
    const overlapStart = Math.max(segA.startCol, segB.startCol);
    const overlapEnd = Math.min(segA.endCol, segB.endCol);
    const overlapCols = overlapEnd - overlapStart + 1;
    const minLen = Math.min(segA.len, segB.len);

    if (minLen === 1) {
      // If one row has 1 seat (e.g. 1+1 or 1+2), that single seat must sit directly on an overlapping column
      return overlapCols >= 1 && Math.abs(segA.midCol - segB.midCol) <= 1.0;
    }
    // At least (minLen - 1) columns overlap AND centers stay within 1.5 columns
    return overlapCols >= minLen - 1 && Math.abs(segA.midCol - segB.midCol) <= 1.5;
  }

  /**
   * Find all seat groups in `byRowIdx` matching a specific orientation:
   * - "adjacent": 1 row of `seatCount` seats
   * - "clustered-2": 2 consecutive rows
   * - "clustered-3": min(3, seatCount) consecutive rows
   */
  function collectOrientationGroups(byRowIdx, rowOrder, seatCount, orientation) {
    const targetRows =
      seatCount <= 1 || orientation === "adjacent"
        ? 1
        : orientation === "clustered-2"
          ? 2
          : Math.min(3, seatCount);

    const splits = getBalancedRowSplits(seatCount, targetRows);
    const rawGroups = [];

    // Precompute segments per (rIdx, len)
    const segCache = new Map();
    const getSegs = (rIdx, len) => {
      const key = `${rIdx}:${len}`;
      if (!segCache.has(key)) {
        const seats = byRowIdx.get(rIdx) || [];
        segCache.set(key, buildRowSegments(seats, len, rIdx, rowOrder[rIdx]));
      }
      return segCache.get(key);
    };

    if (targetRows === 1) {
      for (const rIdx of byRowIdx.keys()) {
        for (const seg of getSegs(rIdx, seatCount)) {
          rawGroups.push({
            segments: [seg],
            seats: seg.seats,
            alignPenalty: 0,
            splitOrderPenalty: 0
          });
        }
      }
      return rawGroups;
    }

    const maxRowIdx = rowOrder.length - 1;
    for (let splitIdx = 0; splitIdx < splits.length; splitIdx++) {
      const split = splits[splitIdx];
      const k = split.length;
      const splitOrderPenalty = splitIdx * 0.015; // tiny tie-breaker favoring smaller-front / larger-back like images

      for (let startR = 0; startR <= maxRowIdx - k + 1; startR++) {
        // Check all k consecutive rows exist in this tier
        let allRowsExist = true;
        for (let j = 0; j < k; j++) {
          if (!byRowIdx.has(startR + j)) {
            allRowsExist = false;
            break;
          }
        }
        if (!allRowsExist) continue;

        if (k === 2) {
          const segs0 = getSegs(startR, split[0]);
          const segs1 = getSegs(startR + 1, split[1]);
          for (const s0 of segs0) {
            for (const s1 of segs1) {
              if (!areRowSegmentsAligned(s0, s1)) continue;
              const edgeAligned = s0.startCol === s1.startCol || s0.endCol === s1.endCol;
              const midDiff = Math.abs(s0.midCol - s1.midCol);
              const alignPenalty = midDiff * 0.06 + (edgeAligned ? 0 : 0.03);
              rawGroups.push({
                segments: [s0, s1],
                seats: [...s0.seats, ...s1.seats],
                alignPenalty,
                splitOrderPenalty
              });
            }
          }
        } else if (k === 3) {
          const segs0 = getSegs(startR, split[0]);
          const segs1 = getSegs(startR + 1, split[1]);
          const segs2 = getSegs(startR + 2, split[2]);
          for (const s0 of segs0) {
            for (const s1 of segs1) {
              if (!areRowSegmentsAligned(s0, s1)) continue;
              for (const s2 of segs2) {
                if (!areRowSegmentsAligned(s1, s2)) continue;
                if (Math.abs(s0.midCol - s2.midCol) > 1.5) continue;
                const midDiff =
                  Math.abs(s0.midCol - s1.midCol) +
                  Math.abs(s1.midCol - s2.midCol) +
                  Math.abs(s0.midCol - s2.midCol) * 0.5;
                rawGroups.push({
                  segments: [s0, s1, s2],
                  seats: [...s0.seats, ...s1.seats, ...s2.seats],
                  alignPenalty: midDiff * 0.05,
                  splitOrderPenalty
                });
              }
            }
          }
        }
      }
    }

    return rawGroups;
  }

  /**
   * Select and rank seat groups according to:
   * 1. Preferred seat category (with Max BDT safeguard and optional category fallback)
   * 2. Preferred orientation (adjacent | clustered-2 | clustered-3, with last-resort orientation fallback)
   * 3. 9-Zone Position Preference + automatic fallback priority:
   *    preferredZone -> center > center-right > center-left > center-back > right-back > left-back > center-front > front-right > front-left
   */
  function rankSeatGroups(availabilityData, config) {
    const rawSeats = Array.isArray(availabilityData?.seats) ? availabilityData.seats : [];
    if (rawSeats.length === 0) return [];

    const seatCount = Math.max(1, Number(config?.seatCount) || 1);
    const requestedOrientation =
      seatCount === 1 ? "adjacent" : config?.seatOrientation || "adjacent";
    const positionPreference = config?.positionPreference || "center";
    const zoneRankMap = buildZoneRankMap(positionPreference);

    const prefCategories = (
      Array.isArray(config?.preferredCategories) ? config.preferredCategories : ["premium"]
    )
      .map((c) => String(c).toLowerCase().trim())
      .filter((c) => Boolean(c) && c !== "any");
    const allowCategoryFallback = config?.allowCategoryFallback !== false;

    const globalCap = config?.globalMaxPriceBdt ? Number(config.globalMaxPriceBdt) : null;
    let venueCap = null;
    if (availabilityData?.venueId && Array.isArray(config?.venues)) {
      const v = config.venues.find((x) => x && x.id === availabilityData.venueId);
      if (v && v.maxPriceBdt) venueCap = Number(v.maxPriceBdt);
    }
    const maxPriceCapBdt =
      venueCap && globalCap ? Math.min(venueCap, globalCap) : venueCap || globalCap;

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

    const reverseColumnOrder = availabilityData?.orientation?.reverseColumnOrder === true;

    const rowOrder = [];
    const rowSeen = new Set();
    let minCol = Infinity;
    let maxCol = -Infinity;

    const normalized = rawSeats.map((s) => {
      const id = s.seatId || s.id;
      const row = String(s.row || "").trim();
      const col = Number(s.column);
      const width =
        Number.isFinite(Number(s.width)) && Number(s.width) >= 1 ? Math.floor(Number(s.width)) : 1;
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
    const colSpan = Math.max(1, maxCol - minCol);
    const rowSpan = Math.max(1, rowOrder.length - 1);

    const toVisualX = (colVal) => {
      const raw = (colVal - minCol) / colSpan;
      const clamped = Math.max(0, Math.min(1, raw));
      return reverseColumnOrder ? 1 - clamped : clamped;
    };

    const toVisualY = (rIdxVal) => {
      if (rowOrder.length <= 1) return 0.5;
      return Math.max(0, Math.min(1, rIdxVal / rowSpan));
    };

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

    // Orientation fallback chain if primary orientation has 0 fits in a tier
    const orientationOrder =
      seatCount <= 1
        ? ["adjacent"]
        : [
            requestedOrientation,
            ...["adjacent", "clustered-2", "clustered-3"].filter((o) => o !== requestedOrientation)
          ];

    const results = [];

    for (let tierIdx = 0; tierIdx < categoryTiers.length; tierIdx++) {
      const allowedSet = new Set(categoryTiers[tierIdx]);
      const byRowIdx = new Map();

      for (const s of normalized) {
        if (!s.available || !allowedSet.has(s.category)) continue;
        const rIdx = rowIndexMap.get(s.row);
        if (rIdx === undefined) continue;
        if (!byRowIdx.has(rIdx)) byRowIdx.set(rIdx, []);
        byRowIdx.get(rIdx).push(s);
      }

      if (byRowIdx.size === 0) continue;
      for (const arr of byRowIdx.values()) {
        arr.sort((a, b) => a.column - b.column);
      }

      for (let orientIdx = 0; orientIdx < orientationOrder.length; orientIdx++) {
        const orient = orientationOrder[orientIdx];
        const rawGroups = collectOrientationGroups(byRowIdx, rowOrder, seatCount, orient);
        if (rawGroups.length === 0) continue;

        const scored = rawGroups.map((g) => {
          // Compute visual centroid (xNorm, yNorm) across all seats in the group
          let sumCol = 0;
          let sumRow = 0;
          for (const s of g.seats) {
            sumCol += s.column + (s.width - 1) / 2;
            sumRow += rowIndexMap.get(s.row);
          }
          const avgCol = sumCol / g.seats.length;
          const avgRowIdx = sumRow / g.seats.length;
          const xNorm = toVisualX(avgCol);
          const yNorm = toVisualY(avgRowIdx);

          const zone = classifyZone(xNorm, yNorm);
          const zoneRank = zoneRankMap.get(zone) ?? 99;
          const anchor = ZONE_ANCHORS[zone] || ZONE_ANCHORS.center;

          // Distance within the zone to that zone's optimal anchor
          const dx = Math.abs(xNorm - anchor.x);
          const dy = Math.abs(yNorm - anchor.y);
          const withinZoneDist = Math.hypot(dx * 1.15, dy * 1.1);

          const totalScore =
            orientIdx * 1000 +
            zoneRank * 10 +
            withinZoneDist +
            g.alignPenalty +
            g.splitOrderPenalty;

          return {
            tier: tierIdx,
            orientation: orient,
            zone,
            zoneRank,
            seatIds: g.seats.map((s) => s.id),
            labels: g.seats.map((s) => s.label),
            row: g.segments.map((seg) => seg.rowLabel).join("+"),
            category: g.seats[0].category,
            xNorm,
            yNorm,
            score: totalScore
          };
        });

        scored.sort((a, b) => a.score - b.score);
        results.push(...scored);
        // Once the preferred orientation yields valid candidates in this category tier, don't clutter with fallback orientations unless needed
        if (scored.length > 0 && orientIdx === 0) {
          break;
        }
      }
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
    ZONE_FALLBACK_ORDER,
    ZONE_BOUNDS,
    classifyZone,
    getBalancedRowSplits,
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

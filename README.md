# B2EMO-TKG

**B2EMO-TKG** is a fast, Manifest V3 Chrome Extension ticket grabber built for **Star Cineplex** (`starcineplex.com`) to catch midnight ticket drops (pre-configured for **Avengers: Doomsday**).

## Why a Chrome Extension?
Star Cineplex runs on the Kichole platform, which binds seat locks (`POST /api/shows/{showId}/lock-seats`) to your **browser session cookies and browser device key (`deviceProof`)**, and may enable a **Waiting Room / Cloudflare Turnstile** for major releases. Running directly inside Chrome gives you:
- **Sub-second API polling** (`api.kichole.com/inventory/api/shows`) instead of reloading full web pages.
- **Direct jump** to `https://starcineplex.com/shows/{showId}/seats` the moment a matching show goes live.
- **Valid device-bound seat locks** inside your logged-in browser session.
- **Instant audio & notification alerts** if a Waiting Room, Turnstile check, or Sign-In screen appears (it waits safely while you complete verification, then resumes automatically).

---

## Install in Chrome (1 minute)

1. Clone or download this repository (`git clone https://github.com/IBR4H33M/B2EMO-TKG.git` or **Code → Download ZIP** and extract it).
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the cloned/extracted `B2EMO-TKG` project folder (the directory containing `manifest.json`).
5. Pin **B2EMO-TKG** to your Chrome toolbar for quick access.

---

## Setup Before Release Night (Recommended Dry-Run)

1. **Log in to Star Cineplex first:** Visit [starcineplex.com](https://starcineplex.com) and sign in to your account so checkout never pauses for login.
2. **Test safely today using Dry-Run Mode:**
   - Open the extension popup.
   - In **Target & Drop**, click **Load all movies** and pick a currently showing movie (e.g., *The Hunger Games*).
   - Set **Earliest Show Date** to tomorrow and click **Check Matching Shows** to verify your venue/timeslot ranking.
   - In **Seats & Pay**, enable **Dry-Run Test Mode** (stops right *before* clicking `Pay ৳...`).
   - Click **Grab Now**. Watch it jump straight to the seat map, pick the middlest seat(s), click **Continue**, select **Bangla QR**, tick Terms & Conditions, and highlight the `Pay ৳...` button without initiating payment.
   - Click **CANCEL AND RELEASE MY SEATS** on the Star Cineplex checkout page when done testing.

---

## Arming for Avengers: Doomsday (12:00 AM Drop)

1. **Target & Drop tab:**
   - Select **Avengers: Doomsday**.
   - Set **Earliest Show Date** to `2026-12-18` (strictly grabs the earliest available date on or after this date).
   - Set **Scheduled Drop Time** to `2026-12-17 00:00:00` and pick how early to start polling (`5`–`30` minutes before drop; default `15` minutes).
2. **Venues & Times tab:**
   - Check/uncheck branches and use `▲` / `▼` to set your exact **venue priority**.
   - Use each venue's **timeslot dropdown** to select priority windows (`Morning (9:00 AM – 12:59 PM)`, `Afternoon (1:00 PM – 5:29 PM)`, `Evening (5:30 PM – 8:29 PM)`, `Night (8:30 PM – 11:59 PM)`) or exact venue showtimes + categories (e.g. `Evening (6:45 PM) — Premium / Semi-Recliner`). Selected slots appear as ordered tags below each venue, and if none are available, it automatically falls back to any open timeslot at that venue.
   - Optionally set **Max ৳** per venue (e.g. `900` to automatically skip ৳1,800 Royal/VIP halls).
3. **Seats & Pay tab:**
   - Choose **Number of Seats** (`1` to `10` seats).
   - Choose **Seat Orientation Preference** (enabled for `2+` seats: `Adjacent (side by side)`, `Clustered (2 rows)`, or `Clustered (3 rows)`).
   - Choose **Position Preference** across 9 auditorium zones (with an interactive 2D hall preview and automatic fallback: `Center > Center-Right > Center-Left > Center-Back > Right-Back > Left-Back > Center-Front > Front-Right > Front-Left`).
   - Choose **Preferred Category** (`Premium` default, or `Any (within Max ৳)`).
   - Confirm **Payment Method** (`Bangla QR` default, or switch to `Cards & more`).
   - Optionally enter your **Mobile Number** (or leave blank to keep your account's pre-filled number).
   - **Uncheck Dry-Run Test Mode** so it clicks `Pay ৳...` and stops there for you to scan the QR / pay.
4. Keep Chrome open and signed in on `starcineplex.com`, then click **Arm Drop** (or **Grab Now** a minute before midnight).

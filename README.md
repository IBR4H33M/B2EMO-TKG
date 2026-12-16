# B2EMO-TKG

**B2EMO-TKG** is a fast, Manifest V3 Chrome Extension ticket grabber built for **Star Cineplex** (`starcineplex.com`) to catch midnight ticket drops (pre-configured for **Avengers: Doomsday**).

## Why a Chrome Extension?
Star Cineplex runs on the Kichole platform, which binds seat locks (`POST /api/shows/{showId}/lock-seats`) to your **browser session cookies and browser device key (`deviceProof`)**, and may enable a **Waiting Room / Cloudflare Turnstile** for major releases. Running directly inside Chrome gives you:
- **Sub-second API polling** (`api.kichole.com/inventory/api/shows`) instead of reloading full web pages.
- **Direct jump** to `https://starcineplex.com/shows/{showId}/seats` the moment a matching show goes live.
- **Valid device-bound seat locks** inside your logged-in browser session.
- **Instant audio, desktop & phone alerts (`ntfy.sh`):** Triggers browser chimes, desktop notifications, and urgent push alarms to your phone if a Waiting Room, Turnstile check, or Sign-In screen appears (waiting safely while you complete verification, then resuming automatically), as well as the moment seats are locked and payment is ready.
- **Live login status** (`LOGGED IN` / `NOT LOGGED IN`) at the top of the popup, with a one-click **Sign In** link.

---

## Install in Chrome (1 minute)

1. Clone or download this repository (`git clone https://github.com/IBR4H33M/B2EMO-TKG.git` or **Code → Download ZIP** and extract it).
2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the cloned/extracted `B2EMO-TKG` project folder (the directory containing `manifest.json`).
5. Pin **B2EMO-TKG** to your Chrome toolbar for quick access.

---

## Phone Alarm Setup (`ntfy.sh` — Optional)

B2EMO-TKG can send urgent push alerts directly to your phone when payment is ready (`B2EMO-TKG: PAY NOW!`) or when a Waiting Room / Turnstile / Sign-In check pauses the grabber:

1. **Install the `ntfy` app:** Download **ntfy** on Android (Google Play Store) or iOS (App Store).
2. **Subscribe to a secret topic:** Open the app, tap **+**, enter a random, hard-to-guess topic name (e.g., `b2emo-tkg-8492x`), and tap **Subscribe**.
3. **Configure loud alarm & Do Not Disturb bypass:**
   - **Android:** Open **Settings → Apps → ntfy → Notifications → Notification categories (or Channels) → Max priority**, set **Sound** to a loud alarm ringtone, and enable **Override Do Not Disturb**. Also set **App info → Battery** to **Unrestricted** so background alerts arrive immediately. (Make sure the phone's physical ringer mode is set to **Ring**, not **Vibrate**.)
   - **iOS:** Open **Settings → Notifications → ntfy**, enable **Sounds** and **Time Sensitive Notifications**, add **ntfy** to your Focus/Sleep allowed apps, and keep the side Silent switch off.
4. **Link & verify:** In the extension popup under **Seats & Pay**, enter your topic in **Phone Alarm (ntfy.sh Topic)** (or leave blank to disable) and click **Test Alarm** while your phone is locked. You can also click the **?** button beside **Test Alarm** for an in-popup setup guide.

---

## Setup Before Release Night (Recommended Dry-Run)

1. **Log in to Star Cineplex first:** Visit [starcineplex.com](https://starcineplex.com) and sign in so checkout never pauses for login.
2. **Test safely today using Dry-Run Mode:**
   - Open the extension popup.
   - In **Target & Drop**, click **Load all movies** (it becomes **Reload movies**, and the list is saved between popup sessions) and pick a currently showing movie (e.g., *The Hunger Games*). The list mirrors the website's Now Showing / Coming Soon pages.
   - Set **Earliest Show Date** to tomorrow and click **Check Matching Shows** to verify your venue/timeslot ranking.
   - In **Seats & Pay**, optionally enter your **Phone Alarm (ntfy.sh Topic)** and click **Test Alarm**, then enable **Dry-Run Test Mode** (stops right *before* clicking `Pay ৳...`).
   - Click **Grab Now**. Watch it jump straight to the seat map, pick your preferred seat(s), click **Continue**, select your payment method, tick Terms & Conditions, highlight the `Pay ৳...` button without initiating payment, and fire your dry-run notification.
   - Click **CANCEL AND RELEASE MY SEATS** on the Star Cineplex checkout page when done testing.

---

## Arming for Avengers: Doomsday (12:00 AM Drop)

1. **Target & Drop tab:**
   - Select **Avengers: Doomsday**.
   - Set **Earliest Show Date** to `2026-12-18` (only dates from tomorrow onward are selectable). **Book only for this date** is ticked by default; untick it to choose an optional **Latest Date** (must be after the earliest date) so it can fall back to later dates.
   - Set **Scheduled Drop Time** to `2026-12-17 00:00:00` and pick **Start Polling From** (`5`–`30` minutes before the drop; default `15`). A line underneath shows exactly when polling will start.
2. **Venues & Times tab:**
   - Check/uncheck branches and use `▲` / `▼` to set your exact **venue priority**.
   - Use each venue's **timeslot dropdown** to select `Any Time (All Day)`, priority windows (`Morning (9:00 AM – 12:59 PM)`, `Afternoon (1:00 PM – 5:29 PM)`, `Evening (5:30 PM – 8:29 PM)`, `Night (8:30 PM – 11:59 PM)`) or exact venue showtimes with category and price (e.g. `Evening (6:45 PM) — Premium ৳700 / Semi-Recliner ৳800`). Selected slots appear as ordered tags below each venue, and if none are available it automatically falls back to any open timeslot at that venue.
   - Optionally set **Max ৳** per venue (e.g. `900` to automatically skip ৳1,800 Royal/VIP halls).
3. **Seats & Pay tab:**
   - Choose **Number of Seats** (`1` to `10`).
   - Choose **Seat Orientation Preference** (enabled for `2+` seats: `Adjacent (side by side)`, `Clustered (2 rows)`, or `Clustered (3 rows)`).
   - Choose **Position Preference** across 9 auditorium zones (with an interactive 2D hall preview and automatic fallback: `Center > Center-Right > Center-Left > Center-Back > Right-Back > Left-Back > Center-Front > Front-Right > Front-Left`).
   - Choose **Preferred Category** (`Premium` default, or `Any (within Max ৳)`).
   - Confirm **Payment Method** (`Bangla QR` default, or `Cards`).
   - Optionally enter your **Mobile Number** (or leave blank to keep your account's pre-filled number).
   - Optionally set a **Global Max Ticket Price ৳**.
   - Optionally enter your **Phone Alarm (ntfy.sh Topic)** and verify it with **Test Alarm**.
   - **Uncheck Dry-Run Test Mode** so it clicks `Pay ৳...` and alerts you to pay.
4. Keep Chrome open and signed in on `starcineplex.com`, then click **Arm Drop** (or **Grab Now** shortly before the drop).

---

## Buttons & Status

- **Arm Drop** waits until your chosen lead time before the drop, then starts polling. **Grab Now** starts polling immediately.
- **?** (top command bar) opens the in-popup quick guide; **?** (beside **Test Alarm**) opens the `ntfy.sh` phone setup guide.
- **Reset** clears the current booking state (polling, matched show, seats, payment URL) but keeps all saved preferences (mobile number, seat orientation, position, venues, time slots, payment method, `ntfy.sh` topic, etc.). It does not release seats already held on the website.
- **Stop** halts polling and page automation.
- **Payment URL / Copy** appear after the extension clicks `Pay ৳...` and the generated payment page (e.g. `/payment/return?txnId=...`) is captured.
- Toolbar badge: `ARM` (armed), `PLL` (polling), `SEAT`, `WAIT`, `PAY`, `PMT` (payment started), `ERR`.
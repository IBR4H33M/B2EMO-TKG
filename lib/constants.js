export const ORG_ID = "0ab00001-0000-0000-0000-000000000001";
export const API_BASE = "https://api.kichole.com";
export const SITE_ORIGIN = "https://starcineplex.com";

export const DOOMSDAY_MOVIE = {
  id: "644a3bb9-0dca-4b45-87b4-f86c90936dc5",
  slug: "avengers-doomsday",
  title: "Avengers: Doomsday",
  releaseDate: "2026-12-18",
  isUpcoming: true,
  isNowShowing: false
};

export const GENERAL_TIME_WINDOWS = [
  { value: "any", label: "Any Time (All Day)" },
  { value: "morning", label: "Morning (9:00 AM – 12:59 PM)" },
  { value: "afternoon", label: "Afternoon (1:00 PM – 5:29 PM)" },
  { value: "evening", label: "Evening (5:30 PM – 8:29 PM)" },
  { value: "night", label: "Night (8:30 PM – 11:59 PM)" }
];

export const VENUE_SLOT_CATALOG = {
  "8be12859-1385-45b6-89da-46ab8154ea3d": [
    { value: "11:00|premium", minBdt: 400, maxBdt: 500, label: "Morning (11:00 AM) — Premium ৳400 / Semi-Recliner ৳500" },
    { value: "11:10|vip", minBdt: 650, maxBdt: 650, label: "Morning (11:10 AM) — VIP (৳650)" },
    { value: "11:20|premium", minBdt: 400, maxBdt: 500, label: "Morning (11:20 AM) — Premium ৳400 / Semi-Recliner ৳500" },
    { value: "11:30|premium", minBdt: 400, maxBdt: 500, label: "Morning (11:30 AM) — Premium ৳400 / Semi-Recliner ৳500" },
    { value: "11:45|premium", minBdt: 600, maxBdt: 600, label: "Morning (11:45 AM) — Atmos · Premium (৳600)" },
    { value: "14:00|premium", minBdt: 400, maxBdt: 500, label: "Afternoon (2:00 PM) — Premium ৳400 / Semi-Recliner ৳500" },
    { value: "14:15|vip", minBdt: 650, maxBdt: 650, label: "Afternoon (2:15 PM) — VIP (৳650)" },
    { value: "14:30|premium", minBdt: 400, maxBdt: 500, label: "Afternoon (2:30 PM) — Premium ৳400 / Semi-Recliner ৳500" },
    { value: "15:00|premium", minBdt: 600, maxBdt: 700, label: "Afternoon (3:00 PM) — Premium ৳600 / Semi-Recliner ৳700" },
    { value: "15:45|premium", minBdt: 800, maxBdt: 800, label: "Afternoon (3:45 PM) — Atmos · Premium (৳800)" },
    { value: "16:00|premium", minBdt: 600, maxBdt: 700, label: "Afternoon (4:00 PM) — Premium ৳600 / Semi-Recliner ৳700" },
    { value: "16:20|vip", minBdt: 900, maxBdt: 900, label: "Afternoon (4:20 PM) — VIP (৳900)" },
    { value: "17:00|premium", minBdt: 600, maxBdt: 700, label: "Afternoon (5:00 PM) — Premium ৳600 / Semi-Recliner ৳700" },
    { value: "18:45|premium", minBdt: 600, maxBdt: 700, label: "Evening (6:45 PM) — Premium ৳600 / Semi-Recliner ৳700" },
    { value: "19:00|premium", minBdt: 800, maxBdt: 800, label: "Evening (7:00 PM) — Atmos · Premium (৳800)" },
    { value: "19:15|premium", minBdt: 600, maxBdt: 700, label: "Evening (7:15 PM) — Premium ৳600 / Semi-Recliner ৳700" },
    { value: "19:30|premium", minBdt: 600, maxBdt: 700, label: "Evening (7:30 PM) — Premium ৳600 / Semi-Recliner ৳700" },
    { value: "19:45|vip", minBdt: 900, maxBdt: 900, label: "Evening (7:45 PM) — VIP (৳900)" }
  ],
  "1ab63a71-af64-444f-85aa-d682bfd2609c": [
    { value: "11:15|vip", minBdt: 900, maxBdt: 900, label: "Morning (11:15 AM) — VIP (৳900)" },
    { value: "11:30|premium", minBdt: 550, maxBdt: 650, label: "Morning (11:30 AM) — Premium ৳550 / Semi-Recliner ৳650" },
    { value: "11:45|premium", minBdt: 550, maxBdt: 550, label: "Morning (11:45 AM) — Premium (৳550)" },
    { value: "12:00|royal", minBdt: 1400, maxBdt: 1400, label: "Morning (12:00 PM) — Royal (৳1,400)" },
    { value: "14:15|vip", minBdt: 900, maxBdt: 900, label: "Afternoon (2:15 PM) — VIP (৳900)" },
    { value: "14:30|premium", minBdt: 550, maxBdt: 550, label: "Afternoon (2:30 PM) — Premium (৳550)" },
    { value: "15:00|premium", minBdt: 700, maxBdt: 800, label: "Afternoon (3:00 PM) — Premium ৳700 / Semi-Recliner ৳800" },
    { value: "15:45|royal", minBdt: 1800, maxBdt: 1800, label: "Afternoon (3:45 PM) — Royal (৳1,800)" },
    { value: "16:15|vip", minBdt: 1200, maxBdt: 1200, label: "Afternoon (4:15 PM) — VIP (৳1,200)" },
    { value: "16:30|premium", minBdt: 700, maxBdt: 700, label: "Afternoon (4:30 PM) — Premium (৳700)" },
    { value: "18:45|premium", minBdt: 700, maxBdt: 800, label: "Evening (6:45 PM) — Premium ৳700 / Semi-Recliner ৳800" },
    { value: "19:00|premium", minBdt: 700, maxBdt: 700, label: "Evening (7:00 PM) — Premium (৳700)" },
    { value: "19:15|royal", minBdt: 1800, maxBdt: 1800, label: "Evening (7:15 PM) — Royal (৳1,800)" },
    { value: "19:30|vip", minBdt: 1200, maxBdt: 1200, label: "Evening (7:30 PM) — VIP (৳1,200)" }
  ],
  "b6bfb03a-e6ca-402c-a115-02ecef7ed060": [
    { value: "11:30|recliner", minBdt: 1200, maxBdt: 1200, label: "Morning (11:30 AM) — VIP Recliner (৳1,200)" },
    { value: "11:45|regular", minBdt: 400, maxBdt: 500, label: "Morning (11:45 AM) — Regular/Lounger ৳400 · Semi-Recliner ৳500" },
    { value: "12:00|regular", minBdt: 500, maxBdt: 600, label: "Morning (12:00 PM) — Atmos · Regular ৳500 / Semi-Recliner ৳600" },
    { value: "14:00|recliner", minBdt: 1200, maxBdt: 1200, label: "Afternoon (2:00 PM) — VIP Recliner (৳1,200)" },
    { value: "14:15|regular", minBdt: 400, maxBdt: 500, label: "Afternoon (2:15 PM) — Regular/Lounger ৳400 · Semi-Recliner ৳500" },
    { value: "15:45|regular", minBdt: 700, maxBdt: 800, label: "Afternoon (3:45 PM) — Atmos · Regular ৳700 / Semi-Recliner ৳800" },
    { value: "16:15|recliner", minBdt: 1600, maxBdt: 1600, label: "Afternoon (4:15 PM) — VIP Recliner (৳1,600)" },
    { value: "16:30|regular", minBdt: 600, maxBdt: 700, label: "Afternoon (4:30 PM) — Regular/Lounger ৳600 · Semi-Recliner ৳700" },
    { value: "18:45|recliner", minBdt: 1600, maxBdt: 1600, label: "Evening (6:45 PM) — VIP Recliner (৳1,600)" },
    { value: "19:00|regular", minBdt: 700, maxBdt: 800, label: "Evening (7:00 PM) — Atmos · Regular ৳700 / Semi-Recliner ৳800" },
    { value: "19:30|regular", minBdt: 600, maxBdt: 700, label: "Evening (7:30 PM) — Regular/Lounger ৳600 · Semi-Recliner ৳700" }
  ],
  "9dfeb55a-5db5-48a1-b54b-312b94be94b6": [
    { value: "11:45|regular", minBdt: 400, maxBdt: 450, label: "Morning (11:45 AM) — Regular ৳400 / Premium ৳450" },
    { value: "12:00|regular", minBdt: 400, maxBdt: 450, label: "Morning (12:00 PM) — Regular ৳400 / Premium ৳450" },
    { value: "12:15|premium", minBdt: 500, maxBdt: 500, label: "Morning (12:15 PM) — Premium (৳500)" },
    { value: "14:00|regular", minBdt: 400, maxBdt: 450, label: "Afternoon (2:00 PM) — Regular ৳400 / Premium ৳450" },
    { value: "14:15|regular", minBdt: 400, maxBdt: 450, label: "Afternoon (2:15 PM) — Regular ৳400 / Premium ৳450" },
    { value: "15:30|premium", minBdt: 700, maxBdt: 700, label: "Afternoon (3:30 PM) — Premium (৳700)" },
    { value: "16:30|regular", minBdt: 550, maxBdt: 600, label: "Afternoon (4:30 PM) — Regular ৳550 / Premium ৳600" },
    { value: "17:10|regular", minBdt: 550, maxBdt: 600, label: "Afternoon (5:10 PM) — Regular ৳550 / Premium ৳600" },
    { value: "18:45|premium", minBdt: 700, maxBdt: 700, label: "Evening (6:45 PM) — Premium (৳700)" },
    { value: "19:15|regular", minBdt: 550, maxBdt: 600, label: "Evening (7:15 PM) — Regular ৳550 / Premium ৳600" },
    { value: "19:30|regular", minBdt: 550, maxBdt: 600, label: "Evening (7:30 PM) — Regular ৳550 / Premium ৳600" }
  ],
  "07ce0273-2b9f-4563-a02c-bb160284cb3b": [
    { value: "12:00|premium", minBdt: 450, maxBdt: 450, label: "Morning (12:00 PM) — Premium (৳450)" },
    { value: "12:15|premium", minBdt: 450, maxBdt: 450, label: "Morning (12:15 PM) — Premium (৳450)" },
    { value: "12:30|premium", minBdt: 450, maxBdt: 450, label: "Morning (12:30 PM) — Premium (৳450)" },
    { value: "14:30|premium", minBdt: 450, maxBdt: 450, label: "Afternoon (2:30 PM) — Premium (৳450)" },
    { value: "15:00|premium", minBdt: 600, maxBdt: 600, label: "Afternoon (3:00 PM) — Premium (৳600)" },
    { value: "15:30|premium", minBdt: 600, maxBdt: 600, label: "Afternoon (3:30 PM) — Premium (৳600)" },
    { value: "17:00|premium", minBdt: 600, maxBdt: 600, label: "Afternoon (5:00 PM) — Premium (৳600)" },
    { value: "17:15|premium", minBdt: 600, maxBdt: 600, label: "Afternoon (5:15 PM) — Premium (৳600)" },
    { value: "19:00|premium", minBdt: 600, maxBdt: 600, label: "Evening (7:00 PM) — Premium (৳600)" },
    { value: "19:15|premium", minBdt: 600, maxBdt: 600, label: "Evening (7:15 PM) — Premium (৳600)" },
    { value: "19:30|premium", minBdt: 600, maxBdt: 600, label: "Evening (7:30 PM) — Premium (৳600)" }
  ],
  "c4671ef9-2d06-4d4a-b0aa-d7754aad7e4c": [
    { value: "11:30|premium", minBdt: 350, maxBdt: 350, label: "Morning (11:30 AM) — Premium (৳350)" },
    { value: "13:50|premium", minBdt: 350, maxBdt: 350, label: "Afternoon (1:50 PM) — Premium (৳350)" },
    { value: "17:00|premium", minBdt: 500, maxBdt: 500, label: "Afternoon (5:00 PM) — Premium (৳500)" },
    { value: "19:00|premium", minBdt: 500, maxBdt: 500, label: "Evening (7:00 PM) — Premium (৳500)" }
  ],
  "3b3e2a8a-49d2-42a7-b89d-b170ec54e149": [
    { value: "13:50|premium", minBdt: 300, maxBdt: 300, label: "Afternoon (1:50 PM) — Premium (৳300)" },
    { value: "14:00|premium", minBdt: 300, maxBdt: 300, label: "Afternoon (2:00 PM) — Premium (৳300)" },
    { value: "15:00|premium", minBdt: 450, maxBdt: 450, label: "Afternoon (3:00 PM) — Premium (৳450)" },
    { value: "16:45|premium", minBdt: 450, maxBdt: 450, label: "Afternoon (4:45 PM) — Premium (৳450)" },
    { value: "17:10|premium", minBdt: 450, maxBdt: 450, label: "Afternoon (5:10 PM) — Premium (৳450)" },
    { value: "18:45|premium", minBdt: 450, maxBdt: 450, label: "Evening (6:45 PM) — Premium (৳450)" },
    { value: "19:00|premium", minBdt: 450, maxBdt: 450, label: "Evening (7:00 PM) — Premium (৳450)" },
    { value: "19:15|premium", minBdt: 450, maxBdt: 450, label: "Evening (7:15 PM) — Premium (৳450)" }
  ],
  "429925b0-b1a5-42bd-b109-4d189c608797": [
    { value: "12:00|premium", minBdt: 400, maxBdt: 400, label: "Morning (12:00 PM) — Premium (৳400)" },
    { value: "12:15|premium", minBdt: 400, maxBdt: 400, label: "Morning (12:15 PM) — Premium (৳400)" },
    { value: "12:30|premium", minBdt: 400, maxBdt: 400, label: "Morning (12:30 PM) — Premium (৳400)" },
    { value: "14:00|premium", minBdt: 400, maxBdt: 400, label: "Afternoon (2:00 PM) — Premium (৳400)" },
    { value: "15:00|premium", minBdt: 550, maxBdt: 550, label: "Afternoon (3:00 PM) — Premium (৳550)" },
    { value: "15:30|premium", minBdt: 550, maxBdt: 550, label: "Afternoon (3:30 PM) — Premium (৳550)" },
    { value: "17:00|premium", minBdt: 550, maxBdt: 550, label: "Afternoon (5:00 PM) — Premium (৳550)" },
    { value: "17:10|premium", minBdt: 550, maxBdt: 550, label: "Afternoon (5:10 PM) — Premium (৳550)" },
    { value: "19:00|premium", minBdt: 550, maxBdt: 550, label: "Evening (7:00 PM) — Premium (৳550)" },
    { value: "19:15|premium", minBdt: 550, maxBdt: 550, label: "Evening (7:15 PM) — Premium (৳550)" },
    { value: "19:30|premium", minBdt: 550, maxBdt: 550, label: "Evening (7:30 PM) — Premium (৳550)" }
  ],
  "ec41bb92-83ea-4eeb-939f-67b1c6ab51bd": [
    { value: "12:00|royal", minBdt: 1000, maxBdt: 1000, label: "Morning (12:00 PM) — Royal (৳1,000)" },
    { value: "12:30|premium", minBdt: 350, maxBdt: 350, label: "Morning (12:30 PM) — Premium (৳350)" },
    { value: "14:00|royal", minBdt: 1000, maxBdt: 1000, label: "Afternoon (2:00 PM) — Royal (৳1,000)" },
    { value: "15:00|premium", minBdt: 450, maxBdt: 450, label: "Afternoon (3:00 PM) — Premium (৳450)" },
    { value: "17:00|premium", minBdt: 450, maxBdt: 450, label: "Afternoon (5:00 PM) — Premium (৳450)" },
    { value: "17:15|royal", minBdt: 1200, maxBdt: 1200, label: "Afternoon (5:15 PM) — Royal (৳1,200)" },
    { value: "19:20|royal", minBdt: 1200, maxBdt: 1200, label: "Evening (7:20 PM) — Royal (৳1,200)" },
    { value: "19:45|premium", minBdt: 450, maxBdt: 450, label: "Evening (7:45 PM) — Premium (৳450)" }
  ]
};

export const DEFAULT_VENUES = [
  {
    id: "8be12859-1385-45b6-89da-46ab8154ea3d",
    name: "Bashundhara City Shopping Mall, Panthapath",
    shortName: "Bashundhara City",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00|premium", "18:45|premium", "15:45|premium", "15:00|premium"],
    maxPriceBdt: null
  },
  {
    id: "1ab63a71-af64-444f-85aa-d682bfd2609c",
    name: "Centrepoint, Uttara",
    shortName: "Centrepoint, Uttara",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["18:45|premium", "19:00|premium", "15:00|premium"],
    maxPriceBdt: 900
  },
  {
    id: "b6bfb03a-e6ca-402c-a115-02ecef7ed060",
    name: "SKS Tower, Mohakhali",
    shortName: "SKS Tower, Mohakhali",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00|regular", "15:45|regular"],
    maxPriceBdt: 900
  },
  {
    id: "9dfeb55a-5db5-48a1-b54b-312b94be94b6",
    name: "Shimanto Shambhar, Dhanmondi 2",
    shortName: "Shimanto Shambhar",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["18:45|premium", "19:15|regular", "15:30|premium"],
    maxPriceBdt: null
  },
  {
    id: "07ce0273-2b9f-4563-a02c-bb160284cb3b",
    name: "Sony Square, Mirpur",
    shortName: "Sony Square, Mirpur",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00|premium", "15:30|premium"],
    maxPriceBdt: null
  },
  {
    id: "c4671ef9-2d06-4d4a-b0aa-d7754aad7e4c",
    name: "Bangladesh Military Museum, Bijoy Shoroni",
    shortName: "Military Museum",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00|premium", "17:00|premium"],
    maxPriceBdt: null
  },
  {
    id: "3b3e2a8a-49d2-42a7-b89d-b170ec54e149",
    name: "Shimanto Tower, Narayanganj",
    shortName: "Shimanto Tower, Narayanganj",
    city: "Narayanganj",
    enabled: false,
    preferredTimes: ["18:45|premium", "19:15|premium", "15:00|premium"],
    maxPriceBdt: null
  },
  {
    id: "429925b0-b1a5-42bd-b109-4d189c608797",
    name: "Bali Arcade, Chattogram",
    shortName: "Bali Arcade, Chattogram",
    city: "Chattogram",
    enabled: false,
    preferredTimes: ["19:00|premium", "15:30|premium"],
    maxPriceBdt: null
  },
  {
    id: "ec41bb92-83ea-4eeb-939f-67b1c6ab51bd",
    name: "Finlay Square, Chattogram",
    shortName: "Finlay Square, Chattogram",
    city: "Chattogram",
    enabled: false,
    preferredTimes: ["19:45|premium", "15:00|premium"],
    maxPriceBdt: null
  }
];

export const SEAT_CATEGORIES = [
  { id: "premium", label: "Premium" },
  { id: "semi-recliner", label: "Semi Recliner" },
  { id: "regular", label: "Regular" },
  { id: "standard", label: "Standard" },
  { id: "royal", label: "Royal" },
  { id: "vip", label: "VIP" },
  { id: "lounger", label: "Lounger" },
  { id: "couple", label: "Couple" }
];

export const POSITION_ZONES = [
  { id: "center", label: "Center" },
  { id: "center-right", label: "Center-Right" },
  { id: "center-left", label: "Center-Left" },
  { id: "center-back", label: "Center-Back" },
  { id: "right-back", label: "Right-Back" },
  { id: "left-back", label: "Left-Back" },
  { id: "center-front", label: "Center-Front" },
  { id: "front-right", label: "Front-Right" },
  { id: "front-left", label: "Front-Left" }
];

export const DEFAULT_CONFIG = {
  movieId: DOOMSDAY_MOVIE.id,
  movieSlug: DOOMSDAY_MOVIE.slug,
  movieTitle: DOOMSDAY_MOVIE.title,
  minDate: "2026-12-18",
  onlyEarliestDate: true,
  maxDate: "",
  formatPreference: "any", // any | 3D-first | 2D-first | 3D-only | 2D-only
  strictTimeMatch: false,
  globalMaxPriceBdt: null,
  venues: DEFAULT_VENUES,
  seatCount: 1,
  seatOrientation: "adjacent", // adjacent | clustered-2 | clustered-3
  positionPreference: "center", // 9-zone ID from POSITION_ZONES
  preferredCategories: ["premium"],
  allowCategoryFallback: true,
  paymentMethod: "banglaqr", // banglaqr | cards
  mobileNumber: "",
  dryRun: false,
  soundAlerts: true,
  ntfyTopic: "",
  pollIntervalMs: 300,
  scheduledDropIso: "2026-12-17T00:00:00",
  preDropMinutes: 15
};

export const STORAGE_KEYS = {
  CONFIG: "sc_grabber_config_v1",
  STATE: "sc_grabber_state_v1",
  ACTIVE_JOB: "sc_grabber_active_job_v1",
  MOVIES: "sc_grabber_movies_v2"
};
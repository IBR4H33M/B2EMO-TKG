export const ORG_ID = "0ab00001-0000-0000-0000-000000000001";
export const API_BASE = "https://api.kichole.com";
export const SITE_ORIGIN = "https://starcineplex.com";

export const DOOMSDAY_MOVIE = {
  id: "644a3bb9-0dca-4b45-87b4-f86c90936dc5",
  slug: "avengers-doomsday",
  title: "Avengers: Doomsday",
  releaseDate: "2026-12-18"
};

export const DEFAULT_VENUES = [
  {
    id: "8be12859-1385-45b6-89da-46ab8154ea3d",
    name: "Bashundhara City Shopping Mall, Panthapath",
    shortName: "Bashundhara City",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00", "15:45", "15:00", "18:45"],
    maxPriceBdt: null
  },
  {
    id: "1ab63a71-af64-444f-85aa-d682bfd2609c",
    name: "Centrepoint, Uttara",
    shortName: "Centrepoint, Uttara",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["18:45", "19:15", "15:00", "15:45"],
    maxPriceBdt: 900
  },
  {
    id: "b6bfb03a-e6ca-402c-a115-02ecef7ed060",
    name: "SKS Tower, Mohakhali",
    shortName: "SKS Tower, Mohakhali",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00", "15:45", "18:45"],
    maxPriceBdt: 900
  },
  {
    id: "9dfeb55a-5db5-48a1-b54b-312b94be94b6",
    name: "Shimanto Shambhar, Dhanmondi 2",
    shortName: "Shimanto Shambhar",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["18:45", "19:15", "15:30", "14:00"],
    maxPriceBdt: null
  },
  {
    id: "07ce0273-2b9f-4563-a02c-bb160284cb3b",
    name: "Sony Square, Mirpur",
    shortName: "Sony Square, Mirpur",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00", "15:30"],
    maxPriceBdt: null
  },
  {
    id: "c4671ef9-2d06-4d4a-b0aa-d7754aad7e4c",
    name: "Bangladesh Military Museum, Bijoy Shoroni",
    shortName: "Military Museum",
    city: "Dhaka",
    enabled: true,
    preferredTimes: ["19:00", "13:50"],
    maxPriceBdt: null
  },
  {
    id: "3b3e2a8a-49d2-42a7-b89d-b170ec54e149",
    name: "Shimanto Tower, Narayanganj",
    shortName: "Shimanto Tower, Narayanganj",
    city: "Narayanganj",
    enabled: false,
    preferredTimes: ["18:45", "19:15", "15:00"],
    maxPriceBdt: null
  },
  {
    id: "429925b0-b1a5-42bd-b109-4d189c608797",
    name: "Bali Arcade, Chattogram",
    shortName: "Bali Arcade, Chattogram",
    city: "Chattogram",
    enabled: false,
    preferredTimes: ["19:00", "15:30"],
    maxPriceBdt: null
  },
  {
    id: "ec41bb92-83ea-4eeb-939f-67b1c6ab51bd",
    name: "Finlay Square, Chattogram",
    shortName: "Finlay Square, Chattogram",
    city: "Chattogram",
    enabled: false,
    preferredTimes: ["19:20", "14:00"],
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
  onlyEarliestDate: false,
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
  pollIntervalMs: 300,
  scheduledDropIso: "2026-12-17T00:00:00",
  preDropMinutes: 15
};

export const STORAGE_KEYS = {
  CONFIG: "sc_grabber_config_v1",
  STATE: "sc_grabber_state_v1",
  ACTIVE_JOB: "sc_grabber_active_job_v1",
  MOVIES: "sc_grabber_movies_v1"
};

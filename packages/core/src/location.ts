/**
 * Location normalisation: decide whether a job is in India (or remote-open-to-India)
 * and map city spellings to canonical slugs.
 */

/** canonical slug → display name */
export const CITIES: Record<string, string> = {
  bengaluru: "Bengaluru",
  hyderabad: "Hyderabad",
  pune: "Pune",
  mumbai: "Mumbai",
  chennai: "Chennai",
  kolkata: "Kolkata",
  delhi: "Delhi",
  gurugram: "Gurugram",
  noida: "Noida",
  ahmedabad: "Ahmedabad",
  kochi: "Kochi",
  jaipur: "Jaipur",
  chandigarh: "Chandigarh",
  mohali: "Mohali",
  indore: "Indore",
  coimbatore: "Coimbatore",
  thiruvananthapuram: "Thiruvananthapuram",
  mysuru: "Mysuru",
  nagpur: "Nagpur",
  bhubaneswar: "Bhubaneswar",
  vadodara: "Vadodara",
  visakhapatnam: "Visakhapatnam",
  lucknow: "Lucknow",
  surat: "Surat",
  goa: "Goa",
  mangaluru: "Mangaluru",
  vijayawada: "Vijayawada",
  bhopal: "Bhopal",
  dehradun: "Dehradun",
  gandhinagar: "Gandhinagar",
  trichy: "Tiruchirappalli",
  madurai: "Madurai",
  hubli: "Hubballi",
  guwahati: "Guwahati",
  patna: "Patna",
  ranchi: "Ranchi",
  raipur: "Raipur",
};

/** alias regex source → canonical slug. Order matters (more specific first). */
const CITY_ALIASES: Array<[RegExp, string]> = [
  [/\b(bengaluru|bangalore|banglore|bengalore|blr)\b/i, "bengaluru"],
  [/\b(hyderabad|hyd|secunderabad|cyberabad)\b/i, "hyderabad"],
  [/\b(pune|poona)\b/i, "pune"],
  [/\bnavi\s*mumbai\b/i, "mumbai"],
  [/\b(mumbai|bombay|thane|powai)\b/i, "mumbai"],
  [/\b(chennai|madras)\b/i, "chennai"],
  [/\b(kolkata|calcutta)\b/i, "kolkata"],
  [/\b(gurugram|gurgaon|ggn)\b/i, "gurugram"],
  [/\b(noida|greater\s+noida)\b/i, "noida"],
  [/\b(new\s+delhi|delhi|ncr|delhi\s*ncr)\b/i, "delhi"],
  [/\b(ahmedabad|ahmadabad)\b/i, "ahmedabad"],
  [/\b(kochi|cochin|ernakulam)\b/i, "kochi"],
  [/\bjaipur\b/i, "jaipur"],
  [/\bchandigarh\b/i, "chandigarh"],
  [/\b(mohali|sas\s+nagar)\b/i, "mohali"],
  [/\bindore\b/i, "indore"],
  [/\bcoimbatore\b/i, "coimbatore"],
  [/\b(thiruvananthapuram|trivandrum|technopark)\b/i, "thiruvananthapuram"],
  [/\b(mysuru|mysore)\b/i, "mysuru"],
  [/\bnagpur\b/i, "nagpur"],
  [/\b(bhubaneswar|bhubaneshwar)\b/i, "bhubaneswar"],
  [/\b(vadodara|baroda)\b/i, "vadodara"],
  [/\b(visakhapatnam|vizag)\b/i, "visakhapatnam"],
  [/\blucknow\b/i, "lucknow"],
  [/\bsurat\b/i, "surat"],
  [/\b(goa|panaji|panjim)\b/i, "goa"],
  [/\b(mangaluru|mangalore)\b/i, "mangaluru"],
  [/\bvijayawada\b/i, "vijayawada"],
  [/\bbhopal\b/i, "bhopal"],
  [/\bdehradun\b/i, "dehradun"],
  [/\b(gandhinagar|gift\s+city)\b/i, "gandhinagar"],
  [/\b(trichy|tiruchirappalli)\b/i, "trichy"],
  [/\bmadurai\b/i, "madurai"],
  [/\b(hubli|hubballi)\b/i, "hubli"],
  [/\bguwahati\b/i, "guwahati"],
  [/\bpatna\b/i, "patna"],
  [/\branchi\b/i, "ranchi"],
  [/\braipur\b/i, "raipur"],
];

const INDIA_RE =
  /\b(india|indian|bharat|karnataka|maharashtra|telangana|tamil\s*nadu|haryana|uttar\s*pradesh|west\s*bengal|kerala|gujarat|rajasthan|andhra\s*pradesh|odisha|punjab|madhya\s*pradesh)\b|,\s*IN\b|\bIND\b/i;

/** Regions that include India for remote roles. */
const REMOTE_OPEN_RE = /\b(apac|asia|asia[-\s]pacific|south\s*asia|anywhere|worldwide|global(ly)?|world|international|all\s+locations|emea\s*\+\s*apac)\b/i;

/** Remote restricted to a non-India region (e.g. "Remote - US", "Remote (EMEA)"). */
const REMOTE_RESTRICTED_RE =
  /\b(us|usa|u\.s\.|united\s+states|canada|uk|united\s+kingdom|europe|eu|emea|latam|americas|north\s+america|germany|france|spain|poland|ireland|netherlands|brazil|mexico|australia|new\s+zealand|japan|singapore|philippines|israel|portugal|romania|sweden|switzerland|uae|dubai|argentina|colombia|chile|south\s+africa|nigeria|kenya|est|pst|cst|mst|cet|gmt)\b/i;

const REMOTE_RE = /\b(remote|work\s*from\s*home|wfh|anywhere|distributed|telecommute)\b/i;

export function citiesIn(text: string): string[] {
  const out = new Set<string>();
  for (const [re, slug] of CITY_ALIASES) if (re.test(text)) out.add(slug);
  return [...out];
}

export type LocationResult = {
  /** Keep this job (India, or remote open to India). */
  keep: boolean;
  cities: string[];
  country: "IN" | null;
  isRemote: boolean;
  /** Why we kept / dropped it (debugging). */
  reason: string;
};

export function classifyLocation(input: {
  locations: string[];
  countryCodes?: string[];
  isRemote?: boolean | null;
  workplaceType?: string | null;
  /** Company is known to hire in India: lets bare "Remote" through. */
  indiaPresence?: boolean;
}): LocationResult {
  const locs = input.locations.map((l) => l.trim()).filter(Boolean);
  const cities = new Set<string>();
  let india = (input.countryCodes ?? []).some((c) => c.toUpperCase() === "IN");
  let remoteOpen = false;
  let remoteAny = Boolean(input.isRemote) || input.workplaceType === "remote";
  let bareRemote = false;

  for (const loc of locs) {
    const found = citiesIn(loc);
    found.forEach((c) => cities.add(c));
    const locIndia = found.length > 0 || INDIA_RE.test(loc);
    if (locIndia) india = true;

    if (REMOTE_RE.test(loc)) {
      remoteAny = true;
      if (locIndia || REMOTE_OPEN_RE.test(loc)) remoteOpen = true;
      else if (!REMOTE_RESTRICTED_RE.test(loc.replace(REMOTE_RE, ""))) bareRemote = true;
    } else if (REMOTE_OPEN_RE.test(loc) && !REMOTE_RESTRICTED_RE.test(loc)) {
      remoteOpen = true;
      remoteAny = true;
    }
  }

  // Remote flag but no location text at all.
  if (remoteAny && locs.length === 0) bareRemote = true;

  if (india) {
    return { keep: true, cities: [...cities], country: "IN", isRemote: remoteAny && (remoteOpen || bareRemote || cities.size === 0), reason: "india" };
  }
  if (remoteOpen) return { keep: true, cities: [], country: null, isRemote: true, reason: "remote_open" };
  if (bareRemote && input.indiaPresence) return { keep: true, cities: [], country: null, isRemote: true, reason: "remote_india_presence" };
  return { keep: false, cities: [], country: null, isRemote: remoteAny, reason: bareRemote ? "remote_unknown_region" : "not_india" };
}

export function cityName(slug: string): string {
  return CITIES[slug] ?? slug.replace(/(^|-)\w/g, (m) => m.toUpperCase());
}

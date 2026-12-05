/**
 * Preset places for the member map.
 *
 * City and country are stored as separate strings so the public aggregate can
 * group by country without re-parsing labels. The list carries both the Chinese
 * and English name of each city because members type whichever they prefer.
 */

export type Place = {
  city: string;
  country: string;
  lat: number;
  lng: number;
  /** Short label used in the city picker. */
  region: "CN" | "US" | "UK" | "EU" | "APAC" | "OTHER";
  /** Alternate spellings accepted when matching free text. */
  aliases?: string[];
};

export const places: Place[] = [
  { city: "成都", country: "中国", lat: 30.5728, lng: 104.0668, region: "CN", aliases: ["chengdu"] },
  { city: "北京", country: "中国", lat: 39.9042, lng: 116.4074, region: "CN", aliases: ["beijing"] },
  { city: "上海", country: "中国", lat: 31.2304, lng: 121.4737, region: "CN", aliases: ["shanghai"] },
  { city: "深圳", country: "中国", lat: 22.5431, lng: 114.0579, region: "CN", aliases: ["shenzhen"] },
  { city: "杭州", country: "中国", lat: 30.2741, lng: 120.1551, region: "CN", aliases: ["hangzhou"] },
  { city: "广州", country: "中国", lat: 23.1291, lng: 113.2644, region: "CN", aliases: ["guangzhou"] },
  { city: "南京", country: "中国", lat: 32.0603, lng: 118.7969, region: "CN", aliases: ["nanjing"] },
  { city: "武汉", country: "中国", lat: 30.5928, lng: 114.3055, region: "CN", aliases: ["wuhan"] },
  { city: "香港", country: "中国香港", lat: 22.3193, lng: 114.1694, region: "CN", aliases: ["hong kong", "hk"] },
  { city: "台北", country: "中国台湾", lat: 25.033, lng: 121.5654, region: "APAC", aliases: ["taipei"] },
  { city: "新加坡", country: "新加坡", lat: 1.3521, lng: 103.8198, region: "APAC", aliases: ["singapore"] },
  { city: "东京", country: "日本", lat: 35.6762, lng: 139.6503, region: "APAC", aliases: ["tokyo"] },
  { city: "首尔", country: "韩国", lat: 37.5665, lng: 126.978, region: "APAC", aliases: ["seoul"] },
  { city: "悉尼", country: "澳大利亚", lat: -33.8688, lng: 151.2093, region: "APAC", aliases: ["sydney"] },
  { city: "墨尔本", country: "澳大利亚", lat: -37.8136, lng: 144.9631, region: "APAC", aliases: ["melbourne"] },

  { city: "College Park", country: "美国", lat: 38.9897, lng: -76.9378, region: "US" },
  { city: "New York", country: "美国", lat: 40.7128, lng: -74.006, region: "US", aliases: ["nyc", "纽约"] },
  { city: "Boston", country: "美国", lat: 42.3601, lng: -71.0589, region: "US", aliases: ["波士顿"] },
  { city: "Cambridge, MA", country: "美国", lat: 42.3736, lng: -71.1097, region: "US" },
  { city: "Chicago", country: "美国", lat: 41.8781, lng: -87.6298, region: "US", aliases: ["芝加哥"] },
  { city: "San Francisco", country: "美国", lat: 37.7749, lng: -122.4194, region: "US", aliases: ["sf", "旧金山"] },
  { city: "San Diego", country: "美国", lat: 32.7157, lng: -117.1611, region: "US" },
  { city: "Los Angeles", country: "美国", lat: 34.0522, lng: -118.2437, region: "US", aliases: ["la", "洛杉矶"] },
  { city: "Seattle", country: "美国", lat: 47.6062, lng: -122.3321, region: "US", aliases: ["西雅图"] },
  { city: "Pittsburgh", country: "美国", lat: 40.4406, lng: -79.9959, region: "US", aliases: ["匹兹堡"] },
  { city: "Ann Arbor", country: "美国", lat: 42.2808, lng: -83.743, region: "US" },
  { city: "Houston", country: "美国", lat: 29.7604, lng: -95.3698, region: "US" },
  { city: "Toronto", country: "加拿大", lat: 43.6532, lng: -79.3832, region: "US", aliases: ["多伦多"] },
  { city: "Vancouver", country: "加拿大", lat: 49.2827, lng: -123.1207, region: "US", aliases: ["温哥华"] },

  { city: "London", country: "英国", lat: 51.5074, lng: -0.1278, region: "UK", aliases: ["伦敦"] },
  { city: "Cambridge", country: "英国", lat: 52.2053, lng: 0.1218, region: "UK", aliases: ["剑桥"] },
  { city: "Oxford", country: "英国", lat: 51.752, lng: -1.2577, region: "UK", aliases: ["牛津"] },
  { city: "Edinburgh", country: "英国", lat: 55.9533, lng: -3.1883, region: "UK", aliases: ["爱丁堡"] },
  { city: "Manchester", country: "英国", lat: 53.4808, lng: -2.2426, region: "UK" },

  { city: "巴黎", country: "法国", lat: 48.8566, lng: 2.3522, region: "EU", aliases: ["paris"] },
  { city: "阿姆斯特丹", country: "荷兰", lat: 52.3676, lng: 4.9041, region: "EU", aliases: ["amsterdam"] },
  { city: "苏黎世", country: "瑞士", lat: 47.3769, lng: 8.5417, region: "EU", aliases: ["zurich"] },
  { city: "法兰克福", country: "德国", lat: 50.1109, lng: 8.6821, region: "EU", aliases: ["frankfurt"] },
  { city: "慕尼黑", country: "德国", lat: 48.1351, lng: 11.582, region: "EU", aliases: ["munich"] },
  { city: "柏林", country: "德国", lat: 52.52, lng: 13.405, region: "EU", aliases: ["berlin"] },
  { city: "米兰", country: "意大利", lat: 45.4642, lng: 9.19, region: "EU", aliases: ["milan"] },
  { city: "马德里", country: "西班牙", lat: 40.4168, lng: -3.7038, region: "EU", aliases: ["madrid"] },
  { city: "斯德哥尔摩", country: "瑞典", lat: 59.3293, lng: 18.0686, region: "EU", aliases: ["stockholm"] },
  { city: "都柏林", country: "爱尔兰", lat: 53.3498, lng: -6.2603, region: "EU", aliases: ["dublin"] },
];

export const homeBase: Place = places[0];

function normalise(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Finds a preset place from free text. Matches the Chinese city name, the
 * English name, or a known alias, so "new york" and "纽约" both resolve.
 */
export function findPlace(city?: string, country?: string): Place | undefined {
  if (!city) return undefined;
  const needle = normalise(city);
  const candidates = places.filter(
    (place) =>
      normalise(place.city) === needle ||
      place.aliases?.some((alias) => normalise(alias) === needle) ||
      normalise(place.city).startsWith(needle)
  );
  if (candidates.length === 0) return undefined;
  if (country) {
    const exact = candidates.find(
      (place) =>
        normalise(place.country) === normalise(country) ||
        normalise(place.country).includes(normalise(country))
    );
    if (exact) return exact;
  }
  return candidates[0];
}

/** Display label for a place, with a dash instead of an empty gap. */
export function placeLabel(place: { city?: string; country?: string }): string {
  const city = place.city?.trim();
  const country = place.country?.trim();
  if (city && country) return `${city} · ${country}`;
  return city || country || "未标注";
}

/** Countries already in the preset list, for the country picker. */
export const countries = [...new Set(places.map((place) => place.country))].sort(
  (a, b) => a.localeCompare(b, "zh-CN")
);

/**
 * Maps the many ways someone might type a country onto the preset label.
 * "US", "USA", "美国", "United States" all resolve to 美国.
 */
const countryAliases: Record<string, string> = {
  us: "美国",
  usa: "美国",
  "united states": "美国",
  美国: "美国",
  uk: "英国",
  gb: "英国",
  "great britain": "英国",
  "united kingdom": "英国",
  england: "英国",
  英国: "英国",
  cn: "中国",
  china: "中国",
  中国: "中国",
  hk: "中国香港",
  "hong kong": "中国香港",
  香港: "中国香港",
  sg: "新加坡",
  singapore: "新加坡",
  新加坡: "新加坡",
  jp: "日本",
  japan: "日本",
  日本: "日本",
  ca: "加拿大",
  canada: "加拿大",
  加拿大: "加拿大",
  au: "澳大利亚",
  australia: "澳大利亚",
  澳大利亚: "澳大利亚",
  ch: "瑞士",
  switzerland: "瑞士",
  瑞士: "瑞士",
  de: "德国",
  germany: "德国",
  德国: "德国",
  fr: "法国",
  france: "法国",
  法国: "法国",
  nl: "荷兰",
  netherlands: "荷兰",
  荷兰: "荷兰",
  it: "意大利",
  italy: "意大利",
  意大利: "意大利",
  es: "西班牙",
  spain: "西班牙",
  西班牙: "西班牙",
  se: "瑞典",
  sweden: "瑞典",
  瑞典: "瑞典",
  ie: "爱尔兰",
  ireland: "爱尔兰",
  爱尔兰: "爱尔兰",
};

export function normaliseCountry(value?: string): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  return countryAliases[normalise(raw)] ?? raw;
}

/** Fills coordinates and country from the preset when the city is known. */
export function resolveCity(city?: string, country?: string) {
  const place = findPlace(city, country);
  if (!place) {
    return { city, country: normaliseCountry(country) };
  }
  return { city: place.city, country: place.country, lat: place.lat, lng: place.lng };
}

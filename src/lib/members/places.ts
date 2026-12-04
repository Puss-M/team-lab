/**
 * Preset places for the member map. Coordinates are city centres; members pick
 * one, or enter their own latitude/longitude in the profile form.
 */

export type Place = {
  city: string;
  country: string;
  lat: number;
  lng: number;
  /** Short label used in the city picker. */
  region: "CN" | "US" | "UK" | "EU" | "APAC";
};

export const places: Place[] = [
  { city: "成都", country: "中国", lat: 30.5728, lng: 104.0668, region: "CN" },
  { city: "北京", country: "中国", lat: 39.9042, lng: 116.4074, region: "CN" },
  { city: "上海", country: "中国", lat: 31.2304, lng: 121.4737, region: "CN" },
  { city: "深圳", country: "中国", lat: 22.5431, lng: 114.0579, region: "CN" },
  { city: "杭州", country: "中国", lat: 30.2741, lng: 120.1551, region: "CN" },
  { city: "香港", country: "中国", lat: 22.3193, lng: 114.1694, region: "CN" },
  { city: "新加坡", country: "新加坡", lat: 1.3521, lng: 103.8198, region: "APAC" },
  { city: "东京", country: "日本", lat: 35.6762, lng: 139.6503, region: "APAC" },

  { city: "College Park", country: "美国", lat: 38.9897, lng: -76.9378, region: "US" },
  { city: "New York", country: "美国", lat: 40.7128, lng: -74.006, region: "US" },
  { city: "Boston", country: "美国", lat: 42.3601, lng: -71.0589, region: "US" },
  { city: "Chicago", country: "美国", lat: 41.8781, lng: -87.6298, region: "US" },
  { city: "San Francisco", country: "美国", lat: 37.7749, lng: -122.4194, region: "US" },
  { city: "Los Angeles", country: "美国", lat: 34.0522, lng: -118.2437, region: "US" },
  { city: "Seattle", country: "美国", lat: 47.6062, lng: -122.3321, region: "US" },
  { city: "Toronto", country: "加拿大", lat: 43.6532, lng: -79.3832, region: "US" },

  { city: "London", country: "英国", lat: 51.5074, lng: -0.1278, region: "UK" },
  { city: "Cambridge", country: "英国", lat: 52.2053, lng: 0.1218, region: "UK" },
  { city: "Edinburgh", country: "英国", lat: 55.9533, lng: -3.1883, region: "UK" },

  { city: "巴黎", country: "法国", lat: 48.8566, lng: 2.3522, region: "EU" },
  { city: "阿姆斯特丹", country: "荷兰", lat: 52.3676, lng: 4.9041, region: "EU" },
  { city: "苏黎世", country: "瑞士", lat: 47.3769, lng: 8.5417, region: "EU" },
  { city: "法兰克福", country: "德国", lat: 50.1109, lng: 8.6821, region: "EU" },
  { city: "米兰", country: "意大利", lat: 45.4642, lng: 9.19, region: "EU" },
];

const HOME: Place = places[0];

export const homeBase = HOME;

export function findPlace(city?: string, country?: string): Place | undefined {
  if (!city) return undefined;
  return places.find(
    (place) =>
      place.city.toLowerCase() === city.trim().toLowerCase() &&
      (!country || place.country === country)
  );
}

export function placeLabel(place: Pick<Place, "city" | "country">): string {
  return `${place.city} · ${place.country}`;
}

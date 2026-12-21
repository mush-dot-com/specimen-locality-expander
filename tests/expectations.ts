import type { RegisteredAbbreviationEntry } from "../src/types.js";

export const SAMPLE_REGISTERED_ENTRIES: readonly RegisteredAbbreviationEntry[] = [
  {
    abbreviation: "Mt. Fuji",
    fullName: "Mount Fuji",
    countryCode: "JP",
    featureType: "mountain",
    placeId: "syn:place:mt-fuji",
    source: {
      datasetId: "synthetic-expander-fixture-v0.1",
      dataVersion: "0.1.0-synthetic.1",
      recordId: "rec-fuji-1",
    },
  },
];

export const FORBIDDEN_COORDINATE_KEYS = new Set([
  "lat",
  "lon",
  "lng",
  "latitude",
  "longitude",
  "coordinates",
  "decimalLatitude",
  "decimalLongitude",
]);

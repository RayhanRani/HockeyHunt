export const SAN_JOSE_CENTER = [37.3382, -121.8863];
export const DISCOVERY_RADIUS_METERS = 20;

export const DEFAULT_PUCK_SITES = [
  {
    id: "sap-center",
    name: "SAP Center",
    coords: [37.3328, -121.9013],
    rarityHint: "legendary",
  },
  {
    id: "sjsu",
    name: "San Jose State University",
    coords: [37.3352, -121.8811],
    rarityHint: "rare",
  },
  {
    id: "santana-row",
    name: "Santana Row",
    coords: [37.3206, -121.9477],
    rarityHint: "rare",
  },
  {
    id: "guadalupe-park",
    name: "Guadalupe River Park",
    coords: [37.3414, -121.9001],
    rarityHint: "common",
  },
  {
    id: "backesto-park",
    name: "Backesto Park",
    coords: [37.3512, -121.9024],
    rarityHint: "common",
  },
  {
    id: "japantown",
    name: "Japantown Historic Area",
    coords: [37.3486, -121.8947],
    rarityHint: "legendary",
  },
  {
    id: "vta-diridon",
    name: "Diridon VTA Station",
    coords: [37.3298, -121.9017],
    rarityHint: "rare",
  },
  {
    id: "martin-park",
    name: "Martín Park",
    coords: [37.3127, -121.8524],
    rarityHint: "common",
  },
];

export const PUCK_SITES = DEFAULT_PUCK_SITES;

export const RARITY_TABLE = {
  common: {
    label: "Common",
    colorClass: "common",
    probability: 0.7,
  },
  rare: {
    label: "Rare",
    colorClass: "rare",
    probability: 0.25,
  },
  legendary: {
    label: "Legendary",
    colorClass: "legendary",
    probability: 0.05,
  },
};

export const ROSTER = [
  { id: "line-1", name: "Macklin Celebrini", cost: { common: 2, rare: 1 } },
  { id: "line-2", name: "Will Smith", cost: { common: 2, rare: 1 } },
  { id: "line-3", name: "William Eklund", cost: { common: 1, rare: 2 } },
  { id: "line-4", name: "Mario Ferraro", cost: { common: 2, rare: 1 } },
  { id: "line-5", name: "Jake Walman", cost: { common: 1, rare: 1, legendary: 1 } },
  { id: "line-6", name: "Logan Couture", cost: { rare: 2, legendary: 1 } },
];

export function drawRarity(baseHint) {
  const roll = Math.random();
  const hintBoost = baseHint === "legendary" ? 0.08 : baseHint === "rare" ? 0.04 : 0;
  if (roll < RARITY_TABLE.legendary.probability + hintBoost) {
    return "legendary";
  }
  if (roll < RARITY_TABLE.legendary.probability + RARITY_TABLE.rare.probability + hintBoost) {
    return "rare";
  }
  return "common";
}

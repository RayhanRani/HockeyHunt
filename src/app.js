import {
  DEFAULT_PUCK_SITES,
  DISCOVERY_RADIUS_METERS,
  RARITY_TABLE,
  ROSTER,
  SAN_JOSE_CENTER,
  drawRarity,
} from "./data.js";

const STORAGE_KEY = "hockeyhunt-state-v1";
const TOTAL_LINEUP_SLOTS = 6;

const state = loadState();
let deferredInstallPrompt = null;
let siteMarkers = [];
let geolocationWatchId = null;
let isDemoMode = false;
let demoIntervalId = null;
let demoRoute = [];
let demoRouteIndex = 0;

const map = L.map("map").setView(SAN_JOSE_CENTER, 13);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

const statusMessage = document.getElementById("status-message");
const puckCountsEl = document.getElementById("puck-counts");
const rosterGridEl = document.getElementById("roster-grid");
const unlockedCountEl = document.getElementById("unlocked-count");
const lineupProgressEl = document.getElementById("lineup-progress");
const rewardPanelEl = document.getElementById("reward-panel");
const voucherCodeEl = document.getElementById("voucher-code");
const voucherQrEl = document.getElementById("voucher-qr");
const installBtnEl = document.getElementById("install-btn");
const recenterBtnEl = document.getElementById("recenter-btn");
const demoStartBtnEl = document.getElementById("demo-start-btn");
const demoStopBtnEl = document.getElementById("demo-stop-btn");
const resetBtnEl = document.getElementById("reset-btn");
const zoneFormEl = document.getElementById("zone-form");
const zoneListEl = document.getElementById("zone-list");
const zoneNameEl = document.getElementById("zone-name");
const zoneLatEl = document.getElementById("zone-lat");
const zoneLngEl = document.getElementById("zone-lng");
const zoneRarityEl = document.getElementById("zone-rarity");

const userMarker = L.circleMarker(SAN_JOSE_CENTER, {
  radius: 8,
  color: "#00b7ff",
  fillColor: "#00d4ff",
  fillOpacity: 0.9,
}).addTo(map);

initializeFromLocation();
bindUiEvents();
registerServiceWorker();
drawSiteMarkers();
render();
enableGeolocation();

function drawSiteMarkers() {
  siteMarkers.forEach(({ marker }) => marker.remove());
  siteMarkers = getSites().map((site) => {
    const marker = L.circle(site.coords, {
      radius: DISCOVERY_RADIUS_METERS,
      color: "#cc5500",
      weight: 1.5,
      fillOpacity: 0.2,
    }).addTo(map);
    marker.bindPopup(
      `<strong>${site.name}</strong><br/>Move within ${DISCOVERY_RADIUS_METERS}m to collect`
    );
    return { site, marker };
  });
}

function getSites() {
  return [...DEFAULT_PUCK_SITES, ...state.customSites];
}

function enableGeolocation() {
  if (!navigator.geolocation) {
    statusMessage.textContent = "Geolocation is not supported on this device.";
    return;
  }

  geolocationWatchId = navigator.geolocation.watchPosition(onLocation, onLocationError, {
    enableHighAccuracy: true,
    maximumAge: 3000,
    timeout: 10000,
  });
}

function bindUiEvents() {
  recenterBtnEl.addEventListener("click", () => {
    const coords = state.lastLocation || SAN_JOSE_CENTER;
    map.setView(coords, 15);
  });

  demoStartBtnEl.addEventListener("click", startDemoWalk);
  demoStopBtnEl.addEventListener("click", stopDemoWalk);

  resetBtnEl.addEventListener("click", () => {
    if (!window.confirm("Reset all progress, unlocks, and custom zones?")) {
      return;
    }
    localStorage.removeItem(STORAGE_KEY);
    window.location.reload();
  });

  zoneFormEl.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = zoneNameEl.value.trim();
    const lat = Number(zoneLatEl.value);
    const lng = Number(zoneLngEl.value);
    const rarityHint = zoneRarityEl.value;
    if (!name || Number.isNaN(lat) || Number.isNaN(lng)) {
      statusMessage.textContent = "Please enter valid zone values.";
      return;
    }
    addCustomZone({ name, coords: [lat, lng], rarityHint });
    zoneFormEl.reset();
  });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installBtnEl.classList.remove("hidden");
  });

  installBtnEl.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      return;
    }
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtnEl.classList.add("hidden");
  });
}

function onLocation(position) {
  if (isDemoMode) {
    return;
  }
  const coords = [position.coords.latitude, position.coords.longitude];
  handleLocationUpdate(coords, "Move closer to a highlighted zone to collect a puck.");
}

function onLocationError(error) {
  if (isDemoMode) {
    return;
  }
  statusMessage.textContent = `Location error: ${error.message}`;
}

function handleLocationUpdate(coords, idleMessage) {
  state.lastLocation = coords;
  userMarker.setLatLng(coords);
  map.setView(coords, 15);

  const newlyCollected = collectNearbyPucks(coords);
  if (newlyCollected.length > 0) {
    statusMessage.textContent = newlyCollected.join(" ");
  } else {
    statusMessage.textContent = idleMessage;
  }

  persistState();
  render();
}

function collectNearbyPucks(currentCoords) {
  const messages = [];
  for (const { site, marker } of siteMarkers) {
    if (state.collectedSiteIds.includes(site.id)) {
      marker.setStyle({ color: "#4f5d68", fillOpacity: 0.1 });
      continue;
    }

    const distance = metersBetween(currentCoords, site.coords);
    if (distance <= DISCOVERY_RADIUS_METERS) {
      const rarity = drawRarity(site.rarityHint);
      state.pucks[rarity] += 1;
      state.collectedSiteIds.push(site.id);
      marker.setStyle({ color: "#5ef7a0", fillOpacity: 0.35 });
      messages.push(`Collected ${RARITY_TABLE[rarity].label} puck at ${site.name}.`);
    }
  }
  return messages;
}

function render() {
  puckCountsEl.innerHTML = ["common", "rare", "legendary"]
    .map(
      (rarity) =>
        `<span class="pill ${RARITY_TABLE[rarity].colorClass}">${RARITY_TABLE[rarity].label}: ${state.pucks[rarity]}</span>`
    )
    .join("");

  const unlocked = state.unlockedPlayerIds.length;
  unlockedCountEl.textContent = String(unlocked);
  lineupProgressEl.style.width = `${Math.min((unlocked / TOTAL_LINEUP_SLOTS) * 100, 100)}%`;

  rosterGridEl.innerHTML = ROSTER.map((player) => {
    const unlockedPlayer = state.unlockedPlayerIds.includes(player.id);
    const afford = canAfford(player.cost);
    const costPills = ["common", "rare", "legendary"]
      .filter((r) => player.cost[r])
      .map(
        (rarity) =>
          `<span class="pill ${rarity}">${RARITY_TABLE[rarity].label}: ${player.cost[rarity]}</span>`
      )
      .join("");

    return `
      <article class="player-card ${unlockedPlayer ? "" : "locked"}">
        <h3>${unlockedPlayer ? player.name : "Locked Player"}</h3>
        <div class="cost">${costPills}</div>
        <button class="unlock-btn" data-player-id="${player.id}" ${
      unlockedPlayer || !afford ? "disabled" : ""
    }>
          ${unlockedPlayer ? "Unlocked" : afford ? "Unlock Player" : "Need More Pucks"}
        </button>
      </article>
    `;
  }).join("");

  rosterGridEl.querySelectorAll("button[data-player-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      unlockPlayer(btn.dataset.playerId);
    });
  });

  if (unlocked >= TOTAL_LINEUP_SLOTS) {
    rewardPanelEl.classList.remove("hidden");
    voucherCodeEl.textContent = state.voucherCode;
    drawVoucherQr(state.voucherCode);
  } else {
    rewardPanelEl.classList.add("hidden");
  }

  renderZones();
}

function unlockPlayer(playerId) {
  const player = ROSTER.find((r) => r.id === playerId);
  if (!player || state.unlockedPlayerIds.includes(player.id)) {
    return;
  }
  if (!canAfford(player.cost)) {
    statusMessage.textContent = "Not enough pucks for that player yet.";
    return;
  }

  for (const rarity of Object.keys(player.cost)) {
    state.pucks[rarity] -= player.cost[rarity];
  }
  state.unlockedPlayerIds.push(player.id);
  statusMessage.textContent = `${player.name} signed to your lineup!`;

  if (state.unlockedPlayerIds.length >= TOTAL_LINEUP_SLOTS && !state.voucherCode) {
    state.voucherCode = generateVoucherCode();
  }

  persistState();
  render();
}

function canAfford(cost) {
  return Object.entries(cost).every(([rarity, required]) => state.pucks[rarity] >= required);
}

function loadState() {
  const fallback = {
    pucks: { common: 0, rare: 0, legendary: 0 },
    unlockedPlayerIds: [],
    collectedSiteIds: [],
    customSites: [],
    voucherCode: "",
    lastLocation: null,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      pucks: { ...fallback.pucks, ...parsed.pucks },
    };
  } catch {
    return fallback;
  }
}

function persistState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function generateVoucherCode() {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = Math.random().toString(36).toUpperCase().slice(2, 8);
  return `HH-SJ-${stamp}-${randomPart}`;
}

function metersBetween([lat1, lon1], [lat2, lon2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const earthRadius = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadius * c;
}

function addCustomZone({ name, coords, rarityHint }) {
  const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  state.customSites.push({ id, name, coords, rarityHint });
  persistState();
  drawSiteMarkers();
  render();
  statusMessage.textContent = `${name} zone added.`;
}

function renderZones() {
  const sites = getSites();
  zoneListEl.innerHTML = sites
    .map((site) => {
      const isCustom = site.id.startsWith("custom-");
      return `<div class="zone-row">
        <p>${site.name} (${site.coords[0].toFixed(4)}, ${site.coords[1].toFixed(4)}) - ${site.rarityHint}</p>
        ${
          isCustom
            ? `<button class="danger-btn" data-remove-zone="${site.id}">Remove</button>`
            : "<span></span>"
        }
      </div>`;
    })
    .join("");

  zoneListEl.querySelectorAll("button[data-remove-zone]").forEach((button) => {
    button.addEventListener("click", () => removeCustomZone(button.dataset.removeZone));
  });
}

function removeCustomZone(zoneId) {
  state.customSites = state.customSites.filter((site) => site.id !== zoneId);
  state.collectedSiteIds = state.collectedSiteIds.filter((siteId) => siteId !== zoneId);
  persistState();
  drawSiteMarkers();
  render();
  statusMessage.textContent = "Custom zone removed.";
}

function drawVoucherQr(voucherCode) {
  if (!window.QRCode || !voucherCode) {
    return;
  }
  window.QRCode.toCanvas(
    voucherQrEl,
    `HockeyHunt Voucher: ${voucherCode}`,
    { width: 168, margin: 1, color: { dark: "#111111", light: "#ffffff" } },
    (error) => {
      if (error) {
        statusMessage.textContent = "Voucher QR could not be generated.";
      }
    }
  );
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }
  navigator.serviceWorker.register("./sw.js").catch(() => {
    statusMessage.textContent = "Offline mode setup failed.";
  });
}

function initializeFromLocation() {
  if (state.lastLocation) {
    map.setView(state.lastLocation, 15);
    userMarker.setLatLng(state.lastLocation);
  }
}

function startDemoWalk() {
  if (isDemoMode) {
    return;
  }
  const remainingSites = getSites().filter((site) => !state.collectedSiteIds.includes(site.id));
  demoRoute = remainingSites.length > 0 ? remainingSites.map((site) => site.coords) : getSites().map((site) => site.coords);
  if (demoRoute.length === 0) {
    statusMessage.textContent = "No zones available for demo walk.";
    return;
  }

  isDemoMode = true;
  demoRouteIndex = 0;
  demoStartBtnEl.classList.add("hidden");
  demoStopBtnEl.classList.remove("hidden");

  if (geolocationWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(geolocationWatchId);
    geolocationWatchId = null;
  }

  statusMessage.textContent = "Demo walk started.";
  runDemoStep();
  demoIntervalId = window.setInterval(runDemoStep, 1800);
}

function stopDemoWalk() {
  if (!isDemoMode) {
    return;
  }
  isDemoMode = false;
  if (demoIntervalId !== null) {
    window.clearInterval(demoIntervalId);
    demoIntervalId = null;
  }
  demoStartBtnEl.classList.remove("hidden");
  demoStopBtnEl.classList.add("hidden");
  statusMessage.textContent = "Demo walk paused. Real GPS resumed.";
  if (geolocationWatchId === null) {
    enableGeolocation();
  }
}

function runDemoStep() {
  if (!isDemoMode || demoRoute.length === 0) {
    return;
  }
  const nextCoords = demoRoute[demoRouteIndex];
  demoRouteIndex = (demoRouteIndex + 1) % demoRoute.length;
  handleLocationUpdate(nextCoords, "Demo walker moving to next zone...");
}

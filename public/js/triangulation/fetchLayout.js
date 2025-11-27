//fetchLayout.js

const axios = require('axios');

// 🔧 Mic position mapping (IP → relative position)
global.micPositions = {}; // Will be populated dynamically

function latLngToRelativeXY(anchorLat, anchorLng, targetLat, targetLng) {
  const R = 6371000; // Earth radius in meters
  const dLat = (targetLat - anchorLat) * Math.PI / 180;
  const dLng = (targetLng - anchorLng) * Math.PI / 180;
  const avgLat = (anchorLat + targetLat) / 2 * Math.PI / 180;

  const x = -R * dLat;                    // North-South
  const y =  R * dLng * Math.cos(avgLat); // East-West
  return { x, y };
}

// 🔧 Fetch mic locations and patch global.micPositions
async function fetchMicLocations() {
  try {
    const response = await axios.get('http://localhost:3000/api/mic-locations/');
    const micData = response.data.micLocations;

    const ipLatLngMap = {};
    micData.forEach((mic) => {
      if (mic.ip && mic.lat && mic.lng) {
        ipLatLngMap[mic.ip] = { lat: mic.lat, lng: mic.lng };
      }
    });

    console.log("📍 IP → Lat/Lng mapping:");
    Object.entries(ipLatLngMap).forEach(([ip, coords]) => {
      console.log(`🔹 ${ip} → lat: ${coords.lat}, lng: ${coords.lng}`);
    });

    // 🔧 Choose anchor mic
    const anchorIP = "192.168.0.84";
    const anchor = ipLatLngMap[anchorIP];

    if (!anchor) {
      console.warn(`⚠️ Anchor IP ${anchorIP} not found in mic data`);
      return;
    }

    global.micPositions = {};

    Object.entries(ipLatLngMap).forEach(([ip, coords]) => {
      const { x, y } = latLngToRelativeXY(anchor.lat, anchor.lng, coords.lat, coords.lng);
      global.micPositions[ip] = {
        x: parseFloat(x.toFixed(2)),
        y: parseFloat(y.toFixed(2)),
        z: 0,
        lat: coords.lat,
        lng: coords.lng
      };
    });

    console.log("📌 Updated micPositions with lat/lng:");
    Object.entries(global.micPositions).forEach(([ip, pos]) => {
      console.log(`🔹 ${ip} → x:${pos.x}, y:${pos.y}, z:${pos.z}, lat:${pos.lat}, lng:${pos.lng}`);
    });
  } catch (error) {
    console.error("❌ Failed to fetch mic locations:", error.message);
  }
}

module.exports = { fetchMicLocations };

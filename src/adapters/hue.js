/**
 * Philips Hue Adapter — controls Hue bridge over local REST API.
 *
 * Config:
 *   { bridgeIp: "192.168.1.x", username: "hue-api-key" }
 *
 * To get a username, press the bridge button and POST to /api with {"devicetype":"smart-house-mcp"}.
 */

const http = require("http");
const name = "hue";

let bridgeIp = null;
let username = null;

async function initialize(registry, config = {}) {
  bridgeIp = config.bridgeIp;
  username = config.username;

  if (!bridgeIp || !username) {
    console.error(`[hue] skipped — missing bridgeIp or username in config`);
    return;
  }

  console.error(`[hue] connecting to bridge at ${bridgeIp}...`);

  try {
    const lights = await hueGet(`/lights`);
    for (const [hueId, light] of Object.entries(lights)) {
      const caps = ["power", "brightness"];
      if (light.state?.ct !== undefined) caps.push("color_temp");
      if (light.state?.hue !== undefined) caps.push("color");

      registry.register({
        id: `hue-${hueId}`,
        name: light.name || `Hue Light ${hueId}`,
        room: config.roomMap?.[hueId] || "unknown",
        type: "bulb",
        adapter: name,
        groups: config.groupMap?.[hueId] || [],
        capabilities: caps,
        state: {
          power: light.state?.on || false,
          brightness: Math.round((light.state?.bri || 254) / 254 * 100),
          color_temp: light.state?.ct || null,
        },
        meta: { hueId, modelid: light.modelid, uniqueid: light.uniqueid },
      });
    }
    console.error(`[hue] registered ${Object.keys(lights).length} lights`);
  } catch (err) {
    console.error(`[hue] discovery failed:`, err.message);
  }
}

async function execute(device, command, params) {
  const hueId = device.meta?.hueId;
  if (!hueId) throw new Error("Hue device missing hueId in meta");

  let body;

  switch (command) {
    case "turn_on":
      body = { on: true };
      device.state.power = true;
      break;

    case "turn_off":
      body = { on: false };
      device.state.power = false;
      break;

    case "set_brightness": {
      const bri = Math.round(Math.max(1, Math.min(100, params.brightness ?? 100)) / 100 * 254);
      body = { on: true, bri };
      device.state.brightness = params.brightness;
      device.state.power = true;
      break;
    }

    case "set_color": {
      const hex = params.color || "#ffffff";
      const xy = hexToXy(hex);
      body = { on: true, xy };
      device.state.color = hex;
      device.state.power = true;
      break;
    }

    case "set_color_temp": {
      // Hue uses mirek (153-500). Map names to values.
      const mirekMap = { warm: 400, soft: 370, neutral: 320, cool: 280, daylight: 230, bright: 170 };
      const ct = mirekMap[params.color_temp] || parseInt(params.color_temp) || 370;
      body = { on: true, ct };
      device.state.color_temp = params.color_temp;
      device.state.power = true;
      break;
    }

    case "get_state": {
      const light = await hueGet(`/lights/${hueId}`);
      device.state = {
        power: light.state?.on,
        brightness: Math.round((light.state?.bri || 254) / 254 * 100),
        color_temp: light.state?.ct,
      };
      return { ...device.state };
    }

    default:
      throw new Error(`Hue adapter: unsupported command '${command}'`);
  }

  const result = await huePut(`/lights/${hueId}/state`, body);
  return result;
}

// ── HTTP helpers ────────────────────────────────────

function hueGet(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://${bridgeIp}/api/${username}${path}`, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); } catch { reject(new Error(data)); }
      });
    }).on("error", reject);
  });
}

function huePut(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({
      hostname: bridgeIp,
      path: `/api/${username}${path}`,
      method: "PUT",
      headers: { "Content-Type": "application/json", "Content-Length": data.length },
    }, (res) => {
      let resp = "";
      res.on("data", (c) => (resp += c));
      res.on("end", () => {
        try { resolve(JSON.parse(resp)); } catch { resolve(resp); }
      });
    });
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

function hexToXy(hex) {
  const h = hex.replace("#", "");
  let r = parseInt(h.substring(0, 2), 16) / 255;
  let g = parseInt(h.substring(2, 4), 16) / 255;
  let b = parseInt(h.substring(4, 6), 16) / 255;
  r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;
  const X = r * 0.664511 + g * 0.154324 + b * 0.162028;
  const Y = r * 0.283881 + g * 0.668433 + b * 0.047685;
  const Z = r * 0.000088 + g * 0.072310 + b * 0.986039;
  const sum = X + Y + Z;
  return sum === 0 ? [0.3127, 0.3290] : [X / sum, Y / sum];
}

module.exports = { name, initialize, execute };

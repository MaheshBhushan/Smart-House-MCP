/**
 * Tuya Adapter — controls Tuya/Smart Life devices over the cloud API.
 *
 * Config:
 *   {
 *     accessKey: "...",
 *     secretKey: "...",
 *     region: "us" | "eu" | "cn" | "in",
 *     devices: [
 *       { id: "tuya-device-id", name: "...", room: "...", type: "bulb", groups: [] }
 *     ]
 *   }
 *
 * Uses Tuya Open API v2.0.
 * In production you'd use @tuya/tuya-connector-nodejs.
 */

const crypto = require("crypto");
const https = require("https");

const name = "tuya";

let accessKey = null;
let secretKey = null;
let baseUrl = null;
let token = null;
let tokenExpiry = 0;

const REGIONS = {
  us: "https://openapi.tuyaus.com",
  eu: "https://openapi.tuyaeu.com",
  cn: "https://openapi.tuyacn.com",
  in: "https://openapi.tuyain.com",
};

async function initialize(registry, config = {}) {
  accessKey = config.accessKey;
  secretKey = config.secretKey;
  baseUrl = REGIONS[config.region || "us"];

  if (!accessKey || !secretKey) {
    console.error(`[tuya] skipped — missing accessKey or secretKey`);
    return;
  }

  try {
    await getToken();
    console.error(`[tuya] authenticated`);
  } catch (err) {
    console.error(`[tuya] auth failed:`, err.message);
    return;
  }

  // Register devices from config (Tuya discovery via cloud requires device list)
  if (config.devices) {
    for (const d of config.devices) {
      const caps = figureCapabilities(d.type || "plug");
      registry.register({
        id: d.id,
        name: d.name || `Tuya ${d.id}`,
        room: d.room || "unknown",
        type: d.type || "plug",
        adapter: name,
        groups: d.groups || [],
        capabilities: caps,
        state: { power: false },
        meta: { tuyaId: d.id },
      });
    }
    console.error(`[tuya] registered ${config.devices.length} devices from config`);
  }
}

function figureCapabilities(type) {
  switch (type) {
    case "bulb": return ["power", "brightness", "color", "color_temp"];
    case "plug": return ["power"];
    case "ac": return ["power", "temperature", "mode"];
    case "curtain": return ["power", "position"];
    case "fan": return ["power", "speed"];
    default: return ["power"];
  }
}

async function execute(device, command, params) {
  const tuyaId = device.meta?.tuyaId || device.id;

  switch (command) {
    case "turn_on":
      await tuyaCommand(tuyaId, [{ code: "switch_led", value: true }]);
      device.state.power = true;
      return { power: true };

    case "turn_off":
      await tuyaCommand(tuyaId, [{ code: "switch_led", value: false }]);
      device.state.power = false;
      return { power: false };

    case "set_brightness": {
      const v = Math.round(Math.max(10, Math.min(1000, (params.brightness ?? 100) * 10)));
      await tuyaCommand(tuyaId, [
        { code: "switch_led", value: true },
        { code: "bright_value_v2", value: v },
      ]);
      device.state.brightness = params.brightness;
      device.state.power = true;
      return { brightness: params.brightness };
    }

    case "set_color": {
      const hex = params.color || "#ffffff";
      const hsv = hexToHsv(hex);
      await tuyaCommand(tuyaId, [
        { code: "switch_led", value: true },
        { code: "colour_data_v2", value: JSON.stringify(hsv) },
      ]);
      device.state.color = hex;
      device.state.power = true;
      return { color: hex };
    }

    case "set_color_temp": {
      const tempMap = { warm: 0, soft: 200, neutral: 500, cool: 700, daylight: 850, bright: 1000 };
      const v = tempMap[params.color_temp] ?? parseInt(params.color_temp) ?? 0;
      await tuyaCommand(tuyaId, [
        { code: "switch_led", value: true },
        { code: "temp_value_v2", value: v },
      ]);
      device.state.color_temp = params.color_temp;
      return { color_temp: params.color_temp };
    }

    case "get_state": {
      const status = await tuyaGet(`/v2.0/cloud/thing/${tuyaId}/shadow/properties`);
      return status;
    }

    default:
      throw new Error(`Tuya adapter: unsupported command '${command}'`);
  }
}

// ── Tuya API helpers ────────────────────────────────

async function getToken() {
  if (token && Date.now() < tokenExpiry) return token;
  const path = "/v1.0/token?grant_type=1";
  const result = await tuyaRequest("GET", path, null, true);
  token = result.result.access_token;
  tokenExpiry = Date.now() + result.result.expire_time * 1000 - 60000;
  return token;
}

async function tuyaCommand(deviceId, commands) {
  const path = `/v1.0/iot-03/devices/${deviceId}/commands`;
  return tuyaRequest("POST", path, { commands });
}

async function tuyaGet(path) {
  return tuyaRequest("GET", path);
}

async function tuyaRequest(method, path, body, noToken = false) {
  const t = Date.now().toString();
  const bodyStr = body ? JSON.stringify(body) : "";
  const contentHash = crypto.createHash("sha256").update(bodyStr).digest("hex");
  const stringToSign = [method, contentHash, "", path].join("\n");
  const tokenStr = noToken ? "" : (await getToken());
  const signStr = accessKey + tokenStr + t + stringToSign;
  const sign = crypto.createHmac("sha256", secretKey).update(signStr).digest("hex").toUpperCase();

  const headers = {
    client_id: accessKey,
    sign,
    t,
    sign_method: "HMAC-SHA256",
    ...(noToken ? {} : { access_token: tokenStr }),
    ...(body ? { "Content-Type": "application/json" } : {}),
  };

  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl + path);
    const req = https.request({
      hostname: url.hostname,
      path: url.pathname + url.search,
      method,
      headers,
    }, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); } catch { reject(new Error(data)); }
      });
    });
    req.on("error", reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function hexToHsv(hex) {
  const h = hex.replace("#", "");
  let r = parseInt(h.substring(0, 2), 16) / 255;
  let g = parseInt(h.substring(2, 4), 16) / 255;
  let b = parseInt(h.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let hue = 0;
  if (d !== 0) {
    if (max === r) hue = ((g - b) / d) % 6;
    else if (max === g) hue = (b - r) / d + 2;
    else hue = (r - g) / d + 4;
    hue = Math.round(hue * 60);
    if (hue < 0) hue += 360;
  }
  const s = max === 0 ? 0 : Math.round((d / max) * 1000);
  const v = Math.round(max * 1000);
  return { h: hue, s, v };
}

module.exports = { name, initialize, execute };

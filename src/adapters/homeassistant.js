/**
 * Home Assistant Adapter — controls devices via the HA REST API.
 *
 * Config:
 *   {
 *     url: "http://homeassistant.local:8123",
 *     token: "long-lived-access-token",
 *     entities: [
 *       { entity_id: "light.bedroom", name: "Bedroom Light", room: "bedroom", type: "bulb", groups: [] }
 *     ]
 *   }
 *
 * If entities is omitted, it will auto-discover all entities.
 */

const http = require("http");
const https = require("https");

const name = "homeassistant";

let baseUrl = null;
let token = null;

async function initialize(registry, config = {}) {
  baseUrl = config.url;
  token = config.token;

  if (!baseUrl || !token) {
    console.error(`[ha] skipped — missing url or token in config`);
    return;
  }

  try {
    if (config.entities && config.entities.length) {
      // Explicit entity list
      for (const e of config.entities) {
        const state = await haGet(`/api/states/${e.entity_id}`);
        registry.register({
          id: `ha-${e.entity_id}`,
          name: e.name || state.attributes?.friendly_name || e.entity_id,
          room: e.room || "unknown",
          type: e.type || guessType(e.entity_id),
          adapter: name,
          groups: e.groups || [],
          capabilities: guessCaps(e.entity_id, state),
          state: mapHaState(state),
          meta: { entity_id: e.entity_id },
        });
      }
      console.error(`[ha] registered ${config.entities.length} entities`);
    } else {
      // Auto-discover
      const states = await haGet("/api/states");
      let count = 0;
      for (const state of states) {
        const eid = state.entity_id;
        const domain = eid.split(".")[0];
        if (!["light", "switch", "fan", "cover", "climate", "media_player", "sensor"].includes(domain)) continue;

        registry.register({
          id: `ha-${eid}`,
          name: state.attributes?.friendly_name || eid,
          room: config.roomMap?.[eid] || "unknown",
          type: guessType(eid),
          adapter: name,
          groups: config.groupMap?.[eid] || [],
          capabilities: guessCaps(eid, state),
          state: mapHaState(state),
          meta: { entity_id: eid },
        });
        count++;
      }
      console.error(`[ha] auto-discovered ${count} entities`);
    }
  } catch (err) {
    console.error(`[ha] initialization failed:`, err.message);
  }
}

function guessType(entityId) {
  const domain = entityId.split(".")[0];
  const map = { light: "bulb", switch: "plug", fan: "fan", cover: "curtain", climate: "ac", media_player: "tv", sensor: "sensor" };
  return map[domain] || "plug";
}

function guessCaps(entityId, state) {
  const domain = entityId.split(".")[0];
  const caps = ["power"];
  if (domain === "light") {
    if (state.attributes?.supported_color_modes?.includes("brightness")) caps.push("brightness");
    if (state.attributes?.supported_color_modes?.includes("color_temp")) caps.push("color_temp");
    if (state.attributes?.supported_color_modes?.includes("hs") || state.attributes?.supported_color_modes?.includes("rgb")) caps.push("color");
  }
  if (domain === "cover") caps.push("position");
  if (domain === "climate") caps.push("temperature", "mode");
  if (domain === "fan") caps.push("speed");
  if (domain === "media_player") caps.push("volume", "source");
  if (domain === "sensor") {
    if (state.attributes?.device_class === "temperature") caps.push("temperature");
    if (state.attributes?.device_class === "humidity") caps.push("humidity");
  }
  return caps;
}

function mapHaState(state) {
  return {
    power: state.state === "on",
    brightness: state.attributes?.brightness ? Math.round(state.attributes.brightness / 255 * 100) : undefined,
    color_temp: state.attributes?.color_temp,
    temperature: state.attributes?.temperature || (state.attributes?.device_class === "temperature" ? parseFloat(state.state) : undefined),
    position: state.attributes?.current_position,
  };
}

async function execute(device, command, params) {
  const entityId = device.meta?.entity_id;
  if (!entityId) throw new Error("HA device missing entity_id");

  const domain = entityId.split(".")[0];

  switch (command) {
    case "turn_on": {
      await haPost(`/api/services/${domain}/turn_on`, { entity_id: entityId });
      device.state.power = true;
      return { power: true };
    }

    case "turn_off": {
      await haPost(`/api/services/${domain}/turn_off`, { entity_id: entityId });
      device.state.power = false;
      return { power: false };
    }

    case "set_brightness": {
      const bri = Math.round(Math.max(1, Math.min(100, params.brightness ?? 100)) / 100 * 255);
      await haPost(`/api/services/light/turn_on`, { entity_id: entityId, brightness: bri });
      device.state.brightness = params.brightness;
      device.state.power = true;
      return { brightness: params.brightness };
    }

    case "set_color": {
      const hex = (params.color || "#ffffff").replace("#", "");
      const rgb = [parseInt(hex.substr(0, 2), 16), parseInt(hex.substr(2, 2), 16), parseInt(hex.substr(4, 2), 16)];
      await haPost(`/api/services/light/turn_on`, { entity_id: entityId, rgb_color: rgb });
      device.state.color = params.color;
      device.state.power = true;
      return { color: params.color };
    }

    case "set_color_temp": {
      const mirekMap = { warm: 400, soft: 370, neutral: 320, cool: 280, daylight: 230, bright: 170 };
      const ct = mirekMap[params.color_temp] || parseInt(params.color_temp) || 370;
      await haPost(`/api/services/light/turn_on`, { entity_id: entityId, color_temp: ct });
      device.state.color_temp = params.color_temp;
      device.state.power = true;
      return { color_temp: params.color_temp };
    }

    case "set_temperature": {
      await haPost(`/api/services/climate/set_temperature`, { entity_id: entityId, temperature: params.temperature });
      device.state.temperature = params.temperature;
      return { temperature: params.temperature };
    }

    case "set_position": {
      await haPost(`/api/services/cover/set_cover_position`, { entity_id: entityId, position: params.position });
      device.state.position = params.position;
      return { position: params.position };
    }

    case "set_volume": {
      const vol = (params.volume ?? 50) / 100;
      await haPost(`/api/services/media_player/volume_set`, { entity_id: entityId, volume_level: vol });
      device.state.volume = params.volume;
      return { volume: params.volume };
    }

    case "get_state": {
      const state = await haGet(`/api/states/${entityId}`);
      device.state = mapHaState(state);
      return { ...device.state };
    }

    default:
      throw new Error(`HA adapter: unsupported command '${command}'`);
  }
}

// ── HTTP helpers ────────────────────────────────────

function haGet(path) {
  return haRequest("GET", path);
}

function haPost(path, body) {
  return haRequest("POST", path, body);
}

function haRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl + path);
    const isHttps = url.protocol === "https:";
    const lib = isHttps ? https : http;
    const data = body ? JSON.stringify(body) : null;

    const req = lib.request({
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(data ? { "Content-Length": Buffer.byteLength(data) } : {}),
      },
    }, (res) => {
      let resp = "";
      res.on("data", (c) => (resp += c));
      res.on("end", () => {
        try { resolve(JSON.parse(resp)); } catch { resolve(resp); }
      });
    });

    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

module.exports = { name, initialize, execute };

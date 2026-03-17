/**
 * WiZ Adapter — controls WiZ smart bulbs over local UDP.
 *
 * WiZ bulbs listen on port 38899 for JSON-over-UDP commands.
 * Config:
 *   { broadcast: "192.168.1.255", port: 38899, devices: [...] }
 *
 * If you don't provide a device list, it will broadcast-discover.
 */

const dgram = require("dgram");
const { v4: uuid } = require("uuid");

const name = "wiz";

let socket = null;
const PORT = 38899;

// Color temp mapping: name → WiZ kelvin
const TEMPS = {
  warm: 2700,
  soft: 3000,
  neutral: 3500,
  cool: 4000,
  daylight: 5000,
  bright: 6500,
};

async function initialize(registry, config = {}) {
  const broadcast = config.broadcast || "192.168.1.255";

  socket = dgram.createSocket("udp4");
  socket.on("error", (err) => console.error(`[wiz] socket error:`, err));

  await new Promise((resolve, reject) => {
    socket.bind(() => {
      socket.setBroadcast(true);
      resolve();
    });
  });

  // If user provided explicit device list, register those
  if (config.devices && config.devices.length) {
    for (const d of config.devices) {
      registry.register({
        id: d.id || `wiz-${d.ip.replace(/\./g, "-")}`,
        name: d.name || `WiZ ${d.ip}`,
        room: d.room || "unknown",
        type: "bulb",
        adapter: name,
        groups: d.groups || [],
        capabilities: ["power", "brightness", "color", "color_temp"],
        state: { power: false, brightness: 100, color_temp: "daylight" },
        meta: { ip: d.ip, mac: d.mac || null },
      });
    }
    console.error(`[wiz] registered ${config.devices.length} devices from config`);
    return;
  }

  // Otherwise: broadcast discovery
  console.error(`[wiz] discovering on ${broadcast}:${PORT}...`);
  const discovered = await discover(broadcast, config.timeout || 3000);
  for (const d of discovered) {
    registry.register({
      id: `wiz-${d.mac || d.ip.replace(/\./g, "-")}`,
      name: `WiZ ${d.ip}`,
      room: "unknown",
      type: "bulb",
      adapter: name,
      groups: [],
      capabilities: ["power", "brightness", "color", "color_temp"],
      state: { power: false, brightness: 100, color_temp: "daylight" },
      meta: { ip: d.ip, mac: d.mac },
    });
  }
  console.error(`[wiz] discovered ${discovered.length} bulbs`);
}

async function discover(broadcast, timeout) {
  return new Promise((resolve) => {
    const found = [];
    const msg = JSON.stringify({ method: "registration", params: { phoneMac: "AAAAAAAAAAAA", register: false, phoneIp: "1.2.3.4", id: "1" } });

    const handler = (data, rinfo) => {
      try {
        const resp = JSON.parse(data.toString());
        if (resp.result && resp.result.mac) {
          found.push({ ip: rinfo.address, mac: resp.result.mac });
        }
      } catch {}
    };

    socket.on("message", handler);
    socket.send(msg, PORT, broadcast);

    setTimeout(() => {
      socket.removeListener("message", handler);
      resolve(found);
    }, timeout);
  });
}

async function execute(device, command, params) {
  const ip = device.meta?.ip;
  if (!ip) throw new Error("WiZ device missing IP in meta");

  let wizPayload;

  switch (command) {
    case "turn_on":
      wizPayload = { method: "setPilot", params: { state: true } };
      device.state.power = true;
      break;

    case "turn_off":
      wizPayload = { method: "setPilot", params: { state: false } };
      device.state.power = false;
      break;

    case "set_brightness": {
      const b = Math.max(10, Math.min(100, params.brightness ?? 100));
      wizPayload = { method: "setPilot", params: { state: true, dimming: b } };
      device.state.brightness = b;
      device.state.power = true;
      break;
    }

    case "set_color": {
      const hex = params.color || "#ffffff";
      const { r, g, b } = hexToRgb(hex);
      wizPayload = { method: "setPilot", params: { state: true, r, g, b } };
      device.state.color = hex;
      device.state.power = true;
      break;
    }

    case "set_color_temp": {
      const temp = params.color_temp || "warm";
      const kelvin = TEMPS[temp] || parseInt(temp) || 2700;
      wizPayload = { method: "setPilot", params: { state: true, temp: kelvin } };
      device.state.color_temp = temp;
      device.state.power = true;
      break;
    }

    case "get_state":
      wizPayload = { method: "getPilot", params: {} };
      break;

    default:
      throw new Error(`WiZ adapter: unsupported command '${command}'`);
  }

  const result = await sendUdp(ip, wizPayload);
  return result;
}

function sendUdp(ip, payload) {
  return new Promise((resolve, reject) => {
    const msg = JSON.stringify(payload);
    const timeout = setTimeout(() => resolve({ sent: true, ack: false }), 2000);

    const handler = (data) => {
      clearTimeout(timeout);
      try {
        resolve(JSON.parse(data.toString()));
      } catch {
        resolve({ raw: data.toString() });
      }
    };

    socket.once("message", handler);
    socket.send(msg, PORT, ip, (err) => {
      if (err) {
        clearTimeout(timeout);
        socket.removeListener("message", handler);
        reject(err);
      }
    });
  });
}

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return {
    r: parseInt(h.substring(0, 2), 16),
    g: parseInt(h.substring(2, 4), 16),
    b: parseInt(h.substring(4, 6), 16),
  };
}

async function disconnect() {
  if (socket) socket.close();
}

module.exports = { name, initialize, execute, disconnect };

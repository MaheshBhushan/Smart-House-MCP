/**
 * Demo Adapter — simulated devices for testing without real hardware.
 * Ships with a fake house: bedroom, living room, kitchen, bathroom.
 */

const { v4: uuid } = require("uuid");

const name = "demo";

const DEMO_DEVICES = [
  // ── Bedroom ───────────────────────────────────────
  {
    id: "demo-bed-bulb-1",
    name: "Bedroom Ceiling Light",
    room: "bedroom",
    type: "bulb",
    groups: ["bedroom lights"],
    capabilities: ["power", "brightness", "color", "color_temp"],
    state: { power: false, brightness: 100, color: "#ffffff", color_temp: "daylight" },
  },
  {
    id: "demo-bed-bulb-2",
    name: "Bedroom Nightstand Lamp",
    room: "bedroom",
    type: "bulb",
    groups: ["bedroom lights"],
    capabilities: ["power", "brightness", "color_temp"],
    state: { power: false, brightness: 50, color_temp: "warm" },
  },
  {
    id: "demo-bed-plug-1",
    name: "Bedroom Charger Plug",
    room: "bedroom",
    type: "plug",
    groups: [],
    capabilities: ["power"],
    state: { power: true },
  },
  {
    id: "demo-bed-ac-1",
    name: "Bedroom AC",
    room: "bedroom",
    type: "ac",
    groups: [],
    capabilities: ["power", "temperature", "mode", "fan_speed"],
    state: { power: false, temperature: 24, mode: "cool", fan_speed: "auto" },
  },
  {
    id: "demo-bed-curtain-1",
    name: "Bedroom Curtains",
    room: "bedroom",
    type: "curtain",
    groups: [],
    capabilities: ["power", "position"],
    state: { power: false, position: 0 },
  },

  // ── Living Room ───────────────────────────────────
  {
    id: "demo-lr-bulb-1",
    name: "Living Room Main Light",
    room: "living room",
    type: "bulb",
    groups: ["living room lights", "downstairs lights"],
    capabilities: ["power", "brightness", "color", "color_temp"],
    state: { power: true, brightness: 80, color: "#fff5e6", color_temp: "warm" },
  },
  {
    id: "demo-lr-bulb-2",
    name: "Living Room Floor Lamp",
    room: "living room",
    type: "bulb",
    groups: ["living room lights", "downstairs lights"],
    capabilities: ["power", "brightness", "color"],
    state: { power: false, brightness: 60, color: "#ff8800" },
  },
  {
    id: "demo-lr-tv-1",
    name: "Living Room TV",
    room: "living room",
    type: "tv",
    groups: [],
    capabilities: ["power", "volume", "channel", "source"],
    state: { power: false, volume: 15, channel: 1, source: "hdmi1" },
  },
  {
    id: "demo-lr-plug-1",
    name: "Living Room Fan Plug",
    room: "living room",
    type: "plug",
    groups: [],
    capabilities: ["power"],
    state: { power: false },
  },

  // ── Kitchen ───────────────────────────────────────
  {
    id: "demo-kit-bulb-1",
    name: "Kitchen Light",
    room: "kitchen",
    type: "bulb",
    groups: ["kitchen lights", "downstairs lights"],
    capabilities: ["power", "brightness", "color_temp"],
    state: { power: false, brightness: 100, color_temp: "daylight" },
  },
  {
    id: "demo-kit-plug-1",
    name: "Kitchen Coffee Machine",
    room: "kitchen",
    type: "plug",
    groups: ["kitchen appliances"],
    capabilities: ["power"],
    state: { power: false },
  },
  {
    id: "demo-kit-sensor-1",
    name: "Kitchen Temperature Sensor",
    room: "kitchen",
    type: "sensor",
    groups: [],
    capabilities: ["temperature", "humidity"],
    state: { temperature: 22.5, humidity: 45 },
  },

  // ── Bathroom ──────────────────────────────────────
  {
    id: "demo-bath-bulb-1",
    name: "Bathroom Light",
    room: "bathroom",
    type: "bulb",
    groups: ["bathroom lights"],
    capabilities: ["power", "brightness"],
    state: { power: false, brightness: 100 },
  },
  {
    id: "demo-bath-fan-1",
    name: "Bathroom Exhaust Fan",
    room: "bathroom",
    type: "fan",
    groups: [],
    capabilities: ["power", "speed"],
    state: { power: false, speed: "medium" },
  },

  // ── Hallway ───────────────────────────────────────
  {
    id: "demo-hall-sensor-1",
    name: "Hallway Motion Sensor",
    room: "hallway",
    type: "sensor",
    groups: [],
    capabilities: ["motion", "luminance"],
    state: { motion: false, luminance: 120 },
  },

  // ── Garage ────────────────────────────────────────
  {
    id: "demo-garage-plug-1",
    name: "Garage Door Opener",
    room: "garage",
    type: "plug",
    groups: [],
    capabilities: ["power"],
    state: { power: false },
  },
];

// ── Color temp name → kelvin (for simulation logging) ──
const COLOR_TEMPS = {
  warm:       2700,
  soft:       3000,
  neutral:    3500,
  cool:       4000,
  daylight:   5000,
  bright:     6500,
};

async function initialize(registry, config) {
  for (const d of DEMO_DEVICES) {
    registry.register({ ...d, adapter: name, meta: { simulated: true } });
  }
  console.error(`[demo] registered ${DEMO_DEVICES.length} simulated devices`);
}

async function execute(device, command, params) {
  // simulate a tiny network delay
  await new Promise((r) => setTimeout(r, 20 + Math.random() * 30));

  switch (command) {
    case "turn_on": {
      device.state.power = true;
      return { power: true };
    }
    case "turn_off": {
      device.state.power = false;
      return { power: false };
    }
    case "set_brightness": {
      const b = clamp(params.brightness ?? 100, 0, 100);
      device.state.brightness = b;
      if (b > 0) device.state.power = true;
      return { brightness: b, power: device.state.power };
    }
    case "set_color": {
      device.state.color = params.color || "#ffffff";
      device.state.power = true;
      return { color: device.state.color, power: true };
    }
    case "set_color_temp": {
      const t = params.color_temp || "warm";
      device.state.color_temp = t;
      device.state.power = true;
      return { color_temp: t, kelvin: COLOR_TEMPS[t] || t, power: true };
    }
    case "set_temperature": {
      device.state.temperature = params.temperature ?? 24;
      return { temperature: device.state.temperature };
    }
    case "set_mode": {
      device.state.mode = params.mode || "cool";
      return { mode: device.state.mode };
    }
    case "set_fan_speed": {
      device.state.fan_speed = params.fan_speed || "auto";
      return { fan_speed: device.state.fan_speed };
    }
    case "set_speed": {
      device.state.speed = params.speed || "medium";
      return { speed: device.state.speed };
    }
    case "set_position": {
      device.state.position = clamp(params.position ?? 100, 0, 100);
      if (device.state.position > 0) device.state.power = true;
      return { position: device.state.position };
    }
    case "set_volume": {
      device.state.volume = clamp(params.volume ?? 15, 0, 100);
      return { volume: device.state.volume };
    }
    case "set_channel": {
      device.state.channel = params.channel ?? 1;
      return { channel: device.state.channel };
    }
    case "set_source": {
      device.state.source = params.source || "hdmi1";
      return { source: device.state.source };
    }
    case "get_state": {
      return { ...device.state };
    }
    default:
      throw new Error(`unsupported command: ${command}`);
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

module.exports = { name, initialize, execute };

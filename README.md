# 🏠 Smart House MCP Server

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=white)

> One interface to rule them all. Natural language in, vendor-specific action out.

Smart House is an [MCP (Model Context Protocol)](https://modelcontextprotocol.io/) server that gives any AI assistant full control over your smart home — regardless of what brands or protocols your devices use.

You say **"turn bedroom lights to warm white at 20%"**. The assistant figures out the intent, calls a standardized tool, and the server routes it to the right vendor SDK under the hood. You never think about WiZ vs Hue vs Tuya again.

```
you → assistant → MCP tool call → adapter → actual device
```

---

## 🧠 Why This Exists

Every smart home brand has its own API, its own SDK, its own protocol. Some use local UDP. Some use cloud REST. Some use MQTT. Some use a proprietary bridge. Some use jank you reverse-engineered at 2am.

This server sits in the middle. It exposes **one set of tools** that work across **all** of them. The adapter layer translates. Your assistant just calls `turn_on` and doesn't care what's behind it.

```
┌─────────────────────────────────────────────────────────────────┐
│                        MCP Server                               │
│                                                                 │
│  ┌───────────────┐   ┌────────────────┐   ┌────────────────┐   │
│  │    11 Tools    │   │    Device      │   │     Scene      │   │
│  │               │   │    Registry    │   │     Engine     │   │
│  │  list_devices  │   │               │   │               │   │
│  │  get_state     │   │  16+ devices   │   │  6 built-in   │   │
│  │  turn_on/off   │   │  canonical     │   │  + custom     │   │
│  │  set_brightness│   │  objects with  │   │  scenes       │   │
│  │  set_color     │   │  fuzzy resolve │   │               │   │
│  │  set_color_temp│   │               │   │               │   │
│  │  control_device│   │               │   │               │   │
│  │  run_scene     │   │               │   │               │   │
│  │  list_scenes   │   │               │   │               │   │
│  │  create_scene  │   │               │   │               │   │
│  └───────┬───────┘   └───────┬────────┘   └────────────────┘   │
│          │                   │                                   │
│  ┌───────▼───────────────────▼───────────────────────────────┐  │
│  │                   Adapter Manager                         │  │
│  │                                                           │  │
│  │  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌───────────┐  │  │
│  │  │ Demo │  │ WiZ  │  │ Hue  │  │ Tuya │  │   MQTT    │  │  │
│  │  │      │  │      │  │      │  │      │  │           │  │  │
│  │  │ sim  │  │ UDP  │  │ REST │  │Cloud │  │  Broker   │  │  │
│  │  └──────┘  └──────┘  └──────┘  └──────┘  └───────────┘  │  │
│  │                                                           │  │
│  │  ┌────────────────────────────────────────────────────┐   │  │
│  │  │              Home Assistant (REST API)             │   │  │
│  │  └────────────────────────────────────────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## ⚡ Quick Start

### 1. Install

```bash
cd Smart_House
npm install
```

### 2. Test (no hardware needed)

```bash
npm test
```

This runs 38 integration tests against the built-in demo adapter — 16 simulated devices across 6 rooms.

```
═══ Smart House MCP — Tests ═══

Device Registry:
  ✓ has devices (16)
  ✓ can get by id
  ✓ findByRoom bedroom
  ✓ findByType bulb
  ✓ findByGroup bedroom lights
  ...
  38 passed, 0 failed
```

### 3. Start the server

```bash
npm start
```

```
[smart-house] adapter loaded: demo
[demo] registered 16 simulated devices
[smart-house] 16 devices registered total
[smart-house] 6 scenes loaded
[smart-house] 11 tools registered
[smart-house] MCP server ready — waiting for connections
```

### 4. Connect to Claude Desktop

Add this to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "smart-house": {
      "command": "node",
      "args": ["F:/MK Solutions/MCPs/Smart_House/src/index.js"]
    }
  }
}
```

Restart Claude Desktop. Then just talk:

- *"Turn bedroom lights to warm white at 20%"*
- *"What's the temperature in the kitchen?"*
- *"Run movie night scene"*
- *"Turn off everything in the house"*
- *"Set living room to a nice sunset orange"*
- *"Open bedroom curtains halfway"*
- *"Create a scene called 'dinner party' that dims the kitchen and turns on the living room lights"*

---

## 🔧 MCP Tools Reference

### Device Control

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| **`list_devices`** | List all registered devices | `room?`, `type?`, `group?`, `adapter?` |
| **`get_state`** | Get current state of device(s) | `target` |
| **`turn_on`** | Turn on with optional settings | `target`, `brightness?`, `color?`, `color_temp?` |
| **`turn_off`** | Turn off device(s) | `target` |
| **`set_brightness`** | Set brightness 1–100% | `target`, `brightness` |
| **`set_color`** | Set hex color | `target`, `color` (e.g. `"#ff0000"`) |
| **`set_color_temp`** | Set color temperature | `target`, `color_temp` (warm/soft/neutral/cool/daylight/bright) |
| **`control_device`** | Generic command for any device | `target`, `command`, `params?` |

### Scene Management

| Tool | Description | Key Parameters |
|------|-------------|----------------|
| **`run_scene`** | Execute a named scene | `scene` |
| **`list_scenes`** | List all available scenes | — |
| **`create_scene`** | Create a new scene | `name`, `description?`, `actions[]` |

### `control_device` Commands

For devices that go beyond on/off/brightness:

| Command | For | Parameters |
|---------|-----|-----------|
| `set_temperature` | AC/Thermostat | `{ temperature: 22 }` |
| `set_mode` | AC | `{ mode: "cool" }` |
| `set_fan_speed` | AC | `{ fan_speed: "auto" }` |
| `set_speed` | Fan | `{ speed: "medium" }` |
| `set_position` | Curtains | `{ position: 80 }` (0=closed, 100=open) |
| `set_volume` | TV | `{ volume: 30 }` |
| `set_channel` | TV | `{ channel: 5 }` |
| `set_source` | TV | `{ source: "hdmi1" }` |

---

## 🎯 Target Resolution

Every tool that controls a device accepts a `target` string. The server resolves it using a layered fuzzy matcher:

| Priority | Method | Example |
|----------|--------|---------|
| 1 | **Exact ID** | `"demo-bed-bulb-1"` |
| 2 | **Exact name** | `"Bedroom Ceiling Light"` |
| 3 | **Group name** | `"bedroom lights"` → 2 bulbs |
| 4 | **Room + type** | `"bedroom bulbs"` → 2 bulbs, `"kitchen lights"` → 1 bulb |
| 5 | **Name substring** | `"ceiling"` → Bedroom Ceiling Light |

This means you can say `"bedroom lights"` and it resolves to every bulb in the bedroom. Or `"Kitchen Coffee Machine"` for a single device. The assistant doesn't need to know device IDs.

---

## 🔌 Adapters

### Demo — `src/adapters/demo.js`

**Status:** ✅ Works out of the box, no hardware needed.

Simulates 16 devices across 6 rooms with realistic state management. Every command updates in-memory state with a small random delay to simulate network latency.

**Enabled by default.**

---

### WiZ — `src/adapters/wiz.js`

**Protocol:** Local UDP, port 38899
**Supports:** Power, brightness, RGB color, color temperature

WiZ bulbs are controlled over your local network via JSON-over-UDP. The adapter can either auto-discover bulbs via broadcast or use an explicit device list.

```js
// src/config.js
wiz: {
  enabled: true,
  broadcast: "192.168.1.255",     // for auto-discovery
  timeout: 3000,                   // discovery timeout in ms
  devices: [                       // or list them explicitly
    {
      ip: "192.168.1.100",
      name: "Bedroom WiZ Bulb",
      room: "bedroom",
      mac: "AA:BB:CC:DD:EE:FF",   // optional
      groups: ["bedroom lights"]
    }
  ]
}
```

---

### Philips Hue — `src/adapters/hue.js`

**Protocol:** Local REST API via Hue Bridge
**Supports:** Power, brightness, CIE xy color, color temperature (mirek)

Connects to your Hue bridge on the local network. You need the bridge IP and an API username.

**Getting a Hue API username:**
1. Press the physical button on your Hue bridge
2. Within 30 seconds, run:
   ```bash
   curl -X POST http://<bridge-ip>/api -d '{"devicetype":"smart-house-mcp"}'
   ```
3. Copy the `username` from the response

```js
// src/config.js
hue: {
  enabled: true,
  bridgeIp: "192.168.1.50",
  username: "your-hue-api-username",
  roomMap: {                        // optional: map Hue light IDs to rooms
    "1": "bedroom",
    "2": "living room"
  },
  groupMap: {                       // optional: map Hue light IDs to groups
    "1": ["bedroom lights"],
    "2": ["living room lights"]
  }
}
```

---

### Tuya — `src/adapters/tuya.js`

**Protocol:** Tuya Open API v2.0 (cloud, HMAC-SHA256 auth)
**Supports:** Power, brightness, HSV color, color temperature

Controls Tuya/Smart Life devices through the cloud API. Requires a Tuya IoT Platform developer account.

**Getting Tuya credentials:**
1. Sign up at [iot.tuya.com](https://iot.tuya.com)
2. Create a Cloud Project
3. Link your Smart Life app account
4. Copy the Access ID (key) and Access Secret

```js
// src/config.js
tuya: {
  enabled: true,
  accessKey: "your-access-id",
  secretKey: "your-access-secret",
  region: "us",                     // us | eu | cn | in
  devices: [
    {
      id: "eb0f...",                // Tuya device ID
      name: "Smart Plug Kitchen",
      room: "kitchen",
      type: "plug",                 // bulb | plug | ac | curtain | fan
      groups: ["kitchen appliances"]
    }
  ]
}
```

---

### MQTT — `src/adapters/mqtt.js`

**Protocol:** MQTT (any broker — Mosquitto, EMQX, HiveMQ, etc.)
**Supports:** Anything — fully configurable per device
**Requires:** `npm install mqtt`

The most flexible adapter. Works with any MQTT-based device. Supports both simple string payloads (`"ON"`/`"OFF"`) and structured JSON mode.

```js
// src/config.js
mqtt: {
  enabled: true,
  brokerUrl: "mqtt://192.168.1.10:1883",
  username: "mqttuser",             // optional
  password: "mqttpass",             // optional
  devices: [
    {
      id: "mqtt-garage-light",
      name: "Garage Light",
      room: "garage",
      type: "bulb",
      capabilities: ["power", "brightness"],
      commandTopic: "home/garage/light/set",
      stateTopic: "home/garage/light/state",
      jsonMode: false,              // false = simple strings, true = JSON payloads
      payloadMap: {                 // custom payload strings (simple mode only)
        turn_on: "ON",
        turn_off: "OFF"
      }
    },
    {
      id: "mqtt-zigbee-bulb",
      name: "Zigbee Bulb",
      room: "office",
      type: "bulb",
      capabilities: ["power", "brightness", "color_temp"],
      commandTopic: "zigbee2mqtt/office_bulb/set",
      stateTopic: "zigbee2mqtt/office_bulb",
      jsonMode: true                // sends { "state": "ON", "brightness": 80 }
    }
  ]
}
```

---

### Home Assistant — `src/adapters/homeassistant.js`

**Protocol:** Home Assistant REST API
**Supports:** Lights, switches, fans, covers, climate, media players, sensors

The nuclear option. If HA already controls your devices, this adapter lets the MCP server talk through HA instead of directly to each brand. Supports auto-discovery of all entities or an explicit list.

**Getting a HA long-lived access token:**
1. Go to your HA instance → Profile → Security
2. Scroll to "Long-Lived Access Tokens"
3. Create one, copy it

```js
// src/config.js
homeassistant: {
  enabled: true,
  url: "http://homeassistant.local:8123",
  token: "eyJhbGciOiJI...",
  // Option A: auto-discover all entities (no entities array)
  // Option B: explicit list for better naming/grouping
  entities: [
    {
      entity_id: "light.bedroom_ceiling",
      name: "Bedroom Ceiling Light",
      room: "bedroom",
      type: "bulb",
      groups: ["bedroom lights"]
    },
    {
      entity_id: "climate.bedroom_ac",
      name: "Bedroom AC",
      room: "bedroom",
      type: "ac",
      groups: []
    }
  ]
}
```

---

## 🎬 Built-in Scenes

| Scene | What Happens |
|-------|-------------|
| **`goodnight`** | All lights off, bedroom AC → 22°C, curtains closed, TV off |
| **`morning`** | Curtains open, kitchen light → daylight 100%, coffee machine on, AC off |
| **`movie night`** | Living room → 10% warm, TV on HDMI1, other rooms off |
| **`focus`** | Bedroom → daylight 100%, TV off |
| **`romantic`** | Bedroom + living room → 10-15% warm, floor lamp → orange, others off |
| **`all off`** | Every single device in the house → off |

### Creating Custom Scenes

Via the `create_scene` tool (the assistant can do this conversationally):

```json
{
  "name": "dinner party",
  "description": "Warm ambiance for hosting",
  "actions": [
    { "target": "kitchen lights", "command": "set_brightness", "params": { "brightness": 70 } },
    { "target": "Kitchen Light", "command": "set_color_temp", "params": { "color_temp": "warm" } },
    { "target": "living room lights", "command": "set_brightness", "params": { "brightness": 40 } },
    { "target": "Living Room Main Light", "command": "set_color_temp", "params": { "color_temp": "soft" } },
    { "target": "Living Room TV", "command": "turn_off" }
  ]
}
```

---

## 🏗️ Demo Devices

The demo adapter ships with a full simulated house:

| Room | Device | Type | Capabilities |
|------|--------|------|-------------|
| **Bedroom** | Ceiling Light | bulb | power, brightness, color, color_temp |
| | Nightstand Lamp | bulb | power, brightness, color_temp |
| | Charger Plug | plug | power |
| | AC | ac | power, temperature, mode, fan_speed |
| | Curtains | curtain | power, position |
| **Living Room** | Main Light | bulb | power, brightness, color, color_temp |
| | Floor Lamp | bulb | power, brightness, color |
| | TV | tv | power, volume, channel, source |
| | Fan Plug | plug | power |
| **Kitchen** | Light | bulb | power, brightness, color_temp |
| | Coffee Machine | plug | power |
| | Temperature Sensor | sensor | temperature, humidity |
| **Bathroom** | Light | bulb | power, brightness |
| | Exhaust Fan | fan | power, speed |
| **Hallway** | Motion Sensor | sensor | motion, luminance |
| **Garage** | Door Opener | plug | power |

---

## 🧩 Adding a Custom Adapter

Every adapter is a simple module with three functions:

```js
// src/adapters/myvendor.js

module.exports = {
  name: "myvendor",

  /**
   * Called once at startup. Discover devices and register them.
   */
  async initialize(registry, config) {
    // Talk to your vendor's API, discover devices, then:
    registry.register({
      id: "myvendor-001",
      name: "Office Desk Lamp",
      room: "office",
      type: "bulb",
      adapter: "myvendor",
      groups: ["office lights"],
      capabilities: ["power", "brightness", "color"],
      state: { power: false, brightness: 100, color: "#ffffff" },
      meta: {
        // anything adapter-specific: IP, API key, device token, etc.
        ip: "192.168.1.200",
        deviceToken: "abc123"
      }
    });
  },

  /**
   * Called for every command. Route to real hardware.
   */
  async execute(device, command, params) {
    const ip = device.meta.ip;

    switch (command) {
      case "turn_on":
        await myVendorApi.setPower(ip, true);
        device.state.power = true;
        return { power: true };

      case "turn_off":
        await myVendorApi.setPower(ip, false);
        device.state.power = false;
        return { power: false };

      case "set_brightness":
        await myVendorApi.setBrightness(ip, params.brightness);
        device.state.brightness = params.brightness;
        device.state.power = true;
        return { brightness: params.brightness };

      case "set_color":
        await myVendorApi.setColor(ip, params.color);
        device.state.color = params.color;
        device.state.power = true;
        return { color: params.color };

      case "get_state":
        return { ...device.state };

      default:
        throw new Error(`unsupported: ${command}`);
    }
  },

  /**
   * Optional cleanup on shutdown.
   */
  async disconnect() {
    // close connections, etc.
  }
};
```

Then wire it in:

**1. Add to config (`src/config.js`):**
```js
myvendor: {
  enabled: true,
  // your config here
}
```

**2. Load in server (`src/index.js`):**
```js
const adapterModules = {
  // ... existing adapters
  myvendor: require("./adapters/myvendor"),
};
```

Done. The tool layer, scene engine, and target resolution all work automatically.

---

## 📂 Project Structure

```
Smart_House/
│
├── src/
│   ├── index.js                    # MCP server entry point — wires everything together
│   ├── config.js                   # Adapter configuration — enable/disable, set credentials
│   │
│   ├── core/
│   │   ├── device-registry.js      # Central device store, queries, fuzzy target resolution
│   │   ├── adapter-manager.js      # Loads adapters, routes commands to the right one
│   │   └── scene-engine.js         # Scene storage, batch execution
│   │
│   ├── adapters/
│   │   ├── demo.js                 # 16 simulated devices, 6 rooms (no hardware)
│   │   ├── wiz.js                  # WiZ bulbs — local UDP, port 38899
│   │   ├── hue.js                  # Philips Hue — local REST via bridge
│   │   ├── tuya.js                 # Tuya/Smart Life — cloud API v2.0
│   │   ├── mqtt.js                 # Generic MQTT — any broker, any device
│   │   └── homeassistant.js        # Home Assistant — REST API, auto-discovery
│   │
│   ├── tools/
│   │   └── tools.js                # 11 MCP tool definitions with Zod schemas
│   │
│   └── devices/
│       └── default-scenes.js       # 6 pre-built scenes
│
├── tests/
│   └── run.js                      # 38 integration tests (runs against demo adapter)
│
├── package.json
└── README.md
```

---

## 🧪 Running Tests

```bash
npm test
```

Tests exercise the full pipeline without MCP transport — registry, resolution, all 11 tools, scene execution, and error handling. No hardware or network required.

---

## 🔑 Color Temperature Reference

| Name | Kelvin | Vibe |
|------|--------|------|
| `warm` | 2700K | Cozy, candlelight |
| `soft` | 3000K | Relaxed, warm white |
| `neutral` | 3500K | Natural, balanced |
| `cool` | 4000K | Alert, clean |
| `daylight` | 5000K | Bright, productive |
| `bright` | 6500K | Blue-white, clinical |

---

## 📋 Device Canonical Shape

Every device in the registry follows this shape, regardless of which adapter registered it:

```js
{
  id:           "demo-bed-bulb-1",              // unique identifier
  name:         "Bedroom Ceiling Light",        // human-friendly name
  room:         "bedroom",                      // room assignment
  type:         "bulb",                         // bulb|plug|ac|tv|curtain|sensor|fan|switch|thermostat
  adapter:      "demo",                         // which adapter owns this device
  groups:       ["bedroom lights"],             // arbitrary grouping tags
  capabilities: ["power","brightness","color","color_temp"],  // what it can do
  state: {                                      // current known state
    power: false,
    brightness: 100,
    color: "#ffffff",
    color_temp: "daylight"
  },
  meta: {                                       // adapter-specific data
    simulated: true                             // (ip, mac, entity_id, topic, etc.)
  }
}
```

---

## 📝 License

ISC

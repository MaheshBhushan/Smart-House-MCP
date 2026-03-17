/**
 * MQTT Adapter — controls devices via an MQTT broker.
 *
 * Config:
 *   {
 *     brokerUrl: "mqtt://192.168.1.x:1883",
 *     username: "...",
 *     password: "...",
 *     devices: [
 *       {
 *         id: "mqtt-kitchen-light",
 *         name: "Kitchen Light",
 *         room: "kitchen",
 *         type: "bulb",
 *         groups: [],
 *         commandTopic: "home/kitchen/light/set",
 *         stateTopic: "home/kitchen/light/state",
 *         payloadMap: { turn_on: "ON", turn_off: "OFF" }
 *       }
 *     ]
 *   }
 *
 * In production, install `mqtt` package: npm install mqtt
 */

const name = "mqtt";

let client = null;

async function initialize(registry, config = {}) {
  if (!config.brokerUrl) {
    console.error(`[mqtt] skipped — missing brokerUrl in config`);
    return;
  }

  let mqtt;
  try {
    mqtt = require("mqtt");
  } catch {
    console.error(`[mqtt] skipped — 'mqtt' package not installed. Run: npm install mqtt`);
    return;
  }

  client = mqtt.connect(config.brokerUrl, {
    username: config.username,
    password: config.password,
  });

  await new Promise((resolve, reject) => {
    client.on("connect", resolve);
    client.on("error", reject);
    setTimeout(() => reject(new Error("MQTT connect timeout")), 5000);
  });

  console.error(`[mqtt] connected to ${config.brokerUrl}`);

  // Register devices and subscribe to state topics
  if (config.devices) {
    for (const d of config.devices) {
      registry.register({
        id: d.id,
        name: d.name || d.id,
        room: d.room || "unknown",
        type: d.type || "plug",
        adapter: name,
        groups: d.groups || [],
        capabilities: d.capabilities || ["power"],
        state: { power: false },
        meta: {
          commandTopic: d.commandTopic,
          stateTopic: d.stateTopic,
          payloadMap: d.payloadMap || {},
          jsonMode: d.jsonMode || false,
        },
      });

      if (d.stateTopic) {
        client.subscribe(d.stateTopic);
      }
    }

    // Listen for state updates
    client.on("message", (topic, message) => {
      const devices = registry.getAll().filter((d) => d.meta?.stateTopic === topic);
      for (const dev of devices) {
        try {
          const payload = message.toString();
          if (dev.meta.jsonMode) {
            const state = JSON.parse(payload);
            registry.updateState(dev.id, state);
          } else {
            const isOn = ["on", "1", "true"].includes(payload.toLowerCase());
            registry.updateState(dev.id, { power: isOn });
          }
        } catch {}
      }
    });

    console.error(`[mqtt] registered ${config.devices.length} devices`);
  }
}

async function execute(device, command, params) {
  if (!client || !client.connected) throw new Error("MQTT not connected");

  const topic = device.meta?.commandTopic;
  if (!topic) throw new Error("MQTT device missing commandTopic");

  const payloadMap = device.meta?.payloadMap || {};
  const jsonMode = device.meta?.jsonMode || false;

  let payload;

  if (jsonMode) {
    // JSON mode: send structured payload
    switch (command) {
      case "turn_on":
        payload = JSON.stringify({ state: "ON", ...params });
        device.state.power = true;
        break;
      case "turn_off":
        payload = JSON.stringify({ state: "OFF" });
        device.state.power = false;
        break;
      case "set_brightness":
        payload = JSON.stringify({ state: "ON", brightness: params.brightness });
        device.state.brightness = params.brightness;
        device.state.power = true;
        break;
      case "set_color":
        payload = JSON.stringify({ state: "ON", color: params.color });
        device.state.color = params.color;
        device.state.power = true;
        break;
      case "set_color_temp":
        payload = JSON.stringify({ state: "ON", color_temp: params.color_temp });
        device.state.color_temp = params.color_temp;
        device.state.power = true;
        break;
      case "get_state":
        return { ...device.state };
      default:
        payload = JSON.stringify({ command, ...params });
    }
  } else {
    // Simple string mode
    switch (command) {
      case "turn_on":
        payload = payloadMap.turn_on || "ON";
        device.state.power = true;
        break;
      case "turn_off":
        payload = payloadMap.turn_off || "OFF";
        device.state.power = false;
        break;
      case "set_brightness":
        payload = String(params.brightness ?? 100);
        device.state.brightness = params.brightness;
        break;
      case "get_state":
        return { ...device.state };
      default:
        payload = payloadMap[command] || command;
    }
  }

  await new Promise((resolve, reject) => {
    client.publish(topic, payload, { qos: 1 }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  return { published: topic, payload };
}

async function disconnect() {
  if (client) {
    await new Promise((resolve) => client.end(false, resolve));
  }
}

module.exports = { name, initialize, execute, disconnect };

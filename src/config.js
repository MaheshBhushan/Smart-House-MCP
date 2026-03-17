/**
 * Smart House MCP Server configuration.
 *
 * Edit this file to enable real adapters.
 * By default, only the demo adapter is active.
 */

module.exports = {
  // Which adapters to load. Set enabled: true to activate.
  adapters: {
    demo: {
      enabled: true,
    },

    wiz: {
      enabled: false,
      // broadcast: "192.168.1.255",
      // port: 38899,
      // timeout: 3000,
      // devices: [
      //   { ip: "192.168.1.100", name: "Bedroom WiZ Bulb", room: "bedroom", groups: ["bedroom lights"] },
      //   { ip: "192.168.1.101", name: "Kitchen WiZ Bulb", room: "kitchen", groups: ["kitchen lights"] },
      // ],
    },

    hue: {
      enabled: false,
      // bridgeIp: "192.168.1.50",
      // username: "your-hue-api-key",
      // roomMap: { "1": "bedroom", "2": "living room" },
      // groupMap: { "1": ["bedroom lights"], "2": ["living room lights"] },
    },

    tuya: {
      enabled: false,
      // accessKey: "your-tuya-access-key",
      // secretKey: "your-tuya-secret-key",
      // region: "us",
      // devices: [
      //   { id: "tuya-device-id-1", name: "Smart Plug", room: "kitchen", type: "plug" },
      // ],
    },

    mqtt: {
      enabled: false,
      // brokerUrl: "mqtt://192.168.1.x:1883",
      // username: "",
      // password: "",
      // devices: [
      //   {
      //     id: "mqtt-garage-light",
      //     name: "Garage Light",
      //     room: "garage",
      //     type: "bulb",
      //     commandTopic: "home/garage/light/set",
      //     stateTopic: "home/garage/light/state",
      //     jsonMode: false,
      //     payloadMap: { turn_on: "ON", turn_off: "OFF" },
      //   },
      // ],
    },

    homeassistant: {
      enabled: false,
      // url: "http://homeassistant.local:8123",
      // token: "your-long-lived-access-token",
      // entities: [
      //   { entity_id: "light.bedroom", name: "Bedroom Light", room: "bedroom", type: "bulb", groups: ["bedroom lights"] },
      // ],
      // roomMap: {},
      // groupMap: {},
    },
  },
};

/**
 * Default scenes — pre-built automations.
 */

const DEFAULT_SCENES = [
  {
    id: "scene-goodnight",
    name: "goodnight",
    description: "Turn off all lights, set bedroom AC to 22°C, close curtains.",
    actions: [
      { target: "bedroom lights", command: "turn_off" },
      { target: "living room lights", command: "turn_off" },
      { target: "kitchen lights", command: "turn_off" },
      { target: "bathroom lights", command: "turn_off" },
      { target: "Bedroom AC", command: "turn_on" },
      { target: "Bedroom AC", command: "set_temperature", params: { temperature: 22 } },
      { target: "Bedroom Curtains", command: "set_position", params: { position: 0 } },
      { target: "Living Room TV", command: "turn_off" },
    ],
  },
  {
    id: "scene-morning",
    name: "morning",
    description: "Open curtains, turn on kitchen light to daylight, start coffee machine.",
    actions: [
      { target: "Bedroom Curtains", command: "set_position", params: { position: 100 } },
      { target: "kitchen lights", command: "turn_on" },
      { target: "Kitchen Light", command: "set_color_temp", params: { color_temp: "daylight" } },
      { target: "Kitchen Light", command: "set_brightness", params: { brightness: 100 } },
      { target: "Kitchen Coffee Machine", command: "turn_on" },
      { target: "Bedroom AC", command: "turn_off" },
    ],
  },
  {
    id: "scene-movie-night",
    name: "movie night",
    description: "Dim living room lights to 10% warm, turn on TV, turn off other lights.",
    actions: [
      { target: "living room lights", command: "set_brightness", params: { brightness: 10 } },
      { target: "Living Room Main Light", command: "set_color_temp", params: { color_temp: "warm" } },
      { target: "Living Room TV", command: "turn_on" },
      { target: "Living Room TV", command: "set_source", params: { source: "hdmi1" } },
      { target: "kitchen lights", command: "turn_off" },
      { target: "bedroom lights", command: "turn_off" },
    ],
  },
  {
    id: "scene-focus",
    name: "focus",
    description: "Bright daylight everywhere, turn off TV and distractions.",
    actions: [
      { target: "bedroom lights", command: "turn_on" },
      { target: "Bedroom Ceiling Light", command: "set_color_temp", params: { color_temp: "daylight" } },
      { target: "Bedroom Ceiling Light", command: "set_brightness", params: { brightness: 100 } },
      { target: "Living Room TV", command: "turn_off" },
    ],
  },
  {
    id: "scene-all-off",
    name: "all off",
    description: "Turn off every single device in the house.",
    actions: [
      { target: "bedroom lights", command: "turn_off" },
      { target: "living room lights", command: "turn_off" },
      { target: "kitchen lights", command: "turn_off" },
      { target: "bathroom lights", command: "turn_off" },
      { target: "Living Room TV", command: "turn_off" },
      { target: "Bedroom AC", command: "turn_off" },
      { target: "Kitchen Coffee Machine", command: "turn_off" },
      { target: "Bathroom Exhaust Fan", command: "turn_off" },
      { target: "Bedroom Charger Plug", command: "turn_off" },
      { target: "Living Room Fan Plug", command: "turn_off" },
      { target: "Garage Door Opener", command: "turn_off" },
    ],
  },
  {
    id: "scene-romantic",
    name: "romantic",
    description: "Warm dim lights in bedroom and living room.",
    actions: [
      { target: "bedroom lights", command: "set_brightness", params: { brightness: 15 } },
      { target: "Bedroom Ceiling Light", command: "set_color_temp", params: { color_temp: "warm" } },
      { target: "Bedroom Nightstand Lamp", command: "set_color_temp", params: { color_temp: "warm" } },
      { target: "living room lights", command: "set_brightness", params: { brightness: 10 } },
      { target: "Living Room Main Light", command: "set_color_temp", params: { color_temp: "warm" } },
      { target: "Living Room Floor Lamp", command: "set_color", params: { color: "#ff4400" } },
      { target: "kitchen lights", command: "turn_off" },
      { target: "bathroom lights", command: "turn_off" },
    ],
  },
];

module.exports = { DEFAULT_SCENES };

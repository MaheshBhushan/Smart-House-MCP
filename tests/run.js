/**
 * Quick integration test — runs without MCP transport.
 * Exercises the core pipeline: registry → adapters → tools.
 */

const { DeviceRegistry } = require("../src/core/device-registry");
const { AdapterManager } = require("../src/core/adapter-manager");
const { SceneEngine } = require("../src/core/scene-engine");
const { createTools } = require("../src/tools/tools");
const { DEFAULT_SCENES } = require("../src/devices/default-scenes");
const demoAdapter = require("../src/adapters/demo");

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${msg}`);
  } else {
    failed++;
    console.log(`  ✗ ${msg}`);
  }
}

async function run() {
  console.log("\n═══ Smart House MCP — Tests ═══\n");

  // ── Setup ─────────────────────────────────────────
  const registry = new DeviceRegistry();
  const adapterManager = new AdapterManager(registry);
  const sceneEngine = new SceneEngine(registry, adapterManager);

  adapterManager.registerAdapter(demoAdapter);
  await adapterManager.initializeAll({ demo: {} });

  for (const scene of DEFAULT_SCENES) {
    sceneEngine.register(scene);
  }

  const tools = createTools(registry, adapterManager, sceneEngine);
  const toolMap = {};
  for (const t of tools) toolMap[t.name] = t.handler;

  // ── Test: Device Registry ─────────────────────────
  console.log("Device Registry:");
  assert(registry.getAll().length > 0, `has devices (${registry.getAll().length})`);
  assert(registry.get("demo-bed-bulb-1") !== null, "can get by id");
  assert(registry.findByRoom("bedroom").length >= 4, "findByRoom bedroom");
  assert(registry.findByType("bulb").length >= 5, "findByType bulb");
  assert(registry.findByGroup("bedroom lights").length === 2, "findByGroup bedroom lights");

  console.log("\nDevice Resolution:");
  assert(registry.resolve("demo-bed-bulb-1").length === 1, "resolve by id");
  assert(registry.resolve("Bedroom Ceiling Light").length === 1, "resolve by exact name");
  assert(registry.resolve("bedroom lights").length === 2, "resolve by group");
  assert(registry.resolve("bedroom bulbs").length >= 2, "resolve 'bedroom bulbs' → room+type");
  assert(registry.resolve("kitchen lights").length >= 1, "resolve 'kitchen lights'");
  assert(registry.resolve("nonexistent").length === 0, "resolve nonexistent → empty");

  // ── Test: list_devices ────────────────────────────
  console.log("\nTool — list_devices:");
  let result = await toolMap.list_devices({});
  let data = JSON.parse(result.content[0].text);
  assert(data.count > 0, `lists all devices (${data.count})`);

  result = await toolMap.list_devices({ room: "bedroom" });
  data = JSON.parse(result.content[0].text);
  assert(data.count >= 4, `filter by room=bedroom (${data.count})`);

  result = await toolMap.list_devices({ type: "sensor" });
  data = JSON.parse(result.content[0].text);
  assert(data.count >= 2, `filter by type=sensor (${data.count})`);

  // ── Test: get_state ───────────────────────────────
  console.log("\nTool — get_state:");
  result = await toolMap.get_state({ target: "Bedroom Ceiling Light" });
  data = JSON.parse(result.content[0].text);
  assert(data.length === 1, "gets single device state");
  assert(data[0].state.power === false, "initial power is off");

  // ── Test: turn_on ─────────────────────────────────
  console.log("\nTool — turn_on:");
  result = await toolMap.turn_on({ target: "bedroom lights", brightness: 20, color_temp: "warm" });
  data = JSON.parse(result.content[0].text);
  assert(data.length > 0, `turned on bedroom lights (${data.length} actions)`);

  // Verify state changed
  result = await toolMap.get_state({ target: "Bedroom Ceiling Light" });
  data = JSON.parse(result.content[0].text);
  assert(data[0].state.power === true, "bedroom ceiling light is now on");
  assert(data[0].state.brightness === 20, "brightness set to 20");
  assert(data[0].state.color_temp === "warm", "color_temp set to warm");

  // ── Test: turn_off ────────────────────────────────
  console.log("\nTool — turn_off:");
  result = await toolMap.turn_off({ target: "bedroom lights" });
  data = JSON.parse(result.content[0].text);
  assert(data.length === 2, "turned off 2 bedroom lights");

  result = await toolMap.get_state({ target: "Bedroom Ceiling Light" });
  data = JSON.parse(result.content[0].text);
  assert(data[0].state.power === false, "bedroom ceiling light is now off");

  // ── Test: set_brightness ──────────────────────────
  console.log("\nTool — set_brightness:");
  result = await toolMap.set_brightness({ target: "Kitchen Light", brightness: 75 });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === true, "set kitchen light brightness");

  // ── Test: set_color ───────────────────────────────
  console.log("\nTool — set_color:");
  result = await toolMap.set_color({ target: "Living Room Floor Lamp", color: "#ff0000" });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === true, "set color to red");

  // ── Test: set_color_temp ──────────────────────────
  console.log("\nTool — set_color_temp:");
  result = await toolMap.set_color_temp({ target: "bedroom lights", color_temp: "daylight" });
  data = JSON.parse(result.content[0].text);
  // One bulb supports color_temp, one doesn't (nightstand does support it too)
  const supported = data.filter((d) => d.success);
  assert(supported.length >= 1, `set color_temp on supported devices (${supported.length})`);

  // ── Test: control_device (generic) ────────────────
  console.log("\nTool — control_device:");
  result = await toolMap.control_device({ target: "Bedroom AC", command: "turn_on", params: {} });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === true, "turned on AC via control_device");

  result = await toolMap.control_device({ target: "Bedroom AC", command: "set_temperature", params: { temperature: 22 } });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === true, "set AC temperature to 22");

  result = await toolMap.control_device({ target: "Living Room TV", command: "set_volume", params: { volume: 30 } });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === true, "set TV volume");

  result = await toolMap.control_device({ target: "Bedroom Curtains", command: "set_position", params: { position: 80 } });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === true, "set curtain position");

  // ── Test: Scenes ──────────────────────────────────
  console.log("\nTool — list_scenes:");
  result = await toolMap.list_scenes({});
  data = JSON.parse(result.content[0].text);
  assert(data.count === DEFAULT_SCENES.length, `lists ${data.count} scenes`);

  console.log("\nTool — run_scene:");
  result = await toolMap.run_scene({ scene: "movie night" });
  data = JSON.parse(result.content[0].text);
  assert(data.success === true, "ran movie night scene");
  assert(data.results.length > 0, `executed ${data.results.length} actions`);

  result = await toolMap.run_scene({ scene: "goodnight" });
  data = JSON.parse(result.content[0].text);
  assert(data.success === true, "ran goodnight scene");

  // ── Test: create_scene ────────────────────────────
  console.log("\nTool — create_scene:");
  result = await toolMap.create_scene({
    name: "test scene",
    description: "A test scene",
    actions: [
      { target: "bedroom lights", command: "turn_on" },
      { target: "bedroom lights", command: "set_brightness", params: { brightness: 50 } },
    ],
  });
  data = JSON.parse(result.content[0].text);
  assert(data.created === true, "created custom scene");

  result = await toolMap.run_scene({ scene: "test scene" });
  data = JSON.parse(result.content[0].text);
  assert(data.success === true, "ran custom scene");

  // ── Test: Error cases ─────────────────────────────
  console.log("\nError handling:");
  result = await toolMap.get_state({ target: "nonexistent device xyz" });
  data = JSON.parse(result.content[0].text);
  assert(data.error !== undefined, "returns error for nonexistent device");

  result = await toolMap.set_brightness({ target: "Bedroom Charger Plug", brightness: 50 });
  data = JSON.parse(result.content[0].text);
  assert(data[0].success === false, "rejects brightness on plug (no capability)");

  result = await toolMap.run_scene({ scene: "nonexistent scene" });
  data = JSON.parse(result.content[0].text);
  assert(data.success === false, "returns error for nonexistent scene");

  // ── Summary ───────────────────────────────────────
  console.log(`\n═══════════════════════════════`);
  console.log(`  ${passed} passed, ${failed} failed`);
  console.log(`═══════════════════════════════\n`);

  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});

/**
 * Smart House MCP Server
 *
 * The universal smart home control layer.
 * natural language in → standardized command in the middle → vendor-specific action at the end.
 */

const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { z } = require("zod");

const { DeviceRegistry } = require("./core/device-registry");
const { AdapterManager } = require("./core/adapter-manager");
const { SceneEngine } = require("./core/scene-engine");
const { createTools } = require("./tools/tools");
const { DEFAULT_SCENES } = require("./devices/default-scenes");
const config = require("./config");

async function main() {
  // ── 1. Create core systems ────────────────────────
  const registry = new DeviceRegistry();
  const adapterManager = new AdapterManager(registry);
  const sceneEngine = new SceneEngine(registry, adapterManager);

  // ── 2. Load adapters based on config ──────────────
  const adapterModules = {
    demo: require("./adapters/demo"),
    wiz: require("./adapters/wiz"),
    hue: require("./adapters/hue"),
    tuya: require("./adapters/tuya"),
    mqtt: require("./adapters/mqtt"),
    homeassistant: require("./adapters/homeassistant"),
  };

  const adapterConfigs = {};
  for (const [name, cfg] of Object.entries(config.adapters || {})) {
    if (cfg.enabled && adapterModules[name]) {
      adapterManager.registerAdapter(adapterModules[name]);
      adapterConfigs[name] = cfg;
      console.error(`[smart-house] adapter loaded: ${name}`);
    }
  }

  // Initialize all enabled adapters (discover devices, connect, etc.)
  await adapterManager.initializeAll(adapterConfigs);
  console.error(`[smart-house] ${registry.getAll().length} devices registered total`);

  // ── 3. Load default scenes ────────────────────────
  for (const scene of DEFAULT_SCENES) {
    sceneEngine.register(scene);
  }
  console.error(`[smart-house] ${sceneEngine.getAll().length} scenes loaded`);

  // ── 4. Create MCP server ──────────────────────────
  const server = new McpServer({
    name: "smart-house",
    version: "1.0.0",
    description: "Universal smart home control — turn lights on, set scenes, control any device through one interface.",
  });

  // ── 5. Register all tools ─────────────────────────
  const tools = createTools(registry, adapterManager, sceneEngine);
  for (const tool of tools) {
    server.tool(tool.name, tool.description, tool.schema, tool.handler);
  }

  console.error(`[smart-house] ${tools.length} tools registered`);
  console.error(`[smart-house] MCP server ready — waiting for connections`);

  // ── 6. Start stdio transport ──────────────────────
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // ── Cleanup on exit ───────────────────────────────
  process.on("SIGINT", async () => {
    await adapterManager.disconnectAll();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await adapterManager.disconnectAll();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("[smart-house] fatal:", err);
  process.exit(1);
});

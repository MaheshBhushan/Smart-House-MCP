/**
 * MCP Tool definitions for Smart House.
 * Each tool is { name, description, schema, handler }.
 */

const { z } = require("zod");

function createTools(registry, adapterManager, sceneEngine) {
  return [
    // ── list_devices ────────────────────────────────
    {
      name: "list_devices",
      description:
        "List all smart home devices. Optionally filter by room, type, group, or adapter.",
      schema: {
        room: z
          .string()
          .optional()
          .describe("Filter by room name (e.g. 'bedroom', 'kitchen')"),
        type: z
          .string()
          .optional()
          .describe(
            "Filter by device type (bulb, plug, ac, tv, curtain, sensor, fan, switch, thermostat)"
          ),
        group: z
          .string()
          .optional()
          .describe("Filter by group name (e.g. 'bedroom lights')"),
        adapter: z
          .string()
          .optional()
          .describe("Filter by adapter (demo, wiz, hue, tuya, mqtt, homeassistant)"),
      },
      handler: async (params) => {
        let devices = registry.getAll();
        if (params.room) devices = devices.filter((d) => d.room?.toLowerCase() === params.room.toLowerCase());
        if (params.type) devices = devices.filter((d) => d.type?.toLowerCase() === params.type.toLowerCase());
        if (params.group) devices = devices.filter((d) => d.groups?.some((g) => g.toLowerCase() === params.group.toLowerCase()));
        if (params.adapter) devices = devices.filter((d) => d.adapter?.toLowerCase() === params.adapter.toLowerCase());

        const summary = devices.map((d) => ({
          id: d.id,
          name: d.name,
          room: d.room,
          type: d.type,
          adapter: d.adapter,
          groups: d.groups,
          capabilities: d.capabilities,
          power: d.state?.power,
        }));

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ count: summary.length, devices: summary }, null, 2),
            },
          ],
        };
      },
    },

    // ── get_state ───────────────────────────────────
    {
      name: "get_state",
      description:
        "Get the current state of a device or group of devices. Accepts device id, name, room+type, or group name.",
      schema: {
        target: z
          .string()
          .describe(
            "Device identifier — id, name, group, or 'room type' (e.g. 'bedroom lights', 'Kitchen Light')"
          ),
      },
      handler: async (params) => {
        const devices = registry.resolve(params.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${params.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          const r = await adapterManager.execute(dev.id, "get_state", {});
          results.push({ id: dev.id, name: dev.name, room: dev.room, type: dev.type, state: r.result || dev.state });
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── turn_on ─────────────────────────────────────
    {
      name: "turn_on",
      description:
        "Turn on a device or group of devices. Optionally set brightness, color, and color_temp in the same command.",
      schema: {
        target: z.string().describe("Device/group identifier"),
        brightness: z.number().min(1).max(100).optional().describe("Brightness 1-100"),
        color: z.string().optional().describe("Hex color (e.g. '#ff8800')"),
        color_temp: z
          .string()
          .optional()
          .describe("Color temperature: warm, soft, neutral, cool, daylight, bright"),
      },
      handler: async (params) => {
        const devices = registry.resolve(params.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${params.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          // Turn on first
          let r = await adapterManager.execute(dev.id, "turn_on", {});
          results.push({ device: dev.name, action: "turn_on", ...r });

          // Apply optional params
          if (params.brightness !== undefined) {
            r = await adapterManager.execute(dev.id, "set_brightness", { brightness: params.brightness });
            results.push({ device: dev.name, action: "set_brightness", ...r });
          }
          if (params.color) {
            r = await adapterManager.execute(dev.id, "set_color", { color: params.color });
            results.push({ device: dev.name, action: "set_color", ...r });
          }
          if (params.color_temp) {
            r = await adapterManager.execute(dev.id, "set_color_temp", { color_temp: params.color_temp });
            results.push({ device: dev.name, action: "set_color_temp", ...r });
          }
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── turn_off ────────────────────────────────────
    {
      name: "turn_off",
      description: "Turn off a device or group of devices.",
      schema: {
        target: z.string().describe("Device/group identifier"),
      },
      handler: async (params) => {
        const devices = registry.resolve(params.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${params.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          const r = await adapterManager.execute(dev.id, "turn_off", {});
          results.push({ device: dev.name, ...r });
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── set_brightness ──────────────────────────────
    {
      name: "set_brightness",
      description: "Set the brightness of a device or group (1-100). Turns device on automatically.",
      schema: {
        target: z.string().describe("Device/group identifier"),
        brightness: z.number().min(1).max(100).describe("Brightness percentage 1-100"),
      },
      handler: async (params) => {
        const devices = registry.resolve(params.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${params.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          if (!dev.capabilities.includes("brightness")) {
            results.push({ device: dev.name, success: false, error: "device does not support brightness" });
            continue;
          }
          const r = await adapterManager.execute(dev.id, "set_brightness", { brightness: params.brightness });
          results.push({ device: dev.name, ...r });
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── set_color ───────────────────────────────────
    {
      name: "set_color",
      description: "Set the color of a device or group using a hex color code. Turns device on automatically.",
      schema: {
        target: z.string().describe("Device/group identifier"),
        color: z.string().describe("Hex color code (e.g. '#ff0000' for red, '#00ff00' for green)"),
      },
      handler: async (params) => {
        const devices = registry.resolve(params.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${params.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          if (!dev.capabilities.includes("color")) {
            results.push({ device: dev.name, success: false, error: "device does not support color" });
            continue;
          }
          const r = await adapterManager.execute(dev.id, "set_color", { color: params.color });
          results.push({ device: dev.name, ...r });
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── set_color_temp ──────────────────────────────
    {
      name: "set_color_temp",
      description:
        "Set the color temperature of a device or group. Options: warm, soft, neutral, cool, daylight, bright. Turns device on automatically.",
      schema: {
        target: z.string().describe("Device/group identifier"),
        color_temp: z
          .string()
          .describe("Color temperature: warm (2700K), soft (3000K), neutral (3500K), cool (4000K), daylight (5000K), bright (6500K)"),
      },
      handler: async (params) => {
        const devices = registry.resolve(params.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${params.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          if (!dev.capabilities.includes("color_temp")) {
            results.push({ device: dev.name, success: false, error: "device does not support color_temp" });
            continue;
          }
          const r = await adapterManager.execute(dev.id, "set_color_temp", { color_temp: params.color_temp });
          results.push({ device: dev.name, ...r });
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── control_device ──────────────────────────────
    {
      name: "control_device",
      description:
        "Generic device control — send any command with arbitrary params. Use for AC (set_temperature, set_mode), TV (set_volume, set_channel, set_source), curtains (set_position), fans (set_speed), etc.",
      schema: {
        target: z.string().describe("Device/group identifier"),
        command: z
          .string()
          .describe(
            "Command name: set_temperature, set_mode, set_fan_speed, set_speed, set_position, set_volume, set_channel, set_source"
          ),
        params: z
          .record(z.any())
          .optional()
          .describe("Command parameters as key-value pairs"),
      },
      handler: async (toolParams) => {
        const devices = registry.resolve(toolParams.target);
        if (!devices.length) {
          return { content: [{ type: "text", text: JSON.stringify({ error: `No devices found matching '${toolParams.target}'` }) }] };
        }

        const results = [];
        for (const dev of devices) {
          const r = await adapterManager.execute(dev.id, toolParams.command, toolParams.params || {});
          results.push({ device: dev.name, ...r });
        }

        return { content: [{ type: "text", text: JSON.stringify(results, null, 2) }] };
      },
    },

    // ── run_scene ───────────────────────────────────
    {
      name: "run_scene",
      description: "Run a predefined scene (e.g. 'movie night', 'goodnight', 'morning').",
      schema: {
        scene: z.string().describe("Scene name or id"),
      },
      handler: async (params) => {
        const result = await sceneEngine.run(params.scene);
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      },
    },

    // ── list_scenes ─────────────────────────────────
    {
      name: "list_scenes",
      description: "List all available scenes.",
      schema: {},
      handler: async () => {
        const scenes = sceneEngine.getAll().map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          actions: s.actions?.length || 0,
        }));
        return { content: [{ type: "text", text: JSON.stringify({ count: scenes.length, scenes }, null, 2) }] };
      },
    },

    // ── create_scene ────────────────────────────────
    {
      name: "create_scene",
      description: "Create a new scene with a list of actions.",
      schema: {
        name: z.string().describe("Scene name"),
        description: z.string().optional().describe("Scene description"),
        actions: z
          .array(
            z.object({
              target: z.string().describe("Device/group target"),
              command: z.string().describe("Command to execute"),
              params: z.record(z.any()).optional().describe("Command parameters"),
            })
          )
          .describe("List of actions to execute"),
      },
      handler: async (params) => {
        const { v4: uuid } = require("uuid");
        const scene = {
          id: uuid(),
          name: params.name,
          description: params.description || "",
          actions: params.actions,
        };
        sceneEngine.register(scene);
        return { content: [{ type: "text", text: JSON.stringify({ created: true, scene }, null, 2) }] };
      },
    },
  ];
}

module.exports = { createTools };

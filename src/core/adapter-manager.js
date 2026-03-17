/**
 * AdapterManager — loads and coordinates adapters.
 *
 * Each adapter must export:
 *   name        : string
 *   initialize  : async (registry, config) => void   // discover & register devices
 *   execute     : async (device, command, params) => result
 *   disconnect? : async () => void
 */

class AdapterManager {
  constructor(registry) {
    /** @type {import('./device-registry').DeviceRegistry} */
    this.registry = registry;
    /** @type {Map<string, object>} name → adapter module */
    this.adapters = new Map();
  }

  registerAdapter(adapter) {
    if (!adapter.name) throw new Error("adapter must have a name");
    if (!adapter.execute) throw new Error("adapter must have execute()");
    this.adapters.set(adapter.name.toLowerCase(), adapter);
  }

  getAdapter(name) {
    return this.adapters.get(name.toLowerCase()) || null;
  }

  async initializeAll(configs = {}) {
    for (const [name, adapter] of this.adapters) {
      const cfg = configs[name] || {};
      if (adapter.initialize) {
        await adapter.initialize(this.registry, cfg);
      }
    }
  }

  /**
   * Execute a command against a device, routing to its adapter.
   * Returns { success, device, result? , error? }
   */
  async execute(deviceId, command, params = {}) {
    const device = this.registry.get(deviceId);
    if (!device) {
      return { success: false, error: `device not found: ${deviceId}` };
    }

    const adapter = this.getAdapter(device.adapter);
    if (!adapter) {
      return {
        success: false,
        error: `no adapter loaded for: ${device.adapter}`,
      };
    }

    try {
      const result = await adapter.execute(device, command, params);
      return { success: true, device: device.id, result };
    } catch (err) {
      return { success: false, device: device.id, error: err.message };
    }
  }

  async disconnectAll() {
    for (const [, adapter] of this.adapters) {
      if (adapter.disconnect) await adapter.disconnect();
    }
  }
}

module.exports = { AdapterManager };

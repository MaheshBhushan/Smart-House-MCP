/**
 * DeviceRegistry — central store for all devices across all adapters.
 *
 * Every device gets a canonical shape:
 * {
 *   id:          string,          // unique id (uuid or adapter-supplied)
 *   name:        string,          // human-friendly ("Bedroom Ceiling Light")
 *   room:        string,          // "bedroom", "kitchen", etc.
 *   type:        string,          // "bulb" | "plug" | "ac" | "tv" | "curtain" | "sensor" | "switch" | "fan" | "thermostat"
 *   adapter:     string,          // "wiz" | "hue" | "tuya" | "mqtt" | "homeassistant" | "demo"
 *   groups:      string[],        // arbitrary tags: ["bedroom lights", "upstairs"]
 *   capabilities: string[],       // ["power","brightness","color","color_temp","temperature","humidity","position","speed","channel","volume"]
 *   state:       object,          // current known state — shape depends on type
 *   meta:        object,          // adapter-specific extras (ip, topic, entity_id, etc.)
 * }
 */

class DeviceRegistry {
  constructor() {
    /** @type {Map<string, object>} */
    this.devices = new Map();
  }

  // ── CRUD ──────────────────────────────────────────────

  register(device) {
    if (!device.id) throw new Error("device must have an id");
    this.devices.set(device.id, {
      capabilities: [],
      groups: [],
      state: {},
      meta: {},
      ...device,
    });
    return device;
  }

  unregister(id) {
    return this.devices.delete(id);
  }

  get(id) {
    return this.devices.get(id) || null;
  }

  getAll() {
    return [...this.devices.values()];
  }

  // ── QUERIES ───────────────────────────────────────────

  findByRoom(room) {
    const r = room.toLowerCase();
    return this.getAll().filter((d) => d.room?.toLowerCase() === r);
  }

  findByType(type) {
    const t = type.toLowerCase();
    return this.getAll().filter((d) => d.type?.toLowerCase() === t);
  }

  findByGroup(group) {
    const g = group.toLowerCase();
    return this.getAll().filter(
      (d) => d.groups?.some((x) => x.toLowerCase() === g)
    );
  }

  findByAdapter(adapter) {
    const a = adapter.toLowerCase();
    return this.getAll().filter((d) => d.adapter?.toLowerCase() === a);
  }

  /**
   * Fuzzy-ish resolve: tries id → exact name → room+type combo → group.
   * Returns an array of matching devices.
   */
  resolve(query) {
    if (!query) return [];
    const q = query.toLowerCase().trim();

    // 1. exact id
    const byId = this.get(q);
    if (byId) return [byId];

    const all = this.getAll();

    // 2. exact name match
    const byName = all.filter((d) => d.name?.toLowerCase() === q);
    if (byName.length) return byName;

    // 3. group match
    const byGroup = this.findByGroup(q);
    if (byGroup.length) return byGroup;

    // 4. room + type substring ("bedroom lights" → room=bedroom, type includes "light"/"bulb")
    const typeAliases = {
      light: ["bulb"],
      lights: ["bulb"],
      bulb: ["bulb"],
      bulbs: ["bulb"],
      plug: ["plug"],
      plugs: ["plug"],
      ac: ["ac"],
      tv: ["tv"],
      curtain: ["curtain"],
      curtains: ["curtain"],
      blinds: ["curtain"],
      sensor: ["sensor"],
      sensors: ["sensor"],
      switch: ["switch"],
      switches: ["switch"],
      fan: ["fan"],
      fans: ["fan"],
      thermostat: ["thermostat"],
    };

    const words = q.split(/\s+/);
    for (let i = 1; i <= words.length; i++) {
      const roomPart = words.slice(0, i).join(" ");
      const typePart = words.slice(i).join(" ");
      const types = typeAliases[typePart];
      if (types) {
        const matches = all.filter(
          (d) =>
            d.room?.toLowerCase() === roomPart &&
            types.includes(d.type?.toLowerCase())
        );
        if (matches.length) return matches;
      }
    }

    // 5. substring on name
    const bySub = all.filter((d) => d.name?.toLowerCase().includes(q));
    if (bySub.length) return bySub;

    return [];
  }

  // ── STATE ─────────────────────────────────────────────

  updateState(id, patch) {
    const d = this.devices.get(id);
    if (!d) return null;
    d.state = { ...d.state, ...patch };
    return d;
  }

  getState(id) {
    const d = this.devices.get(id);
    return d ? d.state : null;
  }
}

module.exports = { DeviceRegistry };

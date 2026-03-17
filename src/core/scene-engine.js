/**
 * SceneEngine — named scenes that batch multiple device commands.
 *
 * A scene is:
 * {
 *   id:          string,
 *   name:        string,
 *   description: string,
 *   actions: [
 *     { target: "bedroom lights", command: "turn_on", params: { brightness: 20, color_temp: "warm" } },
 *     { target: "living room tv", command: "turn_off" },
 *   ]
 * }
 */

class SceneEngine {
  constructor(registry, adapterManager) {
    this.registry = registry;
    this.adapterManager = adapterManager;
    /** @type {Map<string, object>} */
    this.scenes = new Map();
  }

  register(scene) {
    if (!scene.id) throw new Error("scene must have an id");
    this.scenes.set(scene.id, scene);
    return scene;
  }

  unregister(id) {
    return this.scenes.delete(id);
  }

  get(id) {
    return this.scenes.get(id) || null;
  }

  getAll() {
    return [...this.scenes.values()];
  }

  findByName(name) {
    const n = name.toLowerCase();
    return this.getAll().find((s) => s.name?.toLowerCase() === n) || null;
  }

  /**
   * Run a scene — execute all its actions.
   * Returns array of per-action results.
   */
  async run(sceneId) {
    const scene = this.get(sceneId) || this.findByName(sceneId);
    if (!scene) return { success: false, error: `scene not found: ${sceneId}` };

    const results = [];
    for (const action of scene.actions || []) {
      const devices = this.registry.resolve(action.target);
      if (!devices.length) {
        results.push({
          target: action.target,
          success: false,
          error: "no matching devices",
        });
        continue;
      }
      for (const dev of devices) {
        const r = await this.adapterManager.execute(
          dev.id,
          action.command,
          action.params || {}
        );
        results.push({ target: action.target, device: dev.id, ...r });
      }
    }

    return { success: true, scene: scene.name, results };
  }
}

module.exports = { SceneEngine };

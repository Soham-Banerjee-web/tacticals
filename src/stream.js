import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { RepeatWrapping, SRGBColorSpace } from "three";

// Keep the embedded WebP available for instant play, downloaded HTML,
// WebGL implementations without compressed formats and bad connections.
export function streamSurfaces(view) {
  const { world, config, r } = view;
  world.upgrades = new Set();
  if (
    config.quality < 2 ||
    location.protocol === "file:" ||
    navigator.connection?.saveData ||
    ![
      "WEBGL_compressed_texture_astc",
      "WEBGL_compressed_texture_etc",
      "WEBGL_compressed_texture_s3tc",
      "EXT_texture_compression_bptc",
    ].some((name) => r.extensions.has(name))
  )
    return;
  const materials = new Map();
  world.s.traverse(({ material }) => {
    const tile = material?.map?.userData?.surfaceName;
    if (!tile) return;
    if (!materials.has(tile)) materials.set(tile, new Set());
    materials.get(tile).add(material);
  });
  if (!materials.size) return;
  const loader = (view.tiles ??= new KTX2Loader()
    .setTranscoderPath("./surfaces/")
    .setWorkerLimit(1)
    .detectSupport(r));
  const cache = (view.surfaceData ??= new Map());
  world.stream = Promise.all(
    [...materials].map(async ([name, targets]) => {
      try {
        if (!cache.has(name))
          cache.set(name, loader.loadAsync("./surfaces/" + name + ".ktx2"));
        const master = await cache.get(name);
        if (view.world !== world) return;
        const tile = master.clone();
        tile.wrapS = tile.wrapT = RepeatWrapping;
        tile.colorSpace = SRGBColorSpace;
        tile.anisotropy = Math.min(
          config.quality === 2 ? 8 : 16,
          r.capabilities.getMaxAnisotropy(),
        );
        tile.needsUpdate = true;
        for (const material of targets) {
          const old = material.map;
          material.map = tile;
          old.dispose();
        }
        world.upgrades.add(name);
      } catch (err) {
        cache.delete(name);
        if (view.world === world)
          console.warn("Keeping built-in surface", name, err.message);
      }
    }),
  );
}

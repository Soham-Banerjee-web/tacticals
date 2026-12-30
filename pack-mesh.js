// Optional authoring step. Install meshoptimizer@0.24.0 alongside this project.
// Encode each independent, tightly packed GLB view losslessly. Reordered
// triangles can change skinning tests, so index streams use INDICES mode.
import fs from "node:fs";
import { MeshoptEncoder } from "meshoptimizer";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import assert from "node:assert/strict";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const ext = "EXT_meshopt_compression";
const padding = (n) => (4 - (n % 4)) % 4;
for (const path of process.argv.slice(2)) {
  const src = fs.readFileSync(path);
  const n = src.readUInt32LE(12);
  const json = JSON.parse(src.subarray(20, 20 + n));
  if (json.extensionsUsed?.includes(ext)) continue;
  assert.equal(json.buffers.length, 1);
  const bin = src.subarray(n + 28);
  const indexViews = new Set();
  for (const mesh of json.meshes)
    for (const p of mesh.primitives)
      if (p.indices !== undefined)
        indexViews.add(json.accessors[p.indices].bufferView);
  let offset = 0,
    fallback = 0;
  const chunks = [];
  for (const [i, v] of json.bufferViews.entries()) {
    const pos = v.byteOffset || 0;
    const raw = bin.subarray(pos, pos + v.byteLength);
    const records = json.accessors.filter((a) => a.bufferView === i);
    const count = records[0]?.count;
    const size = raw.length / count;
    const idx = indexViews.has(i);
    let data = raw;
    if (
      records.length === 1 &&
      raw.length >= 128 &&
      Number.isInteger(size) &&
      (idx ? [2, 4].includes(size) : size % 4 === 0 && size <= 256)
    ) {
      const mode = idx ? "INDICES" : "ATTRIBUTES";
      const packed = MeshoptEncoder.encodeGltfBuffer(
        Uint8Array.from(raw),
        count,
        size,
        mode,
      );
      if (packed.length + 140 < raw.length) {
        const check = Buffer.alloc(raw.length);
        MeshoptDecoder.decodeGltfBuffer(
          check,
          count,
          size,
          packed,
          mode,
          "NONE",
        );
        assert.ok(raw.equals(check), path + " view " + i);
        data = packed;
        v.extensions = {
          ...v.extensions,
          [ext]: {
            buffer: 0,
            byteOffset: offset,
            byteLength: data.length,
            byteStride: size,
            count,
            mode,
          },
        };
        v.buffer = 1;
        v.byteOffset = fallback;
        fallback += raw.length + padding(raw.length);
      }
    }
    if (data === raw) v.byteOffset = offset;
    chunks.push(data, Buffer.alloc(padding(data.length)));
    offset += data.length + padding(data.length);
  }
  if (!fallback) continue;
  json.buffers[0].byteLength = offset;
  json.buffers.push({
    byteLength: fallback,
    extensions: { [ext]: { fallback: true } },
  });
  (json.extensionsUsed ??= []).push(ext);
  (json.extensionsRequired ??= []).push(ext);
  const text = Buffer.from(JSON.stringify(json)),
    length = text.length + padding(text.length);
  const head = Buffer.from(src.subarray(0, 20));
  head.writeUInt32LE(28 + length + offset, 8);
  head.writeUInt32LE(length, 12);
  const binary = Buffer.alloc(8);
  binary.writeUInt32LE(offset, 0);
  binary.writeUInt32LE(0x004e4942, 4);
  const result = Buffer.concat([
    head,
    text,
    Buffer.alloc(length - text.length, 32),
    binary,
    ...chunks,
  ]);
  console.log(path, src.length, result.length, "verified");
  if (result.length < src.length) fs.writeFileSync(path, result);
}

import { NodeIO } from '@gltf-transform/core';
import { normals, weld } from '@gltf-transform/functions';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: node prepare-game-mesh.mjs <input.glb> <output.glb>');
  process.exit(1);
}

const io = new NodeIO();
const document = await io.read(input);
const geometryOnly = process.argv.includes('--geometry-only');
for (const mesh of document.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    primitive.setAttribute('COLOR_0', null);
    primitive.setAttribute('NORMAL', null);
    if (geometryOnly) {
      primitive.setAttribute('TEXCOORD_0', null);
      primitive.setMaterial(null);
    }
  }
}

await document.transform(weld());
if (!geometryOnly) await document.transform(normals());
await io.write(output, document);

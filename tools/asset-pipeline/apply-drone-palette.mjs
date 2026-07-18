import { NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: node apply-drone-palette.mjs <input.glb> <output.glb>');
  process.exit(1);
}

const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRMeshQuantization]);
const document = await io.read(input);
const root = document.getRoot();

const material = (name, color, roughness, metalness) =>
  document
    .createMaterial(name)
    .setBaseColorFactor([...color, 1])
    .setRoughnessFactor(roughness)
    .setMetallicFactor(metalness)
    .setDoubleSided(true);

const palette = {
  body: material('Body_Pearl_White', [0.72, 0.74, 0.72], 0.46, 0.32),
  bodyDark: material('Body_Equipment_Gray', [0.25, 0.28, 0.27], 0.55, 0.48),
  graphite: material('Arms_Graphite', [0.075, 0.09, 0.085], 0.48, 0.58),
  rotor: material('Rotor_Black', [0.018, 0.022, 0.02], 0.38, 0.3),
  rubber: material('Landing_Gear_Black', [0.012, 0.015, 0.014], 0.82, 0.06),
  accent: material('Safety_Lime', [0.62, 0.72, 0.025], 0.42, 0.18),
};

const parents = new Map();
for (const node of root.listNodes()) {
  for (const child of node.listChildren()) parents.set(child, node);
}

function hasRotorAncestor(node) {
  for (let current = node; current; current = parents.get(current)) {
    if (current.getName().startsWith('Rotor_')) return true;
  }
  return false;
}

const centralBodyMeshes = new Set(['Mesh_28.001', 'Mesh_29.001']);
const landingMeshes = new Set(['Mesh_5.001', 'Mesh_15.001', 'Mesh_19.001', 'Mesh_21.001']);
const accentMeshes = new Set(['Mesh_7.001', 'Mesh_8.001']);
const equipmentMeshes = new Set(['Mesh_17.001', 'Mesh_18.001', 'Mesh_22.001', 'Mesh_26.001']);

for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  let selected = palette.graphite;
  if (hasRotorAncestor(node)) selected = palette.rotor;
  else if (centralBodyMeshes.has(mesh.getName())) selected = palette.body;
  else if (landingMeshes.has(mesh.getName())) selected = palette.rubber;
  else if (accentMeshes.has(mesh.getName())) selected = palette.accent;
  else if (equipmentMeshes.has(mesh.getName())) selected = palette.bodyDark;

  for (const primitive of mesh.listPrimitives()) {
    primitive.setMaterial(selected);
    primitive.setAttribute('TEXCOORD_0', null);
    primitive.setAttribute('COLOR_0', null);
  }
}

await document.transform(prune());
for (const extension of root.listExtensionsUsed()) {
  if (extension.extensionName === EXTTextureWebP.EXTENSION_NAME) extension.dispose();
}
await io.write(output, document);

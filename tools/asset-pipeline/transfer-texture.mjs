import { NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { copyToDocument, normals, prune } from '@gltf-transform/functions';
import { BufferAttribute, BufferGeometry, Triangle, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const [sourcePath, targetPath, outputPath] = process.argv.slice(2);
if (!sourcePath || !targetPath || !outputPath) {
  console.error('Usage: node transfer-texture.mjs <textured.glb> <parts.glb> <output.glb>');
  process.exit(1);
}

const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const [source, target] = await Promise.all([io.read(sourcePath), io.read(targetPath)]);
const sourcePrimitive = source.getRoot().listMeshes()[0]?.listPrimitives()[0];
const sourceMaterial = sourcePrimitive?.getMaterial();
const sourcePosition = sourcePrimitive?.getAttribute('POSITION');
const sourceUV = sourcePrimitive?.getAttribute('TEXCOORD_0');
if (!sourcePrimitive || !sourceMaterial || !sourcePosition || !sourceUV) {
  throw new Error('Source must contain a textured mesh with POSITION and TEXCOORD_0');
}

const sourcePositions = Float32Array.from(sourcePosition.getArray());
const sourceIndices = sourcePrimitive.getIndices()?.getArray();
const geometry = new BufferGeometry();
geometry.setAttribute('position', new BufferAttribute(sourcePositions, 3));
if (sourceIndices) geometry.setIndex(new BufferAttribute(sourceIndices, 1));
geometry.computeBoundingBox();
const bvh = new MeshBVH(geometry);
const sourceBox = geometry.boundingBox;

const targetPrimitives = target.getRoot().listMeshes().flatMap((mesh) => mesh.listPrimitives());
if (!targetPrimitives.length) throw new Error('Target contains no mesh primitives');
const targetMin = new Vector3(Infinity, Infinity, Infinity);
const targetMax = new Vector3(-Infinity, -Infinity, -Infinity);
for (const primitive of targetPrimitives) {
  const position = primitive.getAttribute('POSITION');
  if (!position) continue;
  const value = [0, 0, 0];
  for (let index = 0; index < position.getCount(); index += 1) {
    position.getElement(index, value);
    targetMin.min(new Vector3(...value));
    targetMax.max(new Vector3(...value));
  }
}

const sourceSize = sourceBox.getSize(new Vector3());
const targetSize = targetMax.clone().sub(targetMin);
const sourceUVArray = sourceUV.getArray();
const sourceIndexArray = geometry.index?.array;
const point = new Vector3();
const closest = { point: new Vector3(), distance: 0, faceIndex: 0 };
const triangle = new Triangle();
const barycentric = new Vector3();
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const element = [0, 0, 0];
const targetBuffer = target.getRoot().listBuffers()[0] ?? target.createBuffer();
let totalVertices = 0;
let totalDistance = 0;
let maxDistance = 0;

function sourceVertex(index, result) {
  return result.fromArray(sourcePositions, index * 3);
}

for (const primitive of targetPrimitives) {
  const position = primitive.getAttribute('POSITION');
  if (!position) continue;
  const uv = new Float32Array(position.getCount() * 2);
  for (let index = 0; index < position.getCount(); index += 1) {
    position.getElement(index, element);
    point.set(
      sourceBox.min.x + ((element[0] - targetMin.x) / targetSize.x) * sourceSize.x,
      sourceBox.min.y + ((element[1] - targetMin.y) / targetSize.y) * sourceSize.y,
      sourceBox.min.z + ((element[2] - targetMin.z) / targetSize.z) * sourceSize.z,
    );
    bvh.closestPointToPoint(point, closest);
    const faceOffset = closest.faceIndex * 3;
    const ia = sourceIndexArray ? sourceIndexArray[faceOffset] : faceOffset;
    const ib = sourceIndexArray ? sourceIndexArray[faceOffset + 1] : faceOffset + 1;
    const ic = sourceIndexArray ? sourceIndexArray[faceOffset + 2] : faceOffset + 2;
    triangle.set(sourceVertex(ia, a), sourceVertex(ib, b), sourceVertex(ic, c));
    triangle.getBarycoord(closest.point, barycentric);
    uv[index * 2] =
      sourceUVArray[ia * 2] * barycentric.x +
      sourceUVArray[ib * 2] * barycentric.y +
      sourceUVArray[ic * 2] * barycentric.z;
    uv[index * 2 + 1] =
      sourceUVArray[ia * 2 + 1] * barycentric.x +
      sourceUVArray[ib * 2 + 1] * barycentric.y +
      sourceUVArray[ic * 2 + 1] * barycentric.z;
    totalVertices += 1;
    totalDistance += closest.distance;
    maxDistance = Math.max(maxDistance, closest.distance);
  }
  primitive.setAttribute(
    'TEXCOORD_0',
    target.createAccessor().setType('VEC2').setArray(uv).setBuffer(targetBuffer),
  );
}

const materialMap = copyToDocument(target, source, [sourceMaterial]);
const targetMaterial = materialMap.get(sourceMaterial).setName('Transferred_PBR');
for (const primitive of targetPrimitives) primitive.setMaterial(targetMaterial);

await target.transform(normals(), prune());
await io.write(outputPath, target);
console.log(`Transferred UVs to ${totalVertices.toLocaleString()} vertices.`);
console.log(`Projection distance: mean ${(totalDistance / totalVertices).toFixed(5)}, max ${maxDistance.toFixed(5)}.`);
console.log(`Wrote ${outputPath}`);

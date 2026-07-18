import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TARGET_META } from './levels';
import type { DisasterType, LevelDefinition, ObstacleDefinition, TargetType } from './types';

export interface DroneModel {
  group: THREE.Group;
  visual: THREE.Group;
  rotors: THREE.Group[];
  ropeAnchor: THREE.Object3D;
  rope: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  hook: THREE.Group;
}

export interface TargetModel {
  group: THREE.Group;
  character: THREE.Group;
  marker: THREE.Group;
  beam: THREE.Mesh;
  harness: THREE.Group;
  attachmentHeight: number;
}

export interface RouteGateModel {
  group: THREE.Group;
  ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  core: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
}

export interface ObstacleCollider {
  center: THREE.Vector2;
  radius: number;
  height: number;
  kind: ObstacleDefinition['kind'];
}

export interface WeatherSystem {
  update: (elapsed: number, delta: number, dronePosition: THREE.Vector3) => void;
}

function mesh<G extends THREE.BufferGeometry, M extends THREE.Material>(geometry: G, material: M): THREE.Mesh<G, M> {
  const result = new THREE.Mesh(geometry, material);
  result.castShadow = true;
  result.receiveShadow = true;
  return result;
}

function makeMaterial(color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0.1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createProceduralDrone(): DroneModel {
  const group = new THREE.Group();
  group.name = 'Heavy-lift emergency transport drone';
  const visual = new THREE.Group();
  group.add(visual);

  const dark = makeMaterial(0x182326, 0.48, 0.72);
  const graphite = makeMaterial(0x344247, 0.62, 0.55);
  const rescueYellow = makeMaterial(0xffc33d, 0.5, 0.35);
  const white = makeMaterial(0xdde9e9, 0.48, 0.32);
  const rubber = makeMaterial(0x101719, 0.88, 0.05);

  const body = mesh(new THREE.CapsuleGeometry(0.76, 1.1, 5, 10), dark);
  body.rotation.z = Math.PI / 2;
  body.scale.set(1, 1, 0.72);
  visual.add(body);

  const top = mesh(new THREE.BoxGeometry(1.45, 0.35, 1.05), graphite);
  top.position.y = 0.5;
  top.rotation.y = 0.04;
  visual.add(top);

  const tank = mesh(new THREE.CylinderGeometry(0.61, 0.5, 0.85, 12), white);
  tank.position.y = -0.7;
  visual.add(tank);

  const tankStripe = mesh(new THREE.TorusGeometry(0.56, 0.055, 6, 18), rescueYellow);
  tankStripe.rotation.x = Math.PI / 2;
  tankStripe.position.y = -0.72;
  visual.add(tankStripe);

  const cameraPod = mesh(new THREE.SphereGeometry(0.28, 12, 8), dark);
  cameraPod.position.set(0, -0.44, -0.93);
  visual.add(cameraPod);

  const cameraLens = mesh(
    new THREE.CircleGeometry(0.11, 12),
    new THREE.MeshBasicMaterial({ color: 0x74dfff }),
  );
  cameraLens.position.set(0, -0.44, -1.19);
  cameraLens.rotation.y = Math.PI;
  visual.add(cameraLens);

  const rotors: THREE.Group[] = [];
  const armAngles = [Math.PI / 4, (Math.PI * 3) / 4, (Math.PI * 5) / 4, (Math.PI * 7) / 4];

  armAngles.forEach((angle, index) => {
    const arm = new THREE.Group();
    arm.rotation.y = angle;
    visual.add(arm);

    const boom = mesh(new THREE.BoxGeometry(0.18, 0.17, 2.8), graphite);
    boom.position.z = -1.55;
    boom.rotation.x = index % 2 === 0 ? 0.035 : -0.035;
    arm.add(boom);

    const motor = mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.34, 12), dark);
    motor.position.set(0, 0.16, -2.9);
    arm.add(motor);

    const rotor = new THREE.Group();
    rotor.position.set(0, 0.42, -2.9);
    const hub = mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.12, 10), rescueYellow);
    rotor.add(hub);
    const bladeMaterial = new THREE.MeshBasicMaterial({ color: 0x263236, transparent: true, opacity: 0.78 });
    const bladeA = mesh(new THREE.BoxGeometry(2.25, 0.025, 0.12), bladeMaterial);
    const bladeB = bladeA.clone();
    bladeB.rotation.y = Math.PI / 2;
    rotor.add(bladeA, bladeB);
    arm.add(rotor);
    rotors.push(rotor);

    const lampMaterial = new THREE.MeshBasicMaterial({ color: index < 2 ? 0xff4f3d : 0x64ff9d });
    const lamp = mesh(new THREE.SphereGeometry(0.08, 8, 6), lampMaterial);
    lamp.position.set(0, 0.04, -2.72);
    arm.add(lamp);
  });

  [-0.7, 0.7].forEach((x) => {
    const leg = new THREE.Group();
    const strut = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 8), dark);
    strut.position.set(x, -1.05, 0);
    strut.rotation.z = x > 0 ? -0.18 : 0.18;
    leg.add(strut);
    const skid = mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.75, 8), rubber);
    skid.position.set(x * 1.1, -1.68, 0);
    skid.rotation.x = Math.PI / 2;
    leg.add(skid);
    visual.add(leg);
  });

  const winch = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 12), rescueYellow);
  winch.position.set(0, -1.14, 0.1);
  visual.add(winch);

  const ropeAnchor = new THREE.Object3D();
  ropeAnchor.name = 'RopeAnchor';
  ropeAnchor.position.set(0, -1.22, 0);
  visual.add(ropeAnchor);

  const ropeMaterial = new THREE.MeshStandardMaterial({
    color: 0xffd66b,
    emissive: 0x6b4300,
    emissiveIntensity: 0.32,
    roughness: 0.58,
    metalness: 0.18,
  });
  const rope = mesh(new THREE.CylinderGeometry(0.035, 0.045, 1, 8), ropeMaterial);
  rope.visible = false;
  group.add(rope);

  const hook = new THREE.Group();
  const swivel = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 10), rescueYellow);
  swivel.position.y = 0.08;
  hook.add(swivel);
  const hookRing = mesh(new THREE.TorusGeometry(0.16, 0.045, 7, 16, Math.PI * 1.65), rescueYellow);
  hookRing.position.y = -0.07;
  hookRing.rotation.z = -0.45;
  hook.add(hookRing);
  hook.visible = false;
  group.add(hook);

  return { group, visual, rotors, ropeAnchor, rope, hook };
}

const DRONE_MODEL_URL = '/assets/models/drone.glb?v=solid-palette-1';

const COAXIAL_ROTORS = [
  { corner: 'FL', top: 'Rotor_FL_TOP', bottom: 'Rotor_FL_Bottom', position: [0.038, 0, 0.032] },
  { corner: 'FR', top: 'Rotor_FR_TOP', bottom: 'Rotor_FR_Bottom', position: [-0.038, 0, 0.032] },
  { corner: 'RL', top: 'Rotor_RL_Top', bottom: 'Rotor_RL_Bottom', position: [0.039, 0, -0.032] },
  { corner: 'RR', top: 'Rotor_RR_TOP', bottom: 'Rotor_RR_Bottom', position: [-0.039, 0, -0.032] },
] as const;

function disposeObject(root: THREE.Object3D): void {
  root.traverse((object) => {
    const candidate = object as THREE.Mesh;
    candidate.geometry?.dispose();
    if (Array.isArray(candidate.material)) candidate.material.forEach((material) => material.dispose());
    else candidate.material?.dispose();
  });
}

function prepareCoaxialRotors(asset: THREE.Group): THREE.Group[] {
  const pivots: THREE.Group[] = [];
  asset.updateMatrixWorld(true);

  COAXIAL_ROTORS.forEach(({ corner, top, bottom, position }) => {
    const topObject = asset.getObjectByName(top);
    const bottomObject = asset.getObjectByName(bottom);
    if (!topObject || !bottomObject) {
      throw new Error(`Drone asset is missing ${corner} rotor nodes: ${top}, ${bottom}`);
    }

    const motorPivot = new THREE.Group();
    motorPivot.name = `Motor_${corner}`;
    motorPivot.position.set(position[0], position[1], position[2]);
    const topPivot = new THREE.Group();
    topPivot.name = `Rotor_${corner}_TopPivot`;
    const bottomPivot = new THREE.Group();
    bottomPivot.name = `Rotor_${corner}_BottomPivot`;
    motorPivot.add(topPivot, bottomPivot);
    asset.add(motorPivot);
    asset.updateMatrixWorld(true);
    topPivot.attach(topObject);
    bottomPivot.attach(bottomObject);
    pivots.push(topPivot, bottomPivot);
  });

  return pivots;
}

export async function createDrone(): Promise<DroneModel> {
  const fallback = createProceduralDrone();
  try {
    const gltf = await new GLTFLoader().loadAsync(DRONE_MODEL_URL);
    const asset = gltf.scene;
    asset.name = 'Industrial coaxial quadcopter';
    const rotors = prepareCoaxialRotors(asset);
    asset.scale.setScalar(50);
    asset.updateMatrixWorld(true);
    const assetBounds = new THREE.Box3().setFromObject(asset);
    asset.position.y -= (assetBounds.min.y + assetBounds.max.y) * 0.5;
    fallback.ropeAnchor.position.set(0, -0.45, 0);
    asset.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    disposeObject(fallback.visual);
    fallback.visual.clear();
    fallback.visual.add(asset, fallback.ropeAnchor);
    return { ...fallback, rotors };
  } catch (error) {
    console.error('Unable to load authored drone model; using procedural fallback.', error);
    return fallback;
  }
}

function createHuman(): THREE.Group {
  const group = new THREE.Group();
  const clothing = makeMaterial(0xff6d45, 0.82, 0.05);
  const dark = makeMaterial(0x1d2830, 0.85, 0.02);
  const skin = makeMaterial(0xd99b79, 0.9, 0.01);
  const torso = mesh(new THREE.CapsuleGeometry(0.25, 0.7, 4, 8), clothing);
  torso.position.y = 1.16;
  group.add(torso);
  const head = mesh(new THREE.SphereGeometry(0.23, 10, 8), skin);
  head.position.y = 1.92;
  group.add(head);
  [-0.14, 0.14].forEach((x) => {
    const leg = mesh(new THREE.CapsuleGeometry(0.09, 0.58, 4, 6), dark);
    leg.position.set(x, 0.42, 0);
    group.add(leg);
  });
  [-1, 1].forEach((side) => {
    const arm = mesh(new THREE.CapsuleGeometry(0.075, 0.52, 4, 6), clothing);
    arm.position.set(side * 0.36, 1.18, 0);
    arm.rotation.z = side * 0.26;
    group.add(arm);
  });
  return group;
}

function createAnimal(type: 'pet' | 'livestock'): THREE.Group {
  const group = new THREE.Group();
  const livestock = type === 'livestock';
  const scale = livestock ? 1.45 : 0.75;
  const coat = makeMaterial(livestock ? 0xc5a070 : 0x4d3428, 0.92, 0.01);
  const light = makeMaterial(livestock ? 0xe2d1b7 : 0xc9986b, 0.95, 0.01);
  const body = mesh(new THREE.CapsuleGeometry(0.34, 0.78, 4, 8), coat);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.68;
  group.add(body);
  const head = mesh(new THREE.SphereGeometry(0.3, 9, 7), light);
  head.position.set(0, 0.82, -0.74);
  group.add(head);
  [-0.35, 0.32].forEach((z) => {
    [-0.24, 0.24].forEach((x) => {
      const leg = mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.55, 7), coat);
      leg.position.set(x, 0.28, z);
      group.add(leg);
    });
  });
  if (livestock) {
    [-1, 1].forEach((side) => {
      const horn = mesh(new THREE.ConeGeometry(0.06, 0.35, 7), makeMaterial(0xe8d6ad));
      horn.position.set(side * 0.2, 1.1, -0.76);
      horn.rotation.z = side * 0.4;
      group.add(horn);
    });
  } else {
    const tail = mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.55, 6), coat);
    tail.position.set(0, 0.82, 0.67);
    tail.rotation.x = -0.8;
    group.add(tail);
  }
  group.scale.setScalar(scale);
  return group;
}

function addHarnessStrap(
  group: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  material: THREE.MeshStandardMaterial,
  radius = 0.025,
): void {
  const direction = end.clone().sub(start);
  const strap = mesh(new THREE.CylinderGeometry(radius, radius, 1, 6), material);
  strap.position.copy(start).add(end).multiplyScalar(0.5);
  strap.scale.y = direction.length();
  strap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  group.add(strap);
}

function createRescueHarness(type: TargetType): { harness: THREE.Group; attachmentHeight: number } {
  const harness = new THREE.Group();
  harness.name = `${type} rescue harness`;
  const material = new THREE.MeshStandardMaterial({
    color: 0xffce45,
    emissive: 0x704100,
    emissiveIntensity: 0.42,
    roughness: 0.52,
    metalness: 0.22,
  });
  const darkWebbing = new THREE.MeshStandardMaterial({ color: 0x242c2d, roughness: 0.78, metalness: 0.08 });
  const attachmentHeight = type === 'human' ? 1.68 : type === 'livestock' ? 1.48 : 0.94;

  const attachmentRing = mesh(new THREE.TorusGeometry(0.13, 0.035, 7, 16), material);
  attachmentRing.position.y = attachmentHeight;
  harness.add(attachmentRing);
  const coupler = mesh(new THREE.SphereGeometry(0.075, 8, 6), material);
  coupler.position.y = attachmentHeight - 0.08;
  harness.add(coupler);

  if (type === 'human') {
    const belt = mesh(new THREE.TorusGeometry(0.31, 0.035, 7, 18), material);
    belt.position.y = 1.08;
    belt.rotation.x = Math.PI / 2;
    harness.add(belt);
    addHarnessStrap(harness, new THREE.Vector3(-0.25, 1.04, 0), new THREE.Vector3(-0.12, 1.52, 0), darkWebbing, 0.032);
    addHarnessStrap(harness, new THREE.Vector3(0.25, 1.04, 0), new THREE.Vector3(0.12, 1.52, 0), darkWebbing, 0.032);
    addHarnessStrap(harness, new THREE.Vector3(-0.12, 1.52, 0), new THREE.Vector3(0, attachmentHeight - 0.08, 0), material);
    addHarnessStrap(harness, new THREE.Vector3(0.12, 1.52, 0), new THREE.Vector3(0, attachmentHeight - 0.08, 0), material);
  } else {
    const livestock = type === 'livestock';
    const halfWidth = livestock ? 0.54 : 0.29;
    const halfDepth = livestock ? 0.48 : 0.27;
    const slingY = livestock ? 0.58 : 0.36;
    [-halfDepth, halfDepth].forEach((z) => {
      const sling = mesh(new THREE.BoxGeometry(halfWidth * 2, 0.055, 0.075), darkWebbing);
      sling.position.set(0, slingY, z);
      harness.add(sling);
      addHarnessStrap(harness, new THREE.Vector3(-halfWidth, slingY, z), new THREE.Vector3(0, attachmentHeight - 0.09, 0), material, 0.03);
      addHarnessStrap(harness, new THREE.Vector3(halfWidth, slingY, z), new THREE.Vector3(0, attachmentHeight - 0.09, 0), material, 0.03);
    });
  }
  harness.visible = false;
  return { harness, attachmentHeight };
}

export function createTargetModel(type: TargetType): TargetModel {
  const group = new THREE.Group();
  const character = type === 'human' ? createHuman() : createAnimal(type);
  group.add(character);
  const { harness, attachmentHeight } = createRescueHarness(type);
  group.add(harness);

  const color = TARGET_META[type].color;
  const marker = new THREE.Group();
  const ringMaterial = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  const ring = mesh(new THREE.RingGeometry(1.05, 1.25, 40), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  marker.add(ring);
  const pin = mesh(new THREE.TorusGeometry(0.24, 0.045, 7, 18), ringMaterial);
  pin.position.y = 2.85;
  marker.add(pin);
  const beam = mesh(
    new THREE.CylinderGeometry(0.035, 0.22, 2.5, 12, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.y = 1.35;
  marker.add(beam);
  group.add(marker);
  return { group, character, marker, beam, harness, attachmentHeight };
}

export function createSafeZone(accent: number): THREE.Group {
  const group = new THREE.Group();
  const pad = mesh(
    new THREE.CircleGeometry(7, 64),
    new THREE.MeshStandardMaterial({ color: 0x182328, roughness: 0.84, metalness: 0.2 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.02;
  group.add(pad);

  const ringMaterial = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.92, side: THREE.DoubleSide });
  [4.9, 6.4].forEach((radius, index) => {
    const ring = mesh(new THREE.RingGeometry(radius, radius + (index === 0 ? 0.16 : 0.08), 64), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    group.add(ring);
  });
  const hBar = mesh(new THREE.BoxGeometry(0.55, 0.04, 4.6), new THREE.MeshBasicMaterial({ color: accent }));
  hBar.position.y = 0.08;
  const hBridge = mesh(new THREE.BoxGeometry(3.4, 0.04, 0.55), new THREE.MeshBasicMaterial({ color: accent }));
  hBridge.position.y = 0.08;
  group.add(hBar, hBridge);

  const beacon = mesh(
    new THREE.CylinderGeometry(0.2, 3.7, 11, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false }),
  );
  beacon.position.y = 5.5;
  group.add(beacon);
  return group;
}

export function createRouteGate(accent: number): RouteGateModel {
  const group = new THREE.Group();
  const ringMaterial = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 });
  const ring = mesh(new THREE.TorusGeometry(2.35, 0.09, 8, 48), ringMaterial);
  group.add(ring);
  const core = mesh(
    new THREE.RingGeometry(0.12, 0.38, 24),
    new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  core.position.z = 0.02;
  group.add(core);
  const stem = mesh(new THREE.CylinderGeometry(0.025, 0.07, 4.5, 8), ringMaterial);
  stem.position.y = -4.55;
  group.add(stem);
  return { group, ring, core };
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function createBuilding(definition: ObstacleDefinition, disaster: DisasterType): THREE.Group {
  const [width, height, depth] = definition.size;
  const group = new THREE.Group();
  const wallColor = disaster === 'flood' ? 0xc7b69d : disaster === 'storm' ? 0x6f7b73 : 0x978575;
  const walls = mesh(new THREE.BoxGeometry(width, height, depth), makeMaterial(wallColor, 0.92, 0.02));
  walls.position.y = height / 2;
  group.add(walls);
  const roof = mesh(new THREE.BoxGeometry(width + 0.65, 0.32, depth + 0.65), makeMaterial(disaster === 'earthquake' ? 0x66574b : 0x38444a));
  roof.position.y = height + 0.16;
  group.add(roof);
  const windowMaterial = new THREE.MeshBasicMaterial({ color: 0x9bd3d4, transparent: true, opacity: 0.38 });
  for (let x = -width * 0.3; x <= width * 0.3; x += Math.max(2.4, width * 0.3)) {
    const window = mesh(new THREE.PlaneGeometry(0.9, 0.9), windowMaterial);
    window.position.set(x, Math.min(height * 0.62, 2.2), -depth / 2 - 0.011);
    window.rotation.y = Math.PI;
    group.add(window);
  }
  return group;
}

function createTree(definition: ObstacleDefinition, disaster: DisasterType): THREE.Group {
  const [, height] = definition.size;
  const group = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.36, 0.55, height * 0.55, 8), makeMaterial(0x5a4536));
  trunk.position.y = height * 0.275;
  group.add(trunk);
  const foliageColor = disaster === 'storm' ? 0x263e35 : 0x285b43;
  for (let index = 0; index < 3; index += 1) {
    const crown = mesh(new THREE.ConeGeometry(2.1 - index * 0.3, 4.2, 9), makeMaterial(foliageColor, 0.95, 0));
    crown.position.y = height * 0.48 + index * 1.55;
    crown.rotation.y = index * 1.8;
    group.add(crown);
  }
  return group;
}

function createTower(definition: ObstacleDefinition): THREE.Group {
  const [, height] = definition.size;
  const group = new THREE.Group();
  const steel = makeMaterial(0x59666b, 0.45, 0.8);
  const legs = [
    [-0.85, -0.85],
    [0.85, -0.85],
    [-0.85, 0.85],
    [0.85, 0.85],
  ] as const;
  legs.forEach(([x, z]) => {
    const leg = mesh(new THREE.CylinderGeometry(0.08, 0.14, height, 7), steel);
    leg.position.set(x, height / 2, z);
    leg.rotation.z = x * 0.025;
    group.add(leg);
  });
  for (let y = 2; y < height; y += 2.5) {
    const brace = mesh(new THREE.BoxGeometry(2.2, 0.08, 0.08), steel);
    brace.position.y = y;
    group.add(brace);
    const cross = brace.clone();
    cross.rotation.y = Math.PI / 2;
    group.add(cross);
  }
  const antenna = mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 7), steel);
  antenna.position.y = height + 2;
  group.add(antenna);
  return group;
}

function createRubble(definition: ObstacleDefinition, random: () => number): THREE.Group {
  const [width, height, depth] = definition.size;
  const group = new THREE.Group();
  const colors = [0x8b7b6c, 0x665c53, 0xa08d78, 0x4d4b48];
  for (let index = 0; index < 14; index += 1) {
    const w = 1.2 + random() * width * 0.34;
    const h = 0.35 + random() * Math.max(0.8, height * 0.35);
    const d = 0.8 + random() * depth * 0.3;
    const piece = mesh(new THREE.BoxGeometry(w, h, d), makeMaterial(colors[index % colors.length]!));
    piece.position.set((random() - 0.5) * width * 0.72, h / 2 + random() * height * 0.22, (random() - 0.5) * depth * 0.72);
    piece.rotation.set(random() * 0.35, random() * Math.PI, random() * 0.22);
    group.add(piece);
  }
  return group;
}

export function createObstacle(
  definition: ObstacleDefinition,
  disaster: DisasterType,
  index: number,
): { group: THREE.Group; collider: ObstacleCollider } {
  const random = seededRandom(8301 + index * 97);
  const group = definition.kind === 'building'
    ? createBuilding(definition, disaster)
    : definition.kind === 'tree'
      ? createTree(definition, disaster)
      : definition.kind === 'tower'
        ? createTower(definition)
        : createRubble(definition, random);
  group.position.set(definition.position[0], 0, definition.position[1]);
  group.rotation.y = definition.rotation ?? 0;
  const radius = definition.kind === 'tower'
    ? 1.55
    : definition.kind === 'tree'
      ? Math.max(1.8, definition.size[0] * 0.6)
      : Math.hypot(definition.size[0], definition.size[2]) * 0.43;
  return {
    group,
    collider: {
      center: new THREE.Vector2(definition.position[0], definition.position[1]),
      radius,
      height: definition.kind === 'tower' ? definition.size[1] + 4 : definition.size[1],
      kind: definition.kind,
    },
  };
}

function createMountains(group: THREE.Group, disaster: DisasterType, random: () => number): void {
  const mountainMaterial = makeMaterial(disaster === 'earthquake' ? 0x766957 : disaster === 'storm' ? 0x263b3c : 0x365b62, 1, 0);
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2;
    const radius = 92 + random() * 28;
    const width = 13 + random() * 20;
    const height = 12 + random() * 24;
    const mountain = mesh(new THREE.ConeGeometry(width, height, 5), mountainMaterial);
    mountain.position.set(Math.sin(angle) * radius, height / 2 - 1, Math.cos(angle) * radius - 18);
    mountain.rotation.y = random() * Math.PI;
    mountain.castShadow = false;
    group.add(mountain);
  }
}

function createFloodDetails(group: THREE.Group, random: () => number): void {
  const water = mesh(
    new THREE.PlaneGeometry(180, 190, 1, 1),
    new THREE.MeshPhysicalMaterial({ color: 0x1c5965, roughness: 0.28, metalness: 0.12, transparent: true, opacity: 0.94 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, -18);
  water.receiveShadow = true;
  group.add(water);
  const rippleMaterial = new THREE.MeshBasicMaterial({ color: 0x80cfdb, transparent: true, opacity: 0.11, side: THREE.DoubleSide });
  for (let index = 0; index < 36; index += 1) {
    const radius = 0.8 + random() * 2.4;
    const ripple = mesh(new THREE.RingGeometry(radius, radius + 0.035, 28), rippleMaterial);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set((random() - 0.5) * 115, 0.055, 52 - random() * 145);
    ripple.castShadow = false;
    group.add(ripple);
  }
  const islandMaterial = makeMaterial(0x526f55, 1, 0);
  [[-30, -48, 8], [31, -34, 6], [-3, 49, 14]].forEach(([x, z, radius]) => {
    const island = mesh(new THREE.CylinderGeometry(radius!, radius! * 1.18, 0.65, 16), islandMaterial);
    island.position.set(x!, 0.12, z!);
    group.add(island);
  });
}

function createStormDetails(group: THREE.Group): void {
  const ground = mesh(new THREE.PlaneGeometry(180, 190), makeMaterial(0x233b34, 0.97, 0));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.08, -18);
  group.add(ground);
  const road = mesh(new THREE.PlaneGeometry(14, 155), makeMaterial(0x293236, 0.86, 0.05));
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = -0.18;
  road.position.set(3, -0.02, -23);
  group.add(road);
  const roadLineMaterial = new THREE.MeshBasicMaterial({ color: 0xd9c274, transparent: true, opacity: 0.48 });
  for (let z = 45; z > -95; z -= 10) {
    const line = mesh(new THREE.PlaneGeometry(0.22, 4.5), roadLineMaterial);
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = -0.18;
    line.position.set((45 - z) * -0.18 * 0.18 + 3, 0.02, z);
    group.add(line);
  }
}

function createEarthquakeDetails(group: THREE.Group, random: () => number): void {
  const ground = mesh(new THREE.PlaneGeometry(180, 190), makeMaterial(0x65594c, 1, 0));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.08, -18);
  group.add(ground);
  const road = mesh(new THREE.PlaneGeometry(17, 155), makeMaterial(0x55504a, 0.98, 0));
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = 0.1;
  road.position.set(0, -0.015, -22);
  group.add(road);
  const crackMaterial = new THREE.LineBasicMaterial({ color: 0x2c2825, transparent: true, opacity: 0.9 });
  for (let index = 0; index < 14; index += 1) {
    const points: THREE.Vector3[] = [];
    let x = (random() - 0.5) * 100;
    let z = 50 - random() * 145;
    for (let part = 0; part < 6; part += 1) {
      points.push(new THREE.Vector3(x, 0.025, z));
      x += (random() - 0.5) * 8;
      z -= 2 + random() * 5;
    }
    const crack = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), crackMaterial);
    group.add(crack);
  }
}

function createRain(level: LevelDefinition, scene: THREE.Scene): WeatherSystem {
  const count = level.id === 'storm' ? 2100 : 850;
  const positions = new Float32Array(count * 3);
  const random = seededRandom(level.id === 'storm' ? 91 : 71);
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (random() - 0.5) * 85;
    positions[index * 3 + 1] = random() * 38;
    positions[index * 3 + 2] = (random() - 0.5) * 90;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: level.id === 'storm' ? 0xb6d5dc : 0xc8e5e8,
    size: level.id === 'storm' ? 0.13 : 0.09,
    transparent: true,
    opacity: level.id === 'storm' ? 0.55 : 0.32,
    depthWrite: false,
  });
  const rain = new THREE.Points(geometry, material);
  rain.frustumCulled = false;
  scene.add(rain);

  return {
    update: (_elapsed, delta, dronePosition) => {
      const array = geometry.attributes.position?.array as Float32Array;
      const rainWindScale = level.id === 'storm' ? 2.4 : 3.8;
      const windX = level.wind[0] * delta * rainWindScale;
      const windZ = level.wind[1] * delta * rainWindScale;
      for (let index = 0; index < count; index += 1) {
        const offset = index * 3;
        array[offset] = (array[offset] ?? 0) + windX;
        array[offset + 1] = (array[offset + 1] ?? 0) - delta * (level.id === 'storm' ? 28 : 18);
        array[offset + 2] = (array[offset + 2] ?? 0) + windZ;
        if ((array[offset + 1] ?? 0) < 0) {
          array[offset] = dronePosition.x + (random() - 0.5) * 85;
          array[offset + 1] = 30 + random() * 12;
          array[offset + 2] = dronePosition.z + (random() - 0.5) * 90;
        }
      }
      geometry.attributes.position!.needsUpdate = true;
    },
  };
}

function createDust(scene: THREE.Scene): WeatherSystem {
  const count = 650;
  const positions = new Float32Array(count * 3);
  const random = seededRandom(212);
  for (let index = 0; index < count; index += 1) {
    positions[index * 3] = (random() - 0.5) * 100;
    positions[index * 3 + 1] = random() * 10;
    positions[index * 3 + 2] = (random() - 0.5) * 120;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xd8c2a4, size: 0.16, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  dust.frustumCulled = false;
  scene.add(dust);
  return {
    update: (elapsed, delta, dronePosition) => {
      dust.position.x = dronePosition.x * 0.4 + Math.sin(elapsed * 0.15) * 8;
      dust.position.z = dronePosition.z * 0.3;
      dust.rotation.y += delta * 0.012;
    },
  };
}

export function createWorld(level: LevelDefinition, scene: THREE.Scene): {
  group: THREE.Group;
  colliders: ObstacleCollider[];
  weather: WeatherSystem;
} {
  const group = new THREE.Group();
  const random = seededRandom(4400 + level.order * 571);
  if (level.id === 'flood') createFloodDetails(group, random);
  if (level.id === 'storm') createStormDetails(group);
  if (level.id === 'earthquake') createEarthquakeDetails(group, random);
  createMountains(group, level.id, random);

  const colliders: ObstacleCollider[] = [];
  level.obstacles.forEach((definition, index) => {
    const obstacle = createObstacle(definition, level.id, index);
    group.add(obstacle.group);
    colliders.push(obstacle.collider);
  });

  scene.add(group);
  const weather = level.id === 'earthquake' ? createDust(scene) : createRain(level, scene);
  return { group, colliders, weather };
}

export function targetSurfaceHeight(level: LevelDefinition, x: number, z: number): number {
  const obstacle = level.obstacles.find((item) => {
    if (item.kind !== 'building' && item.kind !== 'rubble') return false;
    return Math.hypot(item.position[0] - x, item.position[1] - z) < 1.2;
  });
  return obstacle ? obstacle.size[1] + 0.3 : 0.12;
}

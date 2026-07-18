import * as THREE from 'three';
import { AudioEngine } from './AudioEngine';
import { countTargets, TARGET_META } from './levels';
import {
  createDrone,
  createRouteGate,
  createSafeZone,
  createTargetModel,
  createWorld,
  targetSurfaceHeight,
  type DroneModel,
  type ObstacleCollider,
  type RouteGateModel,
  type TargetModel,
  type WeatherSystem,
} from './models';
import type {
  ControlState,
  GameCallbacks,
  LevelDefinition,
  MissionPhase,
  MissionResult,
  RescueCounts,
  TargetType,
  Telemetry,
} from './types';

interface RuntimeTarget {
  id: number;
  type: TargetType;
  label: string;
  baseY: number;
  model: TargetModel;
  picked: boolean;
  delivered: boolean;
}

interface RuntimeGate {
  index: number;
  model: RouteGateModel;
  passed: boolean;
}

const WORLD_BOUNDS = {
  minX: -59,
  maxX: 59,
  minZ: -92,
  maxZ: 59,
  maxY: 18,
};

const EMPTY_COUNTS: RescueCounts = { human: 0, pet: 0, livestock: 0 };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function damp(current: number, target: number, smoothing: number, delta: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-smoothing * delta));
}

function formatHeading(radians: number): number {
  const degrees = THREE.MathUtils.radToDeg(-radians) % 360;
  return Math.round((degrees + 360) % 360);
}

function rescueVoiceFor(type: TargetType): 'human' | 'dog' | 'cow' {
  if (type === 'human') return 'human';
  return type === 'pet' ? 'dog' : 'cow';
}

export class RescueGame {
  private readonly container: HTMLElement;
  private readonly callbacks: GameCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly audio = new AudioEngine();
  private readonly timer = new THREE.Timer();
  private readonly keys = new Set<string>();
  private readonly touchControl: ControlState = { throttle: 0, yaw: 0, pitch: 0, roll: 0, hoist: false };
  private readonly velocity = new THREE.Vector3();
  private readonly currentWind = new THREE.Vector2();
  private readonly loadSwing = new THREE.Vector2();
  private readonly loadSwingVelocity = new THREE.Vector2();
  private readonly cameraTarget = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private readonly safeVector = new THREE.Vector2();
  private readonly ropeStart = new THREE.Vector3();
  private readonly ropeEnd = new THREE.Vector3();
  private readonly ropeDirection = new THREE.Vector3();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private scene = new THREE.Scene();
  private level: LevelDefinition | null = null;
  private phase: MissionPhase = 'briefing';
  private drone: DroneModel | null = null;
  private weather: WeatherSystem | null = null;
  private colliders: ObstacleCollider[] = [];
  private targets: RuntimeTarget[] = [];
  private routeGates: RuntimeGate[] = [];
  private routeLine: THREE.Line | null = null;
  private carrying: RuntimeTarget | null = null;
  private nearestTarget: RuntimeTarget | null = null;
  private yaw = 0;
  private verticalVelocity = 0;
  private elapsed = 0;
  private timeRemaining = 0;
  private battery = 100;
  private routeIndex = 0;
  private rescued: RescueCounts = { ...EMPTY_COUNTS };
  private rescueScore = 0;
  private routeScore = 0;
  private lowAltitudeScore = 0;
  private lowAltitudeSeconds = 0;
  private penalties = 0;
  private rescueProgress = 0;
  private collisionCooldown = 0;
  private warningCooldown = 0;
  private lightningTimer = 3;
  private cameraShake = 0;
  private telemetryAccumulator = 0;
  private animationFrame = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: GameCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.className = 'game-canvas';
    this.container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(54, 1, 0.1, 320);
    this.camera.position.set(0, 10, 16);
    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp, { passive: false });
    window.addEventListener('blur', this.handleBlur);
    this.timer.connect(document);
    this.animate();
  }

  async start(level: LevelDefinition): Promise<void> {
    this.audio.start();
    this.clearScene();
    this.level = level;
    this.phase = 'running';
    this.scene.background = new THREE.Color(level.sky);
    this.scene.fog = new THREE.FogExp2(level.fog, level.id === 'storm' ? 0.018 : 0.012);
    this.velocity.set(0, 0, 0);
    this.currentWind.set(level.wind[0], level.wind[1]);
    this.loadSwing.set(0, 0);
    this.loadSwingVelocity.set(0, 0);
    this.verticalVelocity = 0;
    this.yaw = 0;
    this.elapsed = 0;
    this.timeRemaining = level.timeLimit;
    this.battery = 100;
    this.routeIndex = 0;
    this.rescued = { ...EMPTY_COUNTS };
    this.rescueScore = 0;
    this.routeScore = 0;
    this.lowAltitudeScore = 0;
    this.lowAltitudeSeconds = 0;
    this.penalties = 0;
    this.rescueProgress = 0;
    this.collisionCooldown = 0;
    this.warningCooldown = 0;
    this.lightningTimer = 2.5;
    this.cameraShake = 0;
    this.carrying = null;
    this.nearestTarget = null;
    this.keys.clear();
    Object.assign(this.touchControl, { throttle: 0, yaw: 0, pitch: 0, roll: 0, hoist: false });

    this.addLights(level);
    const world = createWorld(level, this.scene);
    this.weather = world.weather;
    this.colliders = world.colliders;

    this.drone = await createDrone();
    if (this.disposed || this.level !== level) return;
    this.drone.group.position.set(...level.start);
    this.scene.add(this.drone.group);
    this.drone.group.remove(this.drone.rope, this.drone.hook);
    this.scene.add(this.drone.rope, this.drone.hook);

    const accent = new THREE.Color(level.accent).getHex();
    const safeZone = createSafeZone(accent);
    safeZone.position.set(level.safeZone[0], 0, level.safeZone[1]);
    this.scene.add(safeZone);
    this.safeVector.set(level.safeZone[0], level.safeZone[1]);

    this.targets = level.targets.map((definition, index) => {
      const model = createTargetModel(definition.type);
      const baseY = targetSurfaceHeight(level, definition.position[0], definition.position[1]);
      model.group.position.set(definition.position[0], baseY, definition.position[1]);
      model.group.rotation.y = index * 1.37;
      this.scene.add(model.group);
      return {
        id: index,
        type: definition.type,
        label: definition.label,
        baseY,
        model,
        picked: false,
        delivered: false,
      };
    });

    this.routeGates = level.route.map((position, index) => {
      const model = createRouteGate(accent);
      model.group.position.set(position[0], position[1], position[2]);
      model.group.scale.setScalar(index === 0 ? 1 : 0.82);
      model.ring.material.opacity = index === 0 ? 0.9 : 0.18;
      model.core.material.opacity = index === 0 ? 0.62 : 0.1;
      this.scene.add(model.group);
      return { index, model, passed: false };
    });
    this.createRouteLine(level, accent);

    this.camera.position.copy(this.drone.group.position).add(new THREE.Vector3(0, 8, 13));
    this.camera.lookAt(this.drone.group.position);
    this.timer.reset();
    this.callbacks.onToast(`${level.name} · 救援行动开始`, 'info');
    this.emitTelemetry(true);
  }

  restart(): void {
    if (this.level) void this.start(this.level);
  }

  setStick(stick: 'left' | 'right', x: number, y: number): void {
    if (stick === 'left') {
      this.touchControl.yaw = clamp(x, -1, 1);
      this.touchControl.throttle = clamp(y, -1, 1);
    } else {
      this.touchControl.roll = clamp(x, -1, 1);
      this.touchControl.pitch = clamp(y, -1, 1);
    }
  }

  setHoist(active: boolean): void {
    this.touchControl.hoist = active;
  }

  togglePause(): MissionPhase {
    if (this.phase === 'running') {
      this.phase = 'paused';
      this.audio.setPaused(true);
      this.keys.clear();
      Object.assign(this.touchControl, { throttle: 0, yaw: 0, pitch: 0, roll: 0, hoist: false });
    } else if (this.phase === 'paused') {
      this.phase = 'running';
      this.audio.setPaused(false);
      this.timer.reset();
    }
    this.emitTelemetry(true);
    return this.phase;
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  destroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.audio.stop();
    this.timer.dispose();
    this.clearScene();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private readonly resize = (): void => {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.fov = width < 650 ? 66 : 54;
    this.camera.updateProjectionMatrix();
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if ((key === 'escape' || key === 'p') && !event.repeat) {
      event.preventDefault();
      this.togglePause();
      return;
    }
    this.keys.add(key);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };

  private readonly handleBlur = (): void => {
    this.keys.clear();
    if (this.phase === 'running') this.togglePause();
  };

  private getControls(): ControlState {
    const axis = (positive: string[], negative: string[]): number => {
      const positiveDown = positive.some((key) => this.keys.has(key)) ? 1 : 0;
      const negativeDown = negative.some((key) => this.keys.has(key)) ? 1 : 0;
      return positiveDown - negativeDown;
    };
    return {
      throttle: clamp(axis(['r'], ['f']) + this.touchControl.throttle, -1, 1),
      yaw: clamp(axis(['e'], ['q']) + this.touchControl.yaw, -1, 1),
      pitch: clamp(axis(['w', 'arrowup'], ['s', 'arrowdown']) + this.touchControl.pitch, -1, 1),
      roll: clamp(axis(['d', 'arrowright'], ['a', 'arrowleft']) + this.touchControl.roll, -1, 1),
      hoist: this.keys.has(' ') || this.touchControl.hoist,
    };
  }

  private addLights(level: LevelDefinition): void {
    const ambient = new THREE.HemisphereLight(level.id === 'storm' ? 0xa8c3cc : 0xe5f4f4, level.ground, level.id === 'storm' ? 1.35 : 1.8);
    this.scene.add(ambient);
    const sun = new THREE.DirectionalLight(level.id === 'storm' ? 0xc7d5d8 : 0xfff0d3, level.id === 'storm' ? 1.8 : 2.8);
    sun.position.set(-35, 55, 32);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.camera.left = -65;
    sun.shadow.camera.right = 65;
    sun.shadow.camera.top = 75;
    sun.shadow.camera.bottom = -75;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 150;
    sun.shadow.bias = -0.0007;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(new THREE.Color(level.accent), 0.45);
    fill.position.set(45, 18, -50);
    this.scene.add(fill);
  }

  private createRouteLine(level: LevelDefinition, accent: number): void {
    const points = [
      new THREE.Vector3(level.start[0], 0.13, level.start[2]),
      ...level.route.map((position) => new THREE.Vector3(position[0], 0.13, position[2])),
    ];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = new THREE.LineDashedMaterial({ color: accent, transparent: true, opacity: 0.33, dashSize: 1.5, gapSize: 1 });
    this.routeLine = new THREE.Line(geometry, material);
    this.routeLine.computeLineDistances();
    this.scene.add(this.routeLine);
  }

  private readonly animate = (timestamp?: number): void => {
    if (this.disposed) return;
    this.animationFrame = requestAnimationFrame(this.animate);
    this.timer.update(timestamp);
    const delta = Math.min(this.timer.getDelta(), 0.05);
    if (this.phase === 'running' && this.level && this.drone) this.update(delta);
    this.render(delta);
  };

  private update(delta: number): void {
    const level = this.level!;
    const drone = this.drone!;
    const controls = this.getControls();
    this.elapsed += delta;
    this.timeRemaining = Math.max(0, this.timeRemaining - delta);
    this.collisionCooldown = Math.max(0, this.collisionCooldown - delta);
    this.warningCooldown = Math.max(0, this.warningCooldown - delta);
    this.cameraShake = Math.max(0, this.cameraShake - delta * 1.8);

    this.updateWindField(level);
    this.yaw -= controls.yaw * delta * 1.28;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const pilotMaxSpeed = this.carrying ? 9.3 : 11.5;
    const desiredVelocity = new THREE.Vector3()
      .addScaledVector(forward, controls.pitch * pilotMaxSpeed)
      .addScaledVector(right, controls.roll * pilotMaxSpeed);
    const surfaceBeforeMove = this.surfaceHeightAt(drone.group.position.x, drone.group.position.z);
    const altitudeBeforeMove = drone.group.position.y - surfaceBeforeMove;
    const altitudeFactor = 0.34 + clamp(altitudeBeforeMove / 16, 0, 1) * 0.66;
    const cargoWeight = this.carrying ? TARGET_META[this.carrying.type].weight : 0;
    const windCoupling = this.carrying ? 0.56 + cargoWeight * 0.14 : 0.29;
    desiredVelocity.x += this.currentWind.x * altitudeFactor * windCoupling;
    desiredVelocity.z += this.currentWind.y * altitudeFactor * windCoupling;
    const previousVelocityX = this.velocity.x;
    const previousVelocityZ = this.velocity.z;
    const horizontalResponse = this.carrying ? 2.25 : 3.3;
    this.velocity.x = damp(this.velocity.x, desiredVelocity.x, horizontalResponse, delta);
    this.velocity.z = damp(this.velocity.z, desiredVelocity.z, horizontalResponse, delta);
    const accelerationX = clamp((this.velocity.x - previousVelocityX) / Math.max(delta, 0.001), -18, 18);
    const accelerationZ = clamp((this.velocity.z - previousVelocityZ) / Math.max(delta, 0.001), -18, 18);
    this.verticalVelocity = damp(this.verticalVelocity, controls.throttle * (this.carrying ? 4.7 : 5.8), 4.4, delta);

    drone.group.position.x += this.velocity.x * delta;
    drone.group.position.z += this.velocity.z * delta;
    drone.group.position.y += this.verticalVelocity * delta;
    drone.group.position.x = clamp(drone.group.position.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
    drone.group.position.z = clamp(drone.group.position.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
    drone.group.position.y = Math.min(drone.group.position.y, WORLD_BOUNDS.maxY);

    const surfaceHeight = this.surfaceHeightAt(drone.group.position.x, drone.group.position.z);
    const cargoClearance = this.carrying ? this.carrying.model.attachmentHeight + 2.15 : 1.45;
    const minimumY = surfaceHeight + cargoClearance;
    if (drone.group.position.y < minimumY) {
      drone.group.position.y = minimumY;
      this.verticalVelocity = Math.max(0, this.verticalVelocity);
      this.registerCollision('高度过低 · 自动拉升');
    }
    this.handleSolidObstacleCollisions();

    drone.group.rotation.y = this.yaw;
    const windForward = this.currentWind.x * forward.x + this.currentWind.y * forward.z;
    const windRight = this.currentWind.x * right.x + this.currentWind.y * right.z;
    const windLean = this.carrying ? 0.022 : 0.011;
    const loadedBuffet = this.carrying
      ? Math.sin(this.elapsed * 6.7) * clamp(this.currentWind.length() / 12, 0, 1) * 0.018
      : 0;
    drone.visual.rotation.x = damp(
      drone.visual.rotation.x,
      -controls.pitch * 0.17 + clamp(windForward * windLean, -0.2, 0.2) + loadedBuffet,
      5.5,
      delta,
    );
    drone.visual.rotation.z = damp(
      drone.visual.rotation.z,
      -controls.roll * 0.19 - clamp(windRight * windLean, -0.22, 0.22) - loadedBuffet,
      5.5,
      delta,
    );
    drone.visual.position.y = Math.sin(this.elapsed * 7.5) * 0.025;
    drone.rotors.forEach((rotor, index) => {
      const motorIndex = Math.floor(index / 2);
      const motorDirection = motorIndex === 0 || motorIndex === 3 ? 1 : -1;
      const coaxialDirection = index % 2 === 0 ? 1 : -1;
      rotor.rotation.y += delta * 42 * motorDirection * coaxialDirection;
    });

    const horizontalSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const windEffort = clamp(this.currentWind.length() / 12, 0, 1) * (this.carrying ? 0.42 : 0.16);
    const flightLoad = clamp((horizontalSpeed / pilotMaxSpeed) * 0.48 + Math.abs(controls.throttle) * 0.34 + windEffort, 0, 1);
    this.audio.setFlightLoad(flightLoad);
    const carryDrain = this.carrying ? TARGET_META[this.carrying.type].weight * 0.065 : 0;
    const stormDrain = level.id === 'storm' ? 0.045 : 0;
    this.battery = Math.max(0, this.battery - delta * (0.19 + flightLoad * 0.15 + carryDrain + stormDrain));

    const altitudeAgl = drone.group.position.y - surfaceHeight;
    if (altitudeAgl >= 1.55 && altitudeAgl <= 5.2 && horizontalSpeed > 1.4) {
      this.lowAltitudeSeconds += delta;
      this.lowAltitudeScore += delta * 4;
    }

    this.updateTargets(delta, controls.hoist);
    this.updateRoute(delta);
    this.updateCarriedTarget(delta, accelerationX, accelerationZ);
    this.updateWeather(delta);
    this.updateWarnings();
    this.telemetryAccumulator += delta;
    if (this.telemetryAccumulator >= 0.08) {
      this.telemetryAccumulator = 0;
      this.emitTelemetry();
    }

    if (this.timeRemaining <= 0 || this.battery <= 0) {
      this.endMission(false);
    }
  }

  private render(delta: number): void {
    if (!this.drone) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const dronePosition = this.drone.group.position;
    const behind = new THREE.Vector3(0, 7.2, 12.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    this.cameraTarget.copy(dronePosition).add(behind);
    const smoothing = this.phase === 'running' ? 3.6 : 2.2;
    this.camera.position.lerp(this.cameraTarget, 1 - Math.exp(-smoothing * delta));
    if (this.cameraShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.6;
    }
    const forwardLook = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).multiplyScalar(4.5);
    this.lookTarget.copy(dronePosition).add(forwardLook).add(new THREE.Vector3(0, 0.6, 0));
    this.camera.lookAt(this.lookTarget);
    this.renderer.render(this.scene, this.camera);
  }

  private updateWindField(level: LevelDefinition): void {
    const storm = level.id === 'storm';
    const primaryGust = Math.sin(this.elapsed * (storm ? 0.78 : 0.42) + level.order * 0.9) * (storm ? 0.25 : 0.09);
    const shortGust = Math.sin(this.elapsed * (storm ? 2.35 : 1.2) + 1.7) * (storm ? 0.14 : 0.045);
    const gust = Math.max(0.5, 1 + primaryGust + shortGust);
    const crossGust = Math.sin(this.elapsed * (storm ? 1.43 : 0.66) + 0.4) * (storm ? 0.18 : 0.055);
    const baseX = level.wind[0];
    const baseZ = level.wind[1];
    this.currentWind.set(
      baseX * gust - baseZ * crossGust,
      baseZ * gust + baseX * crossGust,
    );
  }

  private surfaceHeightAt(x: number, z: number): number {
    let height = 0;
    this.colliders.forEach((collider) => {
      if (collider.kind !== 'building' && collider.kind !== 'rubble') return;
      if (Math.hypot(collider.center.x - x, collider.center.y - z) < collider.radius * 0.78) {
        height = Math.max(height, collider.height);
      }
    });
    return height;
  }

  private handleSolidObstacleCollisions(): void {
    const drone = this.drone!;
    const droneXZ = new THREE.Vector2(drone.group.position.x, drone.group.position.z);
    this.colliders.forEach((collider) => {
      if (collider.kind === 'building' || collider.kind === 'rubble') return;
      const distance = droneXZ.distanceTo(collider.center);
      const minimumDistance = collider.radius + 1.2;
      if (distance >= minimumDistance || drone.group.position.y > collider.height + 1.2) return;
      const push = droneXZ.clone().sub(collider.center);
      if (push.lengthSq() < 0.001) push.set(1, 0);
      push.normalize().multiplyScalar(minimumDistance - distance + 0.08);
      drone.group.position.x += push.x;
      drone.group.position.z += push.y;
      this.velocity.multiplyScalar(-0.18);
      this.registerCollision(collider.kind === 'tower' ? '接近通信塔 · 已紧急制动' : '擦碰树冠 · 扣除 150 分');
    });
  }

  private registerCollision(message: string): void {
    if (this.collisionCooldown > 0) return;
    this.collisionCooldown = 1.35;
    this.penalties += 150;
    this.cameraShake = 0.48;
    this.callbacks.onToast(message, 'warn');
    this.audio.cue('warning');
    if (this.carrying) this.audio.rescueVoice(rescueVoiceFor(this.carrying.type), 'angry');
  }

  private findNearestTarget(): RuntimeTarget | null {
    const dronePosition = this.drone!.group.position;
    let nearest: RuntimeTarget | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    this.targets.forEach((target) => {
      if (target.picked || target.delivered) return;
      const position = target.model.group.position;
      const horizontalDistance = Math.hypot(position.x - dronePosition.x, position.z - dronePosition.z);
      const verticalDistance = dronePosition.y - position.y;
      const minimumHookHeight = target.type === 'pet' ? 2.8 : 3.9;
      if (horizontalDistance < 4.1 && verticalDistance >= minimumHookHeight && verticalDistance <= 7.2 && horizontalDistance < nearestDistance) {
        nearest = target;
        nearestDistance = horizontalDistance;
      }
    });
    return nearest;
  }

  private updateTargets(delta: number, hoistActive: boolean): void {
    this.targets.forEach((target, index) => {
      if (target.delivered || target.picked) return;
      const pulse = 1 + Math.sin(this.elapsed * 2.6 + index) * 0.09;
      target.model.marker.scale.setScalar(pulse);
      target.model.marker.rotation.y += delta * 0.35;
      target.model.character.rotation.y += Math.sin(this.elapsed * 0.9 + index) * delta * 0.08;
    });

    if (this.carrying) {
      this.nearestTarget = null;
      const inSafeZone = this.distanceToSafeZone() < 6.2;
      const agl = this.drone!.group.position.y - this.surfaceHeightAt(this.drone!.group.position.x, this.drone!.group.position.z);
      if (hoistActive && inSafeZone && agl <= 5.8) {
        this.rescueProgress = Math.min(1, this.rescueProgress + delta / 0.72);
        if (this.rescueProgress >= 1) this.deliverCarriedTarget();
      } else {
        this.rescueProgress = Math.max(0, this.rescueProgress - delta * 2.4);
      }
      return;
    }

    this.nearestTarget = this.findNearestTarget();
    if (hoistActive && this.nearestTarget) {
      const required = TARGET_META[this.nearestTarget.type].hoistTime;
      this.rescueProgress = Math.min(1, this.rescueProgress + delta / required);
      if (this.rescueProgress >= 1) this.attachTarget(this.nearestTarget);
    } else {
      this.rescueProgress = Math.max(0, this.rescueProgress - delta * 2.2);
    }
  }

  private attachTarget(target: RuntimeTarget): void {
    target.picked = true;
    target.model.marker.visible = false;
    target.model.harness.visible = true;
    this.carrying = target;
    this.loadSwing.set(0, 0);
    this.loadSwingVelocity.set(0, 0);
    this.rescueProgress = 0;
    this.drone!.rope.visible = true;
    this.drone!.hook.visible = true;
    this.callbacks.onToast(`${target.label}已接入双点吊带 · 注意载荷摆动`, 'good');
    this.audio.cue('checkpoint');
    this.audio.rescueVoice(rescueVoiceFor(target.type), 'happy');
  }

  private updateCarriedTarget(delta: number, accelerationX: number, accelerationZ: number): void {
    const drone = this.drone!;
    if (!this.carrying) {
      drone.rope.visible = false;
      drone.hook.visible = false;
      return;
    }
    const cargo = TARGET_META[this.carrying.type];
    const windInfluence = 0.35 + cargo.weight * 0.055;
    const inertia = 0.14 + cargo.weight * 0.085;
    const spring = 2.7 - cargo.weight * 0.32;
    const damping = 1.55 - cargo.weight * 0.14;
    this.loadSwingVelocity.x += (
      this.currentWind.x * windInfluence
      - accelerationX * inertia
      - this.loadSwing.x * spring
    ) * delta;
    this.loadSwingVelocity.y += (
      this.currentWind.y * windInfluence
      - accelerationZ * inertia
      - this.loadSwing.y * spring
    ) * delta;
    this.loadSwingVelocity.multiplyScalar(Math.exp(-damping * delta));
    const maximumSwingSpeed = this.carrying.type === 'pet' ? 3.5 : 4.2;
    if (this.loadSwingVelocity.length() > maximumSwingSpeed) this.loadSwingVelocity.setLength(maximumSwingSpeed);
    this.loadSwing.addScaledVector(this.loadSwingVelocity, delta);
    const maximumSwing = this.carrying.type === 'pet' ? 1.65 : this.carrying.type === 'livestock' ? 2.0 : 2.3;
    if (this.loadSwing.length() > maximumSwing) this.loadSwing.setLength(maximumSwing);

    const surfaceBelow = this.surfaceHeightAt(drone.group.position.x, drone.group.position.z);
    const clearance = drone.group.position.y - surfaceBelow;
    const attachmentHeight = this.carrying.model.attachmentHeight;
    const fullCableEndDistance = this.carrying.type === 'livestock' ? 5.35 : 4.85;
    const maximumCableEndDistance = clearance - attachmentHeight - 0.45;
    const cableEndDistance = Math.min(fullCableEndDistance, Math.max(1.5, maximumCableEndDistance));
    const swayX = this.loadSwing.x;
    const swayZ = this.loadSwing.y;
    this.carrying.model.group.position.set(
      drone.group.position.x + swayX,
      drone.group.position.y - cableEndDistance - attachmentHeight,
      drone.group.position.z + swayZ,
    );
    this.carrying.model.group.rotation.y = this.yaw;

    drone.group.updateMatrixWorld(true);
    drone.ropeAnchor.getWorldPosition(this.ropeStart);
    this.carrying.model.group.updateMatrixWorld(true);
    this.ropeEnd.set(0, attachmentHeight, 0);
    this.carrying.model.group.localToWorld(this.ropeEnd);
    this.ropeDirection.copy(this.ropeEnd).sub(this.ropeStart);
    const visibleCableLength = this.ropeDirection.length();
    drone.rope.position.copy(this.ropeStart).add(this.ropeEnd).multiplyScalar(0.5);
    drone.rope.scale.set(1, visibleCableLength, 1);
    drone.rope.quaternion.setFromUnitVectors(this.upAxis, this.ropeDirection.normalize());
    drone.hook.position.copy(this.ropeEnd);

    const inverseYaw = -this.yaw;
    const localSwayX = swayX * Math.cos(inverseYaw) - swayZ * Math.sin(inverseYaw);
    const localSwayZ = swayX * Math.sin(inverseYaw) + swayZ * Math.cos(inverseYaw);
    const tiltScale = Math.max(cableEndDistance, 1.8);
    this.carrying.model.character.rotation.z = damp(
      this.carrying.model.character.rotation.z,
      clamp(-localSwayX / tiltScale, -0.36, 0.36),
      4,
      delta,
    );
    this.carrying.model.character.rotation.x = damp(
      this.carrying.model.character.rotation.x,
      clamp(localSwayZ / tiltScale, -0.32, 0.32),
      4,
      delta,
    );
  }

  private deliverCarriedTarget(): void {
    const target = this.carrying!;
    target.delivered = true;
    target.model.group.visible = false;
    this.rescued[target.type] += 1;
    const points = TARGET_META[target.type].score;
    this.rescueScore += points;
    this.carrying = null;
    this.loadSwing.set(0, 0);
    this.loadSwingVelocity.set(0, 0);
    this.rescueProgress = 0;
    this.callbacks.onToast(`安全送达 ${TARGET_META[target.type].name} · +${points}`, 'good');
    this.audio.cue('rescue');
    this.audio.rescueVoice(rescueVoiceFor(target.type), 'thanks');
    const allDelivered = this.targets.every((item) => item.delivered);
    if (allDelivered) window.setTimeout(() => this.endMission(true), 500);
  }

  private distanceToSafeZone(): number {
    const position = this.drone!.group.position;
    return Math.hypot(position.x - this.safeVector.x, position.z - this.safeVector.y);
  }

  private updateRoute(delta: number): void {
    this.routeGates.forEach((gate) => {
      if (gate.passed) return;
      gate.model.group.rotation.z = Math.sin(this.elapsed * 0.7 + gate.index) * 0.08;
      gate.model.core.rotation.z += delta * 1.8;
      if (gate.index === this.routeIndex) {
        const pulse = 1 + Math.sin(this.elapsed * 3.2) * 0.06;
        gate.model.group.scale.setScalar(pulse);
      }
    });
    const current = this.routeGates[this.routeIndex];
    if (!current) return;
    if (this.drone!.group.position.distanceTo(current.model.group.position) > 3.2) return;
    current.passed = true;
    current.model.group.visible = false;
    this.routeIndex += 1;
    this.routeScore += 250;
    if (this.routeIndex === this.routeGates.length) {
      this.routeScore += 700;
      this.callbacks.onToast('巡查航线完成 · +950', 'good');
    } else {
      this.callbacks.onToast(`航点 ${this.routeIndex}/${this.routeGates.length} · +250`, 'good');
      const next = this.routeGates[this.routeIndex]!;
      next.model.ring.material.opacity = 0.9;
      next.model.core.material.opacity = 0.62;
      next.model.group.scale.setScalar(1);
    }
    this.audio.cue('checkpoint');
  }

  private updateWeather(delta: number): void {
    const level = this.level!;
    const dronePosition = this.drone!.group.position;
    this.weather?.update(this.elapsed, delta, dronePosition);
    if (level.id !== 'storm') return;
    this.lightningTimer -= delta;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 3.5 + Math.random() * 5.5;
      this.cameraShake = Math.max(this.cameraShake, 0.06);
      const previousExposure = this.renderer.toneMappingExposure;
      this.renderer.toneMappingExposure = 1.75;
      window.setTimeout(() => {
        this.renderer.toneMappingExposure = previousExposure;
      }, 80);
    }
  }

  private updateWarnings(): void {
    if (this.warningCooldown > 0) return;
    if (this.battery <= 20 && this.battery + this.timeRemaining % 1 < 20.2) {
      this.warningCooldown = 8;
      this.callbacks.onToast('电量低于 20% · 请优先返航', 'warn');
      this.audio.cue('warning');
    } else if (this.timeRemaining <= 30 && this.timeRemaining > 29.7) {
      this.warningCooldown = 5;
      this.callbacks.onToast('任务时间仅剩 30 秒', 'warn');
      this.audio.cue('warning');
    }
  }

  private getPrompt(): string {
    if (this.phase === 'paused') return '任务已暂停';
    if (this.carrying) {
      if (this.distanceToSafeZone() < 6.2) {
        const agl = this.drone!.group.position.y - this.surfaceHeightAt(this.drone!.group.position.x, this.drone!.group.position.z);
        return agl <= 5.8 ? '按住绞盘 · 安全放下' : '降低高度至 5 米内';
      }
      return this.currentWind.length() * 3.6 >= 20
        ? '吊运中 · 抵消阵风，飞往黄色安全区'
        : '吊运中 · 稳定载荷，飞往黄色安全区';
    }
    if (this.nearestTarget) return `按住绞盘 · ${this.nearestTarget.label}`;
    return '靠近橙色生命信号 · 保持 3–7 米高度';
  }

  private getWarning(): string | null {
    if (this.battery <= 20) return `低电量 ${Math.ceil(this.battery)}%`;
    if (this.timeRemaining <= 30) return '任务时间不足';
    if (this.carrying && this.currentWind.length() * 3.6 >= 28) {
      return `载荷受 ${Math.round(this.currentWind.length() * 3.6)} km/h 阵风影响`;
    }
    const agl = this.drone ? this.drone.group.position.y - this.surfaceHeightAt(this.drone.group.position.x, this.drone.group.position.z) : 0;
    if (agl < 1.8) return '地障距离过近';
    return null;
  }

  private emitTelemetry(force = false): void {
    if (!this.level || !this.drone) return;
    if (force) this.telemetryAccumulator = 0;
    const position = this.drone.group.position;
    const surface = this.surfaceHeightAt(position.x, position.z);
    const score = Math.max(0, Math.floor(this.rescueScore + this.routeScore + this.lowAltitudeScore - this.penalties));
    const telemetry: Telemetry = {
      phase: this.phase,
      level: this.level,
      score,
      battery: this.battery,
      timeRemaining: this.timeRemaining,
      altitude: Math.max(0, position.y - surface),
      speed: Math.hypot(this.velocity.x, this.velocity.z),
      heading: formatHeading(this.yaw),
      windSpeed: this.currentWind.length() * 3.6,
      lowAltitudeSeconds: this.lowAltitudeSeconds,
      routeIndex: this.routeIndex,
      routeTotal: this.routeGates.length,
      rescued: { ...this.rescued },
      totalTargets: countTargets(this.level),
      carrying: this.carrying?.type ?? null,
      carryingLabel: this.carrying?.label ?? null,
      nearbyLabel: this.nearestTarget?.label ?? null,
      rescueProgress: this.rescueProgress,
      prompt: this.getPrompt(),
      warning: this.getWarning(),
      dronePosition: position.clone(),
      safeZone: this.safeVector.clone(),
      targetPositions: this.targets.map((target) => ({
        position: new THREE.Vector2(target.model.group.position.x, target.model.group.position.z),
        type: target.type,
        delivered: target.delivered || target.picked,
      })),
      routePositions: this.level.route.map((point) => new THREE.Vector2(point[0], point[2])),
    };
    this.callbacks.onTelemetry(telemetry);
  }

  private endMission(success: boolean): void {
    if (!this.level || (this.phase !== 'running' && this.phase !== 'paused')) return;
    this.phase = success ? 'complete' : 'failed';
    this.keys.clear();
    this.touchControl.hoist = false;
    this.velocity.multiplyScalar(0.2);
    const batteryScore = success ? Math.floor(this.battery * 12) : 0;
    const lowAltitude = Math.floor(this.lowAltitudeScore);
    const total = Math.max(0, Math.floor(this.rescueScore + this.routeScore + lowAltitude + batteryScore - this.penalties));
    const grade: MissionResult['grade'] = total >= 6500 ? 'S' : total >= 5200 ? 'A' : total >= 3800 ? 'B' : 'C';
    const result: MissionResult = {
      level: this.level,
      success,
      score: total,
      grade,
      rescued: { ...this.rescued },
      totalTargets: countTargets(this.level),
      routeCompleted: this.routeIndex,
      routeTotal: this.routeGates.length,
      lowAltitudeSeconds: this.lowAltitudeSeconds,
      battery: this.battery,
      elapsed: this.elapsed,
      breakdown: {
        rescue: this.rescueScore,
        route: this.routeScore,
        lowAltitude,
        battery: batteryScore,
        penalties: -this.penalties,
        total,
      },
    };
    if (success) this.audio.cue('complete');
    this.emitTelemetry(true);
    this.callbacks.onMissionEnd(result);
  }

  private clearScene(): void {
    this.scene.traverse((object) => {
      const candidate = object as THREE.Mesh;
      candidate.geometry?.dispose();
      if (Array.isArray(candidate.material)) candidate.material.forEach((material) => material.dispose());
      else candidate.material?.dispose();
    });
    this.scene.clear();
    this.scene = new THREE.Scene();
    this.weather = null;
    this.colliders = [];
    this.targets = [];
    this.routeGates = [];
    this.routeLine = null;
    this.drone = null;
  }
}

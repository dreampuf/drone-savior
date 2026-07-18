import type { TargetType, Telemetry } from '../game/types';

const TARGET_COLORS: Record<TargetType, string> = {
  human: '#ff7658',
  pet: '#5bdcff',
  livestock: '#ffc857',
};

export class Radar {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d')!;
  }

  draw(data: Telemetry): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio, 2);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const context = this.context;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, rect.width, rect.height);
    const size = Math.min(rect.width, rect.height);
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const radius = size / 2 - 5;

    context.save();
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.clip();
    const gradient = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    gradient.addColorStop(0, 'rgba(17, 35, 40, .9)');
    gradient.addColorStop(1, 'rgba(4, 12, 15, .96)');
    context.fillStyle = gradient;
    context.fillRect(centerX - radius, centerY - radius, radius * 2, radius * 2);

    context.strokeStyle = 'rgba(159, 224, 224, .12)';
    context.lineWidth = 1;
    [0.35, 0.68].forEach((scale) => {
      context.beginPath();
      context.arc(centerX, centerY, radius * scale, 0, Math.PI * 2);
      context.stroke();
    });
    context.beginPath();
    context.moveTo(centerX - radius, centerY);
    context.lineTo(centerX + radius, centerY);
    context.moveTo(centerX, centerY - radius);
    context.lineTo(centerX, centerY + radius);
    context.stroke();

    const mapPoint = (x: number, z: number): [number, number] => {
      const px = centerX + (x / 65) * radius;
      const py = centerY + ((z + 17) / 82) * radius;
      return [px, py];
    };

    context.beginPath();
    data.routePositions.forEach((point, index) => {
      const [x, y] = mapPoint(point.x, point.y);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.strokeStyle = `rgba(${data.level.accentRgb}, .3)`;
    context.setLineDash([3, 4]);
    context.stroke();
    context.setLineDash([]);

    data.routePositions.forEach((point, index) => {
      const [x, y] = mapPoint(point.x, point.y);
      context.beginPath();
      context.arc(x, y, index < data.routeIndex ? 2.2 : index === data.routeIndex ? 4 : 2.6, 0, Math.PI * 2);
      context.fillStyle = index <= data.routeIndex ? data.level.accent : 'rgba(255, 255, 255, .22)';
      context.fill();
    });

    data.targetPositions.forEach((target) => {
      if (target.delivered) return;
      const [x, y] = mapPoint(target.position.x, target.position.y);
      context.beginPath();
      context.arc(x, y, 3.2, 0, Math.PI * 2);
      context.fillStyle = TARGET_COLORS[target.type];
      context.shadowColor = TARGET_COLORS[target.type];
      context.shadowBlur = 8;
      context.fill();
      context.shadowBlur = 0;
    });

    const [safeX, safeY] = mapPoint(data.safeZone.x, data.safeZone.y);
    context.strokeStyle = '#ffd45b';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(safeX, safeY, 5.5, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(safeX - 3, safeY);
    context.lineTo(safeX + 3, safeY);
    context.moveTo(safeX, safeY - 3);
    context.lineTo(safeX, safeY + 3);
    context.stroke();

    const [droneX, droneY] = mapPoint(data.dronePosition.x, data.dronePosition.z);
    context.save();
    context.translate(droneX, droneY);
    context.rotate((data.heading * Math.PI) / 180);
    context.beginPath();
    context.moveTo(0, -7);
    context.lineTo(5, 5);
    context.lineTo(0, 2.5);
    context.lineTo(-5, 5);
    context.closePath();
    context.fillStyle = '#f7ffff';
    context.shadowColor = data.level.accent;
    context.shadowBlur = 9;
    context.fill();
    context.restore();
    context.restore();

    context.strokeStyle = `rgba(${data.level.accentRgb}, .72)`;
    context.lineWidth = 1;
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(225, 248, 247, .62)';
    context.font = '600 8px ui-monospace, SFMono-Regular, monospace';
    context.textAlign = 'center';
    context.fillText('N', centerX, centerY - radius + 10);
  }
}

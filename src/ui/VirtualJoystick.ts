export class VirtualJoystick {
  private readonly root: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly onChange: (x: number, y: number) => void;
  private pointerId: number | null = null;

  constructor(root: HTMLElement, onChange: (x: number, y: number) => void) {
    this.root = root;
    this.knob = root.querySelector<HTMLElement>('.joystick-knob')!;
    this.onChange = onChange;
    this.root.addEventListener('pointerdown', this.handlePointerDown);
    this.root.addEventListener('pointermove', this.handlePointerMove);
    this.root.addEventListener('pointerup', this.handlePointerUp);
    this.root.addEventListener('pointercancel', this.handlePointerUp);
    this.root.addEventListener('lostpointercapture', this.handlePointerUp);
  }

  destroy(): void {
    this.root.removeEventListener('pointerdown', this.handlePointerDown);
    this.root.removeEventListener('pointermove', this.handlePointerMove);
    this.root.removeEventListener('pointerup', this.handlePointerUp);
    this.root.removeEventListener('pointercancel', this.handlePointerUp);
    this.root.removeEventListener('lostpointercapture', this.handlePointerUp);
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.pointerId = event.pointerId;
    this.root.setPointerCapture(event.pointerId);
    this.root.classList.add('is-active');
    if ('vibrate' in navigator) navigator.vibrate(7);
    this.updateFromPointer(event);
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.pointerId) return;
    event.preventDefault();
    this.updateFromPointer(event);
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.root.classList.remove('is-active');
    this.knob.style.transform = 'translate3d(0, 0, 0)';
    this.onChange(0, 0);
  };

  private updateFromPointer(event: PointerEvent): void {
    const rect = this.root.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxDistance = rect.width * 0.31;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const distance = Math.hypot(dx, dy);
    if (distance > maxDistance) {
      dx = (dx / distance) * maxDistance;
      dy = (dy / distance) * maxDistance;
    }
    this.knob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    this.onChange(dx / maxDistance, -dy / maxDistance);
  }
}

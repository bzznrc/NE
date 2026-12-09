/** Water effects in contact space. The caller supplies the same transform as the craft. */
export function drawWake(c: CanvasRenderingContext2D, time: number, speed: number, beam: number): void {
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = '#e5f7ef';
  const alpha = c.globalAlpha;
  for (let i = 0; i < 3; i++) {
    const age = (time * .94 + i / 3) % 1;
    const drag = 8 + age * (8 + speed * 48);
    const spread = beam + age * (6 + speed * 12);
    c.globalAlpha = alpha * (1 - age) * (.17 + speed * .42);
    c.lineWidth = i === 0 ? 2 : 1.4;
    c.beginPath();
    c.moveTo(-beam * .2 - drag, 5 + age * 10);
    c.quadraticCurveTo(-spread * .8 - drag, 21 + age * 16, -spread - drag, 9 + age * 12);
    c.stroke();
  }
  c.restore();
}

export function drawSplash(c: CanvasRenderingContext2D, x: number, y: number, seconds: number,
  width: number, strength = 1): void {
  if (seconds < 0 || seconds >= .8 || strength <= 0) return;
  c.save();
  const t = seconds / .8;
  c.globalAlpha *= (1 - t) * Math.min(1, strength);
  c.fillStyle = '#e8fafa';
  for (let i = 0; i < 9; i++) {
    const spread = (i - 4) / 4;
    const dx = spread * width * (.2 + t * 1.2);
    const dy = (13 + (i * 13 % 15)) * 4 * t * (1 - t) * strength;
    const size = i % 3 === 0 ? 3 : 2;
    c.fillRect(Math.round(x + dx), Math.round(y - dy + (i % 3) * 2), size, size);
  }
  c.strokeStyle = '#d6f1ed';
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(x, y + 3, 5 + width * t, 3 + t * 6, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

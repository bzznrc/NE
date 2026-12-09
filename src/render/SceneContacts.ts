/** Feather the weight of an object into the painting at its registered contact. */
export function drawContactShadow(c: CanvasRenderingContext2D, x: number, y: number,
  radiusX: number, radiusY: number, opacity = .28): void {
  c.save();
  c.translate(x, y);
  c.scale(radiusX, radiusY);
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, `rgba(35,25,32,${opacity})`);
  shadow.addColorStop(.52, `rgba(35,25,32,${opacity * .67})`);
  shadow.addColorStop(1, 'rgba(35,25,32,0)');
  c.fillStyle = shadow;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

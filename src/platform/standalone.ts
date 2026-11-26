import { VIEW, createSession, loadAssets, showError } from './shared';

async function start() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const session = createSession(canvas, await loadAssets(window.NE_ASSETS));
  const fit = () => {
    const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
    canvas.style.width = `${VIEW.width * scale}px`; canvas.style.height = `${VIEW.height * scale}px`;
  };
  addEventListener('resize', fit); fit();
  let previous = performance.now(), frameId = 0;
  const frame = (now: number) => {
    session.update(now - previous, now); previous = now;
    frameId = requestAnimationFrame(frame);
  };
  frameId = requestAnimationFrame(frame);
  addEventListener('pagehide', () => {
    cancelAnimationFrame(frameId); removeEventListener('resize', fit); session.dispose();
  }, { once: true });
}
start().catch(showError);

import { VIEW, createSession, loadAssets, showError } from './shared';

async function start() {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const session = createSession(canvas, await loadAssets(window.NE_ASSETS));
  const fit = () => {
    const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
    canvas.style.width = `${VIEW.width * scale}px`; canvas.style.height = `${VIEW.height * scale}px`;
  };
  addEventListener('resize', fit); fit();
  let previous = performance.now(), frameId = 0, running = true;
  const frame = (now: number) => {
    if (!running) return;
    session.update(now - previous, now); previous = now;
    frameId = requestAnimationFrame(frame);
  };
  frameId = requestAnimationFrame(frame);
  const pageHide = (event: PageTransitionEvent) => {
    running = false; cancelAnimationFrame(frameId);
    if (event.persisted) return;
    removeEventListener('resize', fit);
    removeEventListener('pagehide', pageHide); removeEventListener('pageshow', pageShow);
    session.dispose();
  };
  const pageShow = (event: PageTransitionEvent) => {
    if (!event.persisted || running) return;
    previous = performance.now(); running = true; fit();
    frameId = requestAnimationFrame(frame);
  };
  addEventListener('pagehide', pageHide); addEventListener('pageshow', pageShow);
}
start().catch(showError);

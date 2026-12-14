import type { Game } from '../core/Game';

/** Native buttons share tab, touch and keyboard behavior in both hosts. */
export class TitleScreen {
  private readonly root = document.querySelector<HTMLElement>('#title-screen')!;
  private readonly prompt = this.root.querySelector<HTMLElement>('#title-prompt')!;
  private readonly buttons = Array.from(this.root.querySelectorAll('button'));
  private confirming = false;
  private previous = '';

  constructor(private readonly game: Game, private readonly canvas: HTMLCanvasElement,
    backdrop: HTMLImageElement, private readonly unlockAudio: () => void) {
    this.root.style.setProperty('--title-art', `url("${backdrop.src}")`);
    this.root.addEventListener('click', this.click);
    this.root.addEventListener('keydown', this.key);
  }

  private click = (event: MouseEvent): void => {
    if (!(event.target instanceof HTMLButtonElement) || this.game.isTransitioning) return;
    if (event.isTrusted) this.unlockAudio();
    switch (event.target.value) {
      case 'continue': this.game.continueGame(); break;
      case 'journey': this.game.openJourney(); break;
      case 'cancel': this.confirming = false; break;
      case 'new':
      case 'restart': {
        const result = this.game.newGame(event.target.value === 'restart');
        this.confirming = result !== 'started';
        this.prompt.textContent = result === 'unavailable'
          ? 'Your saved game could not be replaced.' : 'Replace your saved game and start again?';
        break;
      }
    }
    this.update();
  };

  private key = (event: KeyboardEvent): void => {
    if (this.game.isTransitioning || event.repeat) { event.preventDefault(); return; }
    const key = event.key.toLowerCase();
    if (key === 'escape' && this.confirming) {
      this.confirming = false;
      this.update();
    } else if ((key === 'j' || key === 'm') && !this.confirming) {
      if (event.isTrusted) this.unlockAudio();
      this.game.openJourney();
      this.update();
    } else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
      const buttons = this.buttons.filter(button => !button.hidden);
      const step = key === 'arrowleft' || key === 'arrowup' ? -1 : 1;
      const index = buttons.findIndex(button => button === document.activeElement);
      buttons[(index + step + buttons.length) % buttons.length]?.focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  update(): void {
    const visible = this.game.state.mode === 'title';
    const key = [visible, this.confirming, this.game.hasSavedGame].join('|');
    if (visible && this.game.isTransitioning) this.root.style.opacity = String(1 - this.game.fade);
    if (key === this.previous) return;
    this.previous = key;
    this.root.hidden = !visible;
    this.canvas.inert = visible;
    if (!visible) {
      this.canvas.focus({ preventScroll: true });
      return;
    }
    this.root.style.opacity = '1';
    this.prompt.hidden = !this.confirming;
    for (const button of this.buttons) {
      const confirmation = button.value === 'cancel' || button.value === 'restart';
      button.hidden = confirmation !== this.confirming || button.value === 'continue' && !this.game.hasSavedGame;
    }
    const first = this.confirming ? this.buttons.find(button => button.value === 'cancel')
      : this.buttons.find(button => !button.hidden);
    first?.focus({ preventScroll: true });
  }

  dispose(): void {
    this.root.hidden = true;
    this.root.removeEventListener('click', this.click);
    this.root.removeEventListener('keydown', this.key);
  }
}

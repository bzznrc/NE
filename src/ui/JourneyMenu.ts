import { journeyStops } from '../content/journey';
import { scenes } from '../content/scenes';
import type { Game } from '../core/Game';
import { touchUI } from './tokens';

/** Native scrolling keeps a swipe separate from a selection, including on iOS.
 * The game still owns the selected visit, keyboard movement and pause state. */
export class JourneyMenu {
  private readonly root = document.querySelector<HTMLDialogElement>('#journey')!;
  private readonly list = this.root.querySelector<HTMLElement>('.journey-places')!;
  private readonly thumb = this.root.querySelector<HTMLElement>('.journey-thumb')!;
  private readonly visit = this.root.querySelector<HTMLButtonElement>('[value=visit]')!;
  private readonly test = this.root.querySelector<HTMLButtonElement>('[value=test]')!;
  private readonly rows = new Map<number, HTMLElement>();
  private selected?: HTMLElement;

  constructor(private readonly game: Game) {
    let place = '';
    for (const stop of journeyStops) {
      if (stop.place !== place) {
        place = stop.place;
        const heading = document.createElement('div');
        heading.className = 'journey-place';
        heading.setAttribute('aria-hidden', 'true');
        heading.textContent = place;
        this.list.append(heading);
      }
      const row = document.createElement('div');
      row.id = 'stop-' + stop.flowIndex;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', 'false');
      row.textContent = scenes[stop.sceneId].location.subtitle + (stop.visit ? ' · May–July 2026' : '');
      row.setAttribute('aria-label', place + ', ' + row.textContent);
      row.addEventListener('click', () => {
        if (game.isTransitioning) return;
        game.selectJourneyScene(stop.sceneId, stop.flowIndex);
        this.list.focus({ preventScroll: true });
        this.update();
      });
      this.rows.set(stop.flowIndex, row);
      this.list.append(row);
    }
    if (touchUI) {
      this.list.addEventListener('scroll', this.indicateScroll);
      window.addEventListener('resize', this.indicateScroll);
    }
    this.root.addEventListener('click', this.click);
    this.root.addEventListener('cancel', this.cancel);
  }

  // Mobile scrollbars disappear at rest. Keep the remaining distance visible
  // without intercepting the browser's own swipe and momentum handling.
  private indicateScroll = () => {
    if (!this.root.open) return;
    const { clientHeight, scrollHeight, scrollTop } = this.list;
    const ratio = clientHeight / scrollHeight;
    const y = Math.max(0, Math.min(scrollTop, scrollHeight - clientHeight));
    this.thumb.style.height = (ratio < 1 ? clientHeight * ratio : 0) + 'px';
    this.thumb.style.transform = 'translateY(' + y * ratio + 'px)';
  };

  private cancel = (event: Event) => {
    event.preventDefault();
    if (!this.game.isTransitioning) this.game.closeJourney();
  };

  private click = (event: MouseEvent) => {
    if (this.game.isTransitioning || !(event.target instanceof HTMLButtonElement)) return;
    switch (event.target.value) {
      case 'close': this.game.closeJourney(); break;
      case 'test': this.game.toggleTestMode(); break;
      case 'visit': this.game.visitJourneyScene(); break;
    }
  };

  update(): void {
    const g = this.game;
    if (g.state.mode !== 'journey') {
      if (this.root.open) this.root.close();
      return;
    }
    const opening = !this.root.open;
    if (opening) this.root.showModal();
    if (opening || g.isTransitioning) this.root.style.opacity = String(1 - g.fade);
    const testLabel = g.reviewMode ? 'Test on' : 'Test off';
    if (this.test.textContent !== testLabel || opening) {
      this.test.textContent = testLabel;
      this.test.setAttribute('aria-pressed', String(g.reviewMode));
    }
    const row = this.rows.get(g.journey.selectedFlowIndex)!;
    if (!opening && row === this.selected) return;
    this.selected?.setAttribute('aria-selected', 'false');
    this.selected = row;
    row.setAttribute('aria-selected', 'true');
    this.list.setAttribute('aria-activedescendant', row.id);
    const resume = !g.atOpening && g.journey.selectedSceneId === g.location.id
      && g.journey.selectedFlowIndex === (g.routeStop?.flowIndex ?? g.flowIndex);
    this.visit.textContent = resume ? 'Resume' : 'Go';
    row.scrollIntoView({ block: opening ? 'center' : 'nearest' });
    if (opening && touchUI) this.indicateScroll();
  }

  dispose(): void {
    this.root.close();
    if (touchUI) {
      this.list.removeEventListener('scroll', this.indicateScroll);
      window.removeEventListener('resize', this.indicateScroll);
    }
    this.root.removeEventListener('click', this.click);
    this.root.removeEventListener('cancel', this.cancel);
    this.list.replaceChildren();
  }
}

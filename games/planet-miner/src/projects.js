// The "Projects" button on the stage and its dialog: every single purchase (`once` in
// entries.js) offered on the current planet.
import { stageButton, upgradeCard } from './cards.js';
import { dialog } from './menu.js';

export class Projects {
  // `onBuy(u)` buys an upgrade of the current planet.
  constructor(world, onBuy) {
    this.world = world;
    this.onBuy = onBuy;
    this.button = stageButton('projects-button', 'projects', 'Projects');
    this.button.parentElement.prepend(this.button); // at the top

    this.dialog = dialog('projects', `<h2 id="projects-title">Projects</h2>
      <div class="list"></div>
      <form method="dialog"><button class="pill" autofocus>Close</button></form>`);
    this.dialog.setAttribute('aria-labelledby', 'projects-title');

    this.button.addEventListener('click', () => {
      this.dialog.showModal();
      this.update();
    });
    this.dialog.addEventListener('close', () => this.button.focus());
  }

  update() {
    if (!this.dialog.open) return;
    const { game } = this.world;
    if (this.game !== game) { // first time, or on another planet than the last time
      this.game = game;
      this.cards = game.shop.entries.filter((u) => u.once).map((u) => upgradeCard(game.shop, u, () => this.onBuy(u)));
      this.dialog.querySelector('.list').replaceChildren(...this.cards.map((c) => c.el));
    }
    for (const card of this.cards) card.update();
  }
}

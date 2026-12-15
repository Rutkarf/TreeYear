import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { MiniBarSlideIndicatorComponent } from './mini-bar-slide-indicator.component';

let dynamicBarSeq = 0;

/**
 * Barre dynamique rétractable — principe repris de DartChainz
 * (showcase-panel / dock-panel + leurs « smart bars », même logique que
 * la toolbar du graph : infos toujours visibles dans l'en-tête) :
 *
 * - L'en-tête reste TOUJOURS visible : rail d'accent, titre, contenu
 *   `[dynamicBarHead]` et bouton explicite « Replier/Déplier » + chevron
 *   (`aria-expanded` / `aria-controls`, libellé « Déplier/Replier : <titre> »).
 * - Le corps ne se détruit jamais : il se replie en `grid-template-rows: 1fr → 0fr`
 *   (280 ms, cubic-bezier(0.22, 1, 0.36, 1)), enfant en `translateY(-10px)`.
 * - Repliée, la barre AFFICHE des infos : le slot `[dynamicBarSummary]`
 *   (résumé live type dock-*-summary) apparaît dans la « smart bar » qui
 *   glisse vers le bas (`panel-smart-bar-slide-down`), avec le grabber
 *   `app-mini-bar-slide-indicator`.
 *
 * Variables surchargeables par le parent (posées sur l'hôte) :
 * --dynamic-bar-accent / -accent-2, --dynamic-bar-summary-h,
 * --dynamic-bar-h (hauteur de la section, ex. 100% dans un shell rempli),
 * --dynamic-bar-body-overflow-expanded (`visible` si le contenu déplié
 * déborde légitimement, ex. suggestions absolues du drawer O.V.N.I.).
 */
@Component({
  selector: 'app-dynamic-bar',
  imports: [MiniBarSlideIndicatorComponent],
  templateUrl: './dynamic-bar.component.html',
  styleUrl: './dynamic-bar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-collapsed]': 'collapsed()',
    '[class.is-expanded]': '!collapsed()',
    '[attr.data-collapsed]': 'collapsed()',
  },
})
export class DynamicBarComponent {
  /** Titre de l'en-tête — repris dans le libellé du toggle (cf. Dart). */
  readonly title = input.required<string>();

  /** `aria-label` de la smart-bar affichée quand repliée. */
  readonly summaryLabel = input('');

  /** État replié/déplié piloté par le parent (`[(collapsed)]`). */
  readonly collapsed = model(false);

  /** Présentation du bouton : « text » (Replier/Déplier + chevron) ou « icon » (chevron seul). */
  readonly toggleVariant = input<'text' | 'icon'>('text');

  /** Placement du bouton dans l'en-tête : fin (droite) par défaut, ou début (gauche). */
  readonly togglePlacement = input<'start' | 'end'>('end');

  /** Mode « bare » : aucune ligne-titre ajoutée par la barre — elle ne montre
      que sa ligne d'infos quand elle est repliée ; le toggle vit dans la
      première ligne existante du parent (`app-dynamic-bar-toggle`).
      Composant replié = 2 lignes : la ligne du parent + la smart-bar. */
  readonly bare = input(false);

  protected readonly bodyId = `dynamic-bar-body-${++dynamicBarSeq}`;

  protected readonly collapseLabel = computed(
    () => `${this.collapsed() ? 'Déplier' : 'Replier'} : ${this.title()}`,
  );

  /** Libellé visible du bouton — l'effet doit être actionnable par l'utilisateur. */
  protected readonly toggleLabel = computed(() => (this.collapsed() ? 'Déplier' : 'Replier'));

  toggle(): void {
    this.collapsed.update((collapsed) => !collapsed);
  }

  expand(): void {
    this.collapsed.set(false);
  }

  collapse(): void {
    this.collapsed.set(true);
  }
}

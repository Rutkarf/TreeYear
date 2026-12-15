import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

/**
 * Bouton chevron seul (Replier/Déplier) pour les barres dynamiques en mode
 * « bare » : la barre n'affiche alors que sa ligne d'infos (smart-bar) quand
 * elle est repliée — le toggle vit dans la première ligne existante du
 * composant parent (chrome du Shell, bandeau OVNI, hero de la préface),
 * pour un composant replié qui tient sur 2 lignes exactement.
 * Toujours au-dessus des poignées de bord des panneaux parents (z-index 6).
 */
@Component({
  selector: 'app-dynamic-bar-toggle',
  template: `
    <button
      type="button"
      class="dynamic-bar-toggle"
      (click)="collapsed.update((c) => !c)"
      [attr.aria-expanded]="!collapsed()"
      [attr.aria-label]="label() ? toggleLabel() + ' : ' + label() : toggleLabel()"
      [attr.aria-controls]="controlsId() || null"
    >
      <span
        class="dynamic-bar-toggle__chevron"
        [class.is-collapsed]="collapsed()"
        aria-hidden="true"
      ></span>
    </button>
  `,
  styleUrl: './dynamic-bar-toggle.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicBarToggleComponent {
  /** État partagé avec la barre dynamique parente (`[(collapsed)]`). */
  readonly collapsed = model(false);

  /** Nom du panneau piloté — repris dans le libellé accessible. */
  readonly label = input('');

  /** `id` du corps repliable (`aria-controls`), si la barre en expose un. */
  readonly controlsId = input('');

  protected readonly toggleLabel = computed(() => (this.collapsed() ? 'Déplier' : 'Replier'));
}

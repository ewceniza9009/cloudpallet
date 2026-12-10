import { Component, computed, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-skeleton-loader',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (type() === 'cards') {
      <div class="skeleton-cards-grid" aria-busy="true" aria-label="Loading content">
        @for (card of items(); track card) {
          <div class="skeleton-card">
            <div class="skeleton-card-head">
              <div class="skeleton-block skeleton-avatar"></div>
              <div class="skeleton-card-titles">
                <div class="skeleton-line" style="width: 60%; height: 16px;"></div>
                <div class="skeleton-line" style="width: 40%; height: 12px;"></div>
              </div>
            </div>
            <div class="skeleton-line" style="width: 100%; height: 12px;"></div>
            <div class="skeleton-line" style="width: 78%; height: 12px;"></div>
            <div class="skeleton-block" style="height: 36px; margin-top: auto;"></div>
          </div>
        }
      </div>
    } @else {
      <div class="skeleton-table-wrap" aria-busy="true" aria-label="Loading table rows">
        @for (row of items(); track row) {
          <div class="skeleton-table-row">
            @for (col of colItems(); track col) {
              <div class="skeleton-line" [style.width.%]="colWidth(col)"></div>
            }
          </div>
        }
      </div>
    }
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
    }
    .skeleton-cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
      gap: 1rem;
      width: 100%;
    }
    .skeleton-card {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      padding: 1.25rem;
      min-height: 180px;
      border-radius: 12px;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
    }
    .skeleton-card-head {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .skeleton-avatar {
      width: 40px;
      height: 40px;
      min-height: 40px;
      border-radius: 10px;
      flex-shrink: 0;
    }
    .skeleton-card-titles {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }
    .skeleton-table-wrap {
      display: flex;
      flex-direction: column;
      width: 100%;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      background: var(--mat-sys-surface);
      overflow: hidden;
    }
    .skeleton-table-row {
      display: flex;
      align-items: center;
      gap: 1.25rem;
      padding: 0.9rem 1.25rem;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      &:last-child {
        border-bottom: none;
      }
    }
  `],
})
export class SkeletonLoaderComponent {
  type = input<'cards' | 'table'>('cards');
  count = input<number>(6);
  columns = input<number>(5);

  items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
  colItems = computed(() => Array.from({ length: this.columns() }, (_, i) => i));

  colWidth(index: number): number {
    const widths = [24, 18, 14, 16, 12, 16];
    return widths[index % widths.length];
  }
}

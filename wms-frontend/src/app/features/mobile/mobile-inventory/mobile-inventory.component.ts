import { Component, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MobileService } from '../../../core/services/mobile.service';
import { MobileHeaderComponent } from '../../../shared/components/mobile-header/mobile-header.component';
import { ScanHubComponent } from '../../../shared/components/scan-hub/scan-hub.component';
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';
import {
  InventoryApiService,
  PalletMovementDto,
  StoredPalletSearchResultDto,
} from '../../inventory/inventory-api.service';

@Component({
  selector: 'app-mobile-inventory',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    ScanHubComponent,
    MobileHeaderComponent,
    SkeletonLoaderComponent,
  ],
  template: `
    <div class="mobile-container">
      <app-mobile-header
        title="Inventory & Trace"
        [subtitle]="results().length + ' Pallets Matched'"
        [showHelp]="true"
        (help)="showHelp.set(true)"
      ></app-mobile-header>

      <div class="content-body">
        <app-scan-hub
          title="PALLET / STOCK LOOKUP"
          description="Scan an LPN, SKU, or Location barcode to inspect stock and movement ledger."
          icon="inventory"
          placeholder="Enter SKU, LPN or Location..."
          [feedbackState]="feedback().state"
          [feedbackMessage]="feedback().message"
          (scan)="lookupItem($event)"
        ></app-scan-hub>

        @if (isSearching()) {
          <app-skeleton-loader type="cards" [count]="3"></app-skeleton-loader>
        } @else if (results().length > 0) {
          <div class="results-section">
            <div class="section-label">MATCHED PALLETS ({{ results().length }})</div>
            <div class="results-list">
              @for (p of results(); track p.palletId) {
                <button
                  type="button"
                  class="pallet-result-card"
                  [class.selected]="selectedPallet()?.palletId === p.palletId"
                  (click)="loadHistory(p)"
                >
                  <div class="result-top">
                    <span class="lpn font-mono tabular-nums">{{ p.palletBarcode }}</span>
                    <mat-icon class="chevron" aria-hidden="true">chevron_right</mat-icon>
                  </div>
                  <div class="result-mat">{{ p.materialSummary }}</div>
                  <div class="loc-strip font-mono">
                    <mat-icon aria-hidden="true">location_on</mat-icon>
                    <span>{{ p.locationName }}</span>
                  </div>
                  <div class="result-sub">
                    <span>{{ p.accountName }}</span>
                    <span class="font-mono tabular-nums">Qty: {{ p.quantity }}</span>
                  </div>
                </button>
              }
            </div>
          </div>
        }

        @if (selectedPallet(); as pallet) {
          <div class="ledger-section">
            <div class="section-label">
              MOVEMENT LEDGER — <span class="font-mono">{{ pallet.palletBarcode }}</span>
            </div>

            @if (isLoadingHistory()) {
              <app-skeleton-loader type="table" [count]="4" [columns]="3"></app-skeleton-loader>
            } @else if (history().length === 0) {
              <div class="empty-ledger">No movement events recorded for this pallet.</div>
            } @else {
              <div class="ledger-list">
                @for (evt of history(); track $index) {
                  <div class="ledger-item">
                    <div class="ledger-top">
                      <span class="evt-type">{{ evt.eventType }}</span>
                      <span class="evt-time font-mono tabular-nums">{{ evt.timestamp | date: 'short' }}</span>
                    </div>
                    <div class="evt-loc font-mono">{{ evt.location }}</div>
                    <div class="evt-details">{{ evt.details }}</div>
                  </div>
                }
              </div>
            }
          </div>
        }
      </div>

      @if (showHelp()) {
        <div class="help-overlay" (click)="showHelp.set(false)">
          <div class="help-card" (click)="$event.stopPropagation()">
            <h2>Inventory &amp; Trace Workflow</h2>
            <div class="guide-step">
              <div class="num">1</div>
              <div class="txt"><strong>Scan Barcode:</strong> Scan any LPN, SKU, or location barcode to search stored inventory.</div>
            </div>
            <div class="guide-step">
              <div class="num">2</div>
              <div class="txt"><strong>Inspect Ledger:</strong> Tap any matched pallet to view its full movement history.</div>
            </div>
            <button mat-flat-button color="primary" class="full-width" (click)="showHelp.set(false)">Understood</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .mobile-container {
      min-height: 100%;
      background: var(--mat-sys-background);
      color: var(--mat-sys-on-surface);
      display: flex;
      flex-direction: column;
    }
    .content-body {
      flex: 1;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .section-label {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      letter-spacing: 0.1em;
      margin-bottom: 0.65rem;
      overflow-wrap: anywhere;
    }
    .results-list,
    .ledger-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .pallet-result-card {
      width: 100%;
      box-sizing: border-box;
      text-align: left;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 14px;
      padding: 1rem;
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-height: 48px;

      &.selected {
        border-color: var(--mat-sys-primary);
        background: var(--mat-sys-surface-container-low);
      }
      .result-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        .lpn {
          font-weight: 700;
          font-size: 0.92rem;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .chevron {
          flex-shrink: 0;
          color: var(--mat-sys-on-surface-variant);
        }
      }
      .result-mat {
        font-size: 0.9rem;
        font-weight: 600;
        line-height: 1.35;
        overflow-wrap: anywhere;
      }
      .loc-strip {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 8px;
        background: var(--status-info-bg);
        color: var(--status-info-fg);
        border: 1px solid var(--status-info-border);
        font-size: 0.78rem;
        font-weight: 600;
        line-height: 1.35;

        mat-icon {
          flex-shrink: 0;
          font-size: 16px;
          width: 16px;
          height: 16px;
          margin-top: 1px;
        }

        span {
          overflow-wrap: anywhere;
        }
      }
      .result-sub {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 4px 12px;
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
      }
    }
    .ledger-item {
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-left: 3px solid var(--mat-sys-primary);
      border-radius: 12px;
      padding: 0.85rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 4px;
      .ledger-top {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 4px 8px;
        .evt-type { font-weight: 700; font-size: 0.86rem; color: var(--mat-sys-primary); text-transform: uppercase; }
        .evt-time { font-size: 0.74rem; color: var(--mat-sys-on-surface-variant); }
      }
      .evt-loc { font-size: 0.8rem; color: var(--mat-sys-on-surface); font-weight: 600; overflow-wrap: anywhere; }
      .evt-details { font-size: 0.82rem; color: var(--mat-sys-on-surface-variant); overflow-wrap: anywhere; }
    }
    .empty-ledger {
      padding: 1rem;
      border-radius: 12px;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      color: var(--mat-sys-on-surface-variant);
      font-size: 0.88rem;
    }
    .help-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(8px);
      z-index: 3000;
      display: flex;
      align-items: flex-end;
    }
    .help-card {
      background: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      width: 100%;
      padding: 1.5rem 1.5rem max(1.5rem, env(safe-area-inset-bottom));
      border-radius: 24px 24px 0 0;
      border-top: 1px solid var(--mat-sys-outline-variant);
      h2 { font-size: 1.25rem; font-weight: 700; color: var(--mat-sys-primary); margin: 0 0 1.25rem; }
    }
    .guide-step {
      display: flex;
      gap: 1rem;
      margin-bottom: 1rem;
      align-items: flex-start;
      .num {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: var(--mat-sys-primary);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        flex-shrink: 0;
      }
      .txt { font-size: 0.9rem; color: var(--mat-sys-on-surface-variant); line-height: 1.45; strong { color: var(--mat-sys-on-surface); } }
    }
    .full-width { width: 100%; min-height: 48px !important; }
  `]
})
export class MobileInventoryComponent {
  private inventoryApi = inject(InventoryApiService);
  private mobile = inject(MobileService);
  private snackBar = inject(MatSnackBar);

  results = signal<StoredPalletSearchResultDto[]>([]);
  selectedPallet = signal<StoredPalletSearchResultDto | null>(null);
  history = signal<PalletMovementDto[]>([]);
  isSearching = signal(false);
  isLoadingHistory = signal(false);
  showHelp = signal(false);
  feedback = signal<{ state: 'idle' | 'success' | 'error'; message: string | null }>({
    state: 'idle',
    message: null,
  });

  lookupItem(rawCode: string): void {
    const code = rawCode.trim();
    if (!code) return;

    this.isSearching.set(true);
    this.selectedPallet.set(null);
    this.history.set([]);

    this.inventoryApi.searchStoredPallets(undefined, undefined, code).subscribe({
      next: (items) => {
        this.isSearching.set(false);
        this.results.set(items);

        if (items.length === 0) {
          this.mobile.notifyError();
          this.setFeedback('error', `No stored pallets matched "${code}".`);
          return;
        }

        this.mobile.notifySuccess();
        this.setFeedback('success', `Found ${items.length} pallet(s) matching "${code}".`);

        const exact = items.find(p => p.palletBarcode.toLowerCase() === code.toLowerCase());
        if (exact || items.length === 1) {
          this.loadHistory(exact || items[0]);
        }
      },
      error: () => {
        this.isSearching.set(false);
        this.mobile.notifyError();
        this.snackBar.open('Inventory lookup failed.', 'Close', { panelClass: ['error-snackbar'] });
      },
    });
  }

  loadHistory(pallet: StoredPalletSearchResultDto): void {
    this.selectedPallet.set(pallet);
    this.isLoadingHistory.set(true);
    this.inventoryApi.getPalletHistory(pallet.palletBarcode).subscribe({
      next: (events) => {
        this.history.set(events);
        this.isLoadingHistory.set(false);
      },
      error: () => {
        this.isLoadingHistory.set(false);
        this.snackBar.open('Could not load pallet movement history.', 'Close', { panelClass: ['error-snackbar'] });
      },
    });
  }

  private setFeedback(state: 'success' | 'error', message: string): void {
    this.feedback.set({ state, message });
    setTimeout(() => {
      if (this.feedback().message === message) {
        this.feedback.set({ state: 'idle', message: null });
      }
    }, 3500);
  }
}

import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { MobileService } from '../../../core/services/mobile.service';
import { MobileHeaderComponent } from '../../../shared/components/mobile-header/mobile-header.component';
import { ScanHubComponent } from '../../../shared/components/scan-hub/scan-hub.component';
import { ConfirmationDialogComponent } from '../../../shared/confirmation-dialog/confirmation-dialog.component';
import {
  ComplianceLabelType,
  InventoryApiService,
  StoredPalletSearchResultDto,
} from '../../inventory/inventory-api.service';

interface VasHistoryEntry {
  barcode: string;
  service: string;
  time: string;
}

@Component({
  selector: 'app-mobile-vas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    MobileHeaderComponent,
    ScanHubComponent,
  ],
  template: `
    <div class="mobile-container">
      <app-mobile-header
        title="Value Added Services"
        [subtitle]="vasHistory().length + ' Services Applied'"
        [showHelp]="true"
        (help)="showHelp.set(true)"
      ></app-mobile-header>

      <div class="content-body">
        <app-scan-hub
          title="IDENTIFY PALLET"
          description="Scan a stored pallet LPN to apply Blast Freezing or Compliance Labeling."
          icon="auto_awesome"
          placeholder="Enter Pallet LPN..."
          [feedbackState]="feedback().state"
          [feedbackMessage]="feedback().message"
          (scan)="onItemIdentified($event)"
        ></app-scan-hub>

        @if (activePallet(); as pallet) {
          <div class="vas-panel">
            <div class="pallet-summary">
              <div>
                <div class="lpn font-mono tabular-nums">{{ pallet.palletBarcode }}</div>
                <div class="mat-info">{{ pallet.materialSummary }} • {{ pallet.accountName }}</div>
                <div class="loc-info font-mono">Location: {{ pallet.locationName }}</div>
              </div>
              <button mat-icon-button type="button" (click)="activePallet.set(null)" aria-label="Clear selected pallet">
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <div class="vas-action-block">
              <button
                mat-flat-button
                color="primary"
                type="button"
                class="vas-btn"
                [disabled]="isSubmitting()"
                (click)="applyBlastFreeze(pallet)"
              >
                <mat-icon>ac_unit</mat-icon>
                <span>Record Blast Freeze</span>
              </button>
            </div>

            <div class="label-form">
              <div class="sub-label">COMPLIANCE LABELING</div>
              <div class="label-fields">
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Label Type</mat-label>
                  <mat-select [(ngModel)]="labelType">
                    <mat-option value="Export">Export</mat-option>
                    <mat-option value="Allergen">Allergen</mat-option>
                    <mat-option value="ForeignLanguage">Foreign Language</mat-option>
                  </mat-select>
                </mat-form-field>
                <mat-form-field appearance="outline" subscriptSizing="dynamic">
                  <mat-label>Qty Labeled</mat-label>
                  <input matInput type="number" min="1" [(ngModel)]="quantityLabeled" />
                </mat-form-field>
              </div>
              <button
                mat-stroked-button
                color="primary"
                type="button"
                class="vas-btn"
                [disabled]="isSubmitting() || quantityLabeled < 1"
                (click)="applyLabeling(pallet)"
              >
                <mat-icon>label</mat-icon>
                <span>Record Compliance Labeling</span>
              </button>
            </div>
          </div>
        }

        @if (vasHistory().length > 0) {
          <div class="history-section">
            <div class="section-label">APPLIED THIS SESSION</div>
            <div class="history-list">
              @for (entry of vasHistory(); track $index) {
                <div class="history-item">
                  <div class="icon-wrap"><mat-icon>auto_awesome</mat-icon></div>
                  <div class="history-info">
                    <span class="lpn font-mono tabular-nums">{{ entry.barcode }}</span>
                    <span class="loc">Service: <strong>{{ entry.service }}</strong></span>
                  </div>
                  <span class="time font-mono tabular-nums">{{ entry.time }}</span>
                </div>
              }
            </div>
          </div>
        }
      </div>

      @if (showHelp()) {
        <div class="help-overlay" (click)="showHelp.set(false)">
          <div class="help-card" (click)="$event.stopPropagation()">
            <h2>VAS Workflow</h2>
            <div class="guide-step">
              <div class="num">1</div>
              <div class="txt"><strong>Identify Pallet:</strong> Scan the pallet LPN to load its live location and material summary.</div>
            </div>
            <div class="guide-step">
              <div class="num">2</div>
              <div class="txt"><strong>Execute Service:</strong> Record Blast Freezing or Compliance Labeling directly against the pallet.</div>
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
    .vas-panel {
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px;
      padding: 1.1rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .pallet-summary {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      > div {
        min-width: 0;
        flex: 1;
      }
      .lpn { font-size: 1rem; line-height: 1.35; font-weight: 700; color: var(--mat-sys-primary); overflow-wrap: anywhere; }
      .mat-info { font-size: 0.86rem; line-height: 1.35; color: var(--mat-sys-on-surface); margin-top: 2px; overflow-wrap: anywhere; }
      .loc-info { font-size: 0.78rem; line-height: 1.35; color: var(--mat-sys-on-surface-variant); margin-top: 2px; overflow-wrap: anywhere; }
      button { flex-shrink: 0; }
    }
    .vas-btn {
      width: 100%;
      min-height: 48px !important;
      height: 48px !important;
      border-radius: 12px !important;
    }
    .label-form {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      padding-top: 0.5rem;
      border-top: 1px solid var(--mat-sys-outline-variant);
      .sub-label {
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: var(--mat-sys-on-surface-variant);
      }
      .label-fields {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 104px;
        gap: 0.65rem;
      }
    }
    @media (max-width: 360px) {
      .label-form .label-fields {
        grid-template-columns: 1fr;
      }
    }
    .section-label {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      letter-spacing: 0.1em;
      margin-bottom: 0.65rem;
    }
    .history-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .history-item {
      background: var(--mat-sys-surface);
      padding: 0.9rem 1rem;
      border-radius: 14px;
      display: flex;
      align-items: center;
      gap: 0.9rem;
      border: 1px solid var(--mat-sys-outline-variant);
      .icon-wrap {
        flex-shrink: 0;
        width: 40px;
        height: 40px;
        border-radius: 10px;
        background: var(--status-info-bg);
        color: var(--status-info-fg);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .history-info {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
        .lpn { font-weight: 700; font-size: 0.92rem; overflow-wrap: anywhere; }
        .loc { font-size: 0.8rem; color: var(--mat-sys-on-surface-variant); overflow-wrap: anywhere; }
      }
      .time { flex-shrink: 0; font-size: 0.75rem; color: var(--mat-sys-on-surface-variant); }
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
export class MobileVASComponent {
  private inventoryApi = inject(InventoryApiService);
  private mobile = inject(MobileService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  activePallet = signal<StoredPalletSearchResultDto | null>(null);
  vasHistory = signal<VasHistoryEntry[]>([]);
  labelType: ComplianceLabelType = 'Export';
  quantityLabeled = 1;
  isSubmitting = signal(false);
  showHelp = signal(false);
  feedback = signal<{ state: 'idle' | 'success' | 'error'; message: string | null }>({
    state: 'idle',
    message: null,
  });

  onItemIdentified(rawCode: string): void {
    const code = rawCode.trim();
    if (!code) return;

    this.inventoryApi.searchStoredPallets(undefined, undefined, code).subscribe({
      next: (items) => {
        if (items.length === 0) {
          this.activePallet.set(null);
          this.mobile.notifyError();
          this.setFeedback('error', `Pallet "${code}" not found in storage.`);
          return;
        }
        const match =
          items.find(p => p.palletBarcode.toLowerCase() === code.toLowerCase()) ||
          items[0];
        this.activePallet.set(match);
        this.quantityLabeled = Math.max(1, Math.round(match.quantity || 1));
        this.mobile.notifyScan();
        this.setFeedback('success', `Loaded ${match.palletBarcode}`);
      },
      error: () => {
        this.mobile.notifyError();
        this.snackBar.open('Failed to resolve pallet.', 'Close', { panelClass: ['error-snackbar'] });
      },
    });
  }

  applyBlastFreeze(pallet: StoredPalletSearchResultDto): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Confirm Blast Freeze',
        message: `Record billable Blast Freezing service for pallet ${pallet.palletBarcode}?`,
        confirmButtonText: 'Confirm',
      },
    });

    dialogRef.afterClosed().pipe(filter(r => r === true)).subscribe(() => {
      this.isSubmitting.set(true);
      this.inventoryApi.recordBlastFreeze(pallet.palletId).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.mobile.notifySuccess();
          this.recordDone(pallet.palletBarcode, 'Blast Freeze');
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.setFeedback('error', err.error?.title || 'Could not record blast freeze.');
        },
      });
    });
  }

  applyLabeling(pallet: StoredPalletSearchResultDto): void {
    this.isSubmitting.set(true);
    this.inventoryApi
      .recordLabeling({
        targetId: pallet.palletId,
        targetType: 'Pallet',
        labelType: this.labelType,
        quantityLabeled: Number(this.quantityLabeled),
      })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.mobile.notifySuccess();
          this.recordDone(pallet.palletBarcode, `Label (${this.labelType} × ${this.quantityLabeled})`);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.setFeedback('error', err.error?.title || 'Could not record labeling.');
        },
      });
  }

  private recordDone(barcode: string, service: string): void {
    this.setFeedback('success', `${service} applied to ${barcode}`);
    this.vasHistory.update(h => [
      {
        barcode,
        service,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...h,
    ]);
    this.activePallet.set(null);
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

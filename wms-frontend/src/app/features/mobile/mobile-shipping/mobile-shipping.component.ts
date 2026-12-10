import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { filter } from 'rxjs';
import { MobileService } from '../../../core/services/mobile.service';
import { WarehouseStateService } from '../../../core/services/warehouse-state.service';
import { MobileHeaderComponent } from '../../../shared/components/mobile-header/mobile-header.component';
import { ScanHubComponent } from '../../../shared/components/scan-hub/scan-hub.component';
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';
import { SelectAppointmentDialogComponent } from '../../shipping/select-appointment-dialog/select-appointment-dialog.component';
import { ShippableGroupDto, ShippingApiService } from '../../shipping/shipping-api.service';

interface DispatchHistoryEntry {
  accountName: string;
  shipmentNumber: string;
  time: string;
}

@Component({
  selector: 'app-mobile-shipping',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatSnackBarModule,
    MobileHeaderComponent,
    ScanHubComponent,
    SkeletonLoaderComponent,
  ],
  template: `
    <div class="mobile-container">
      <app-mobile-header
        title="Shipping / Dispatch"
        [subtitle]="groups().length + ' Ready • ' + dispatched().length + ' Dispatched'"
        [showRefresh]="true"
        [showHelp]="true"
        [isLoading]="isLoading()"
        (refresh)="loadShippableGroups()"
        (help)="showHelp.set(true)"
      ></app-mobile-header>

      <div class="content-body">
        <app-scan-hub
          title="DISPATCH SHIPMENT"
          description="Scan an account or tracking reference to filter, or tap Dispatch on a ready order below."
          icon="local_shipping"
          placeholder="Search Account or Order..."
          [feedbackState]="feedback().state"
          [feedbackMessage]="feedback().message"
          (scan)="onScanFilter($event)"
        ></app-scan-hub>

        <div class="queue-section">
          <div class="section-header-row">
            <span class="section-label">READY TO SHIP ({{ filteredGroups().length }})</span>
            @if (filterTerm()) {
              <button mat-button type="button" (click)="filterTerm.set('')">Clear Filter</button>
            }
          </div>

          @if (isLoading()) {
            <app-skeleton-loader type="cards" [count]="3"></app-skeleton-loader>
          } @else if (filteredGroups().length === 0) {
            <div class="empty-card">
              <mat-icon>local_shipping</mat-icon>
              <span>{{ filterTerm() ? 'No ready shipments matched your filter.' : 'No orders are currently ready to ship.' }}</span>
            </div>
          } @else {
            <div class="groups-list">
              @for (group of filteredGroups(); track group.accountId) {
                <div class="ship-card">
                  <div class="ship-top">
                    <span class="account-name">{{ group.accountName }}</span>
                    <span class="ready-pill">Ready</span>
                  </div>
                  <div class="ship-metrics font-mono tabular-nums">
                    <span>{{ group.itemCount }} Pick Lines</span>
                    <span>Total Qty: {{ group.totalQuantity }}</span>
                  </div>
                  <button
                    mat-flat-button
                    color="primary"
                    type="button"
                    class="dispatch-btn"
                    [disabled]="isSubmitting()"
                    (click)="dispatchGroup(group)"
                  >
                    <mat-icon>send</mat-icon>
                    <span>Dispatch Shipment</span>
                  </button>
                </div>
              }
            </div>
          }
        </div>

        @if (dispatched().length > 0) {
          <div class="history-section">
            <div class="section-label">DISPATCHED THIS SESSION</div>
            <div class="history-list">
              @for (entry of dispatched(); track $index) {
                <div class="history-item">
                  <div class="icon-wrap"><mat-icon>local_shipping</mat-icon></div>
                  <div class="history-info">
                    <span class="lpn">{{ entry.accountName }}</span>
                    <span class="loc font-mono">{{ entry.shipmentNumber }}</span>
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
            <h2>Shipping Workflow</h2>
            <div class="guide-step">
              <div class="num">1</div>
              <div class="txt"><strong>Select Order:</strong> Review orders with confirmed picks ready for outbound dispatch.</div>
            </div>
            <div class="guide-step">
              <div class="num">2</div>
              <div class="txt"><strong>Assign Dock Appointment:</strong> Tap Dispatch Shipment and pick the outbound dock appointment.</div>
            </div>
            <div class="guide-step">
              <div class="num">3</div>
              <div class="txt"><strong>Finalize:</strong> Inventory and withdrawal records update automatically upon dispatch.</div>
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
    .section-header-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px 10px;
      margin-bottom: 0.65rem;
    }
    .section-label {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      letter-spacing: 0.1em;
    }
    .groups-list,
    .history-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .ship-card {
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;

      .ship-top {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 6px 10px;
        .account-name {
          min-width: 0;
          flex: 1;
          font-weight: 700;
          font-size: 1rem;
          overflow-wrap: anywhere;
        }
        .ready-pill {
          flex-shrink: 0;
          font-size: 0.72rem;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 6px;
          text-transform: uppercase;
          background: var(--status-success-bg);
          color: var(--status-success-fg);
          border: 1px solid var(--status-success-border);
        }
      }
      .ship-metrics {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 4px 12px;
        font-size: 0.82rem;
        color: var(--mat-sys-on-surface-variant);
      }
      .dispatch-btn {
        min-height: 48px !important;
        height: 48px !important;
        border-radius: 12px !important;
      }
    }
    .empty-card {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 1rem;
      border-radius: 12px;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      color: var(--mat-sys-on-surface-variant);
      font-size: 0.88rem;
      mat-icon { color: var(--mat-sys-primary); }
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
        .lpn { font-weight: 700; font-size: 0.95rem; overflow-wrap: anywhere; }
        .loc { font-size: 0.78rem; color: var(--mat-sys-on-surface-variant); overflow-wrap: anywhere; }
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
export class MobileShippingComponent implements OnInit {
  private shippingApi = inject(ShippingApiService);
  private warehouseState = inject(WarehouseStateService);
  private mobile = inject(MobileService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  groups = signal<ShippableGroupDto[]>([]);
  dispatched = signal<DispatchHistoryEntry[]>([]);
  filterTerm = signal('');
  isLoading = signal(true);
  isSubmitting = signal(false);
  showHelp = signal(false);
  feedback = signal<{ state: 'idle' | 'success' | 'error'; message: string | null }>({
    state: 'idle',
    message: null,
  });

  filteredGroups = computed(() => {
    const q = this.filterTerm().trim().toLowerCase();
    if (!q) return this.groups();
    return this.groups().filter(g => g.accountName.toLowerCase().includes(q));
  });

  constructor() {
    effect(() => {
      if (this.warehouseState.selectedWarehouseId()) {
        this.loadShippableGroups();
      }
    });
  }

  ngOnInit(): void {
    if (!this.warehouseState.selectedWarehouseId()) {
      this.isLoading.set(false);
    }
  }

  loadShippableGroups(): void {
    if (!this.warehouseState.selectedWarehouseId()) {
      this.isLoading.set(false);
      return;
    }
    this.isLoading.set(true);
    this.shippingApi.getShippableGroups().subscribe({
      next: (data) => {
        this.groups.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.snackBar.open('Failed to load shippable orders.', 'Close', { panelClass: ['error-snackbar'] });
      },
    });
  }

  onScanFilter(raw: string): void {
    const code = raw.trim();
    if (!code) return;
    this.filterTerm.set(code);
    const matches = this.filteredGroups();

    if (matches.length === 0) {
      this.mobile.notifyError();
      this.setFeedback('error', `No ready orders matched "${code}".`);
    } else if (matches.length === 1) {
      this.mobile.notifyScan();
      this.setFeedback('success', `Matched ${matches[0].accountName}`);
      this.dispatchGroup(matches[0]);
    } else {
      this.mobile.notifyScan();
      this.setFeedback('success', `${matches.length} orders matched "${code}".`);
    }
  }

  dispatchGroup(group: ShippableGroupDto): void {
    const dialogRef = this.dialog.open(SelectAppointmentDialogComponent, {
      width: '92vw',
      maxWidth: '480px',
      data: { group },
    });

    dialogRef.afterClosed().pipe(filter(r => !!r)).subscribe((result) => {
      const shipmentNumber = `SHIP-${Date.now()}`;
      this.isSubmitting.set(true);

      this.shippingApi
        .shipGoods({
          appointmentId: result.appointmentId,
          shipmentNumber,
          pickTransactionIds: group.pickTransactionIds,
        })
        .subscribe({
          next: () => {
            this.isSubmitting.set(false);
            this.mobile.notifySuccess();
            this.setFeedback('success', `Dispatched ${group.accountName} (${shipmentNumber})`);
            this.dispatched.update(h => [
              {
                accountName: group.accountName,
                shipmentNumber,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
              ...h,
            ]);
            this.filterTerm.set('');
            this.loadShippableGroups();
          },
          error: (err) => {
            this.isSubmitting.set(false);
            this.mobile.notifyError();
            this.setFeedback('error', err.error?.detail || err.error?.title || 'Shipment failed.');
          },
        });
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

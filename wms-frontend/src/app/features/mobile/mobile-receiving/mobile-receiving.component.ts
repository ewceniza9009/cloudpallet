import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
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
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';
import { ConfirmationDialogComponent } from '../../../shared/confirmation-dialog/confirmation-dialog.component';
import {
  InventoryApiService,
  MaterialDto,
  PalletDetailDto,
  PalletLineDetailDto,
  PalletTypeDto,
  ReceivingSessionDetailDto,
  ReceivingSessionDto,
} from '../../inventory/inventory-api.service';

@Component({
  selector: 'app-mobile-receiving',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    DatePipe,
    FormsModule,
    MatButtonModule,
    MatCardModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSnackBarModule,
    MobileHeaderComponent,
    SkeletonLoaderComponent,
  ],
  template: `
    <div class="mobile-container">
      <app-mobile-header
        [title]="activeSession() ? 'Receiving Session' : 'Goods Receiving'"
        [subtitle]="
          activeSession()
            ? activeSession()!.pallets.length + ' Pallets in Session'
            : sessions().length + ' Sessions Loaded'
        "
        [showRefresh]="true"
        [showHelp]="true"
        [isLoading]="isLoading()"
        (refresh)="activeSession() ? reloadActiveSession() : loadSessions()"
        (help)="showHelp.set(true)"
      ></app-mobile-header>

      <div class="content-body">
        @if (!activeSession()) {
          <div class="queue-header-bar">
            <span class="section-label">RECEIVING SESSIONS</span>
            <button mat-stroked-button color="primary" type="button" (click)="goToNewSession()">
              <mat-icon>add</mat-icon>
              <span>New Session</span>
            </button>
          </div>

          @if (isLoading()) {
            <app-skeleton-loader type="cards" [count]="4"></app-skeleton-loader>
          } @else if (sessions().length === 0) {
            <div class="empty-card">
              <mat-icon>inventory_2</mat-icon>
              <h3>No Receiving Sessions</h3>
              <p>Start a new receiving session to weigh and label inbound pallets.</p>
              <button mat-flat-button color="primary" type="button" (click)="goToNewSession()">
                <mat-icon>add</mat-icon>
                <span>Start New Session</span>
              </button>
            </div>
          } @else {
            <div class="session-list">
              @for (s of sessions(); track s.receivingId) {
                <button type="button" class="session-card" (click)="openSession(s.receivingId)">
                  <div class="session-top">
                    <span class="supplier">{{ s.supplierName }}</span>
                    <span class="status-badge" [ngClass]="'status-' + s.status.toLowerCase()">
                      {{ s.status }}
                    </span>
                  </div>
                  <div class="session-meta font-mono tabular-nums">
                    <span>Plate: {{ s.licensePlate || 'N/A' }}</span>
                    <span>{{ s.palletCount }} Pallets</span>
                  </div>
                  <div class="session-time font-mono tabular-nums">
                    {{ s.timestamp | date: 'medium' }}
                  </div>
                </button>
              }
            </div>
          }
        } @else {
          <div class="session-toolbar">
            <button mat-stroked-button type="button" (click)="closeSessionView()">
              <mat-icon>arrow_back</mat-icon>
              <span>All Sessions</span>
            </button>
            <button
              mat-flat-button
              color="primary"
              type="button"
              [disabled]="isSubmitting()"
              (click)="completeSession()"
            >
              <mat-icon>done_all</mat-icon>
              <span>Complete</span>
            </button>
          </div>

          <div class="add-pallet-bar">
            <mat-form-field appearance="outline" class="pallet-type-select" subscriptSizing="dynamic">
              <mat-label>Pallet Type</mat-label>
              <mat-select [ngModel]="selectedPalletTypeId()" (ngModelChange)="selectedPalletTypeId.set($event)">
                @for (pt of palletTypes(); track pt.id) {
                  <mat-option [value]="pt.id">{{ pt.name }} ({{ pt.tareWeight }} kg)</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button
              mat-flat-button
              color="primary"
              type="button"
              class="add-pallet-btn"
              [disabled]="!selectedPalletTypeId() || isSubmitting()"
              (click)="addPallet()"
            >
              <mat-icon>add</mat-icon>
              <span>Add Pallet</span>
            </button>
          </div>

          @if (isLoading()) {
            <app-skeleton-loader type="cards" [count]="3"></app-skeleton-loader>
          } @else {
            @for (pallet of activeSession()!.pallets; track pallet.id) {
              <div class="pallet-card">
                <div class="pallet-header">
                  <div class="pallet-title-wrap">
                    <span class="pallet-number font-mono tabular-nums">Pallet #{{ pallet.palletNumber }}</span>
                    <span class="pallet-type">{{ pallet.palletTypeName }} (Tare {{ pallet.tareWeight }} kg)</span>
                  </div>
                  <span class="line-count font-mono tabular-nums">{{ pallet.lines.length }} lines</span>
                </div>

                <button
                  mat-stroked-button
                  color="primary"
                  type="button"
                  class="add-item-toggle-btn"
                  [disabled]="isSubmitting()"
                  (click)="openAddItem(pallet)"
                >
                  <mat-icon>{{ addingLinePalletId() === pallet.id ? 'close' : 'add' }}</mat-icon>
                  <span>{{ addingLinePalletId() === pallet.id ? 'Close Item Picker' : 'Add Item to Pallet' }}</span>
                </button>

                @if (addingLinePalletId() === pallet.id) {
                  <div class="add-item-panel">
                    <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
                      <mat-label>Search SKU or material name...</mat-label>
                      <input
                        matInput
                        [ngModel]="materialSearchTerm()"
                        (ngModelChange)="onMaterialSearchChange($event)"
                        placeholder="Type SKU or product name..."
                      />
                      @if (materialSearchTerm()) {
                        <button
                          mat-icon-button
                          matSuffix
                          type="button"
                          (click)="onMaterialSearchChange('')"
                          aria-label="Clear material search"
                        >
                          <mat-icon>close</mat-icon>
                        </button>
                      } @else {
                        <mat-icon matSuffix>search</mat-icon>
                      }
                    </mat-form-field>

                    @if (isLoadingMaterials()) {
                      <app-skeleton-loader type="cards" [count]="2"></app-skeleton-loader>
                    } @else if (materials().length === 0) {
                      <div class="no-materials">No materials matched your search.</div>
                    } @else {
                      <div class="material-picker-list">
                        @for (mat of materials(); track mat.id) {
                          <button
                            type="button"
                            class="material-option-btn"
                            [disabled]="isSubmitting()"
                            (click)="addMaterialToPallet(pallet, mat)"
                          >
                            <div class="mat-option-info">
                              <span class="mat-option-name">{{ mat.name }}</span>
                              <span class="mat-option-meta font-mono">{{ mat.sku }} • {{ mat.materialType }}</span>
                            </div>
                            <span class="mat-option-add">+ Add</span>
                          </button>
                        }
                      </div>
                    }
                  </div>
                }

                @if (pallet.lines.length === 0) {
                  <div class="no-lines">No material lines on this pallet yet. Tap "Add Item to Pallet" above to weigh an item.</div>
                } @else {
                  <div class="lines-list">
                    @for (line of pallet.lines; track line.palletLineId) {
                      <div class="line-row" [class.is-processed]="line.status === 'Processed'">
                        <div class="line-main">
                          <span class="line-mat">{{ line.materialName }}</span>
                          <span class="status-badge" [ngClass]="line.status === 'Processed' ? 'completed' : 'pending'">
                            {{ line.status }}
                          </span>
                        </div>
                        <div class="line-meta font-mono tabular-nums">
                          <span>Qty: {{ line.quantity }}</span>
                          @if (line.status === 'Processed') {
                            <span>Net: {{ line.netWeight }} kg</span>
                            <span>LPN: {{ line.barcode }}</span>
                          }
                        </div>

                        @if (line.status === 'Pending') {
                          <div class="line-actions">
                            <button
                              mat-flat-button
                              color="primary"
                              type="button"
                              class="process-btn"
                              (click)="startProcessLine(pallet, line)"
                            >
                              <mat-icon>scale</mat-icon>
                              <span>Weigh & Generate LPN</span>
                            </button>
                            <button
                              mat-icon-button
                              color="warn"
                              type="button"
                              class="remove-line-btn"
                              [disabled]="isSubmitting()"
                              (click)="removePendingLine(pallet, line)"
                              aria-label="Remove pending line"
                            >
                              <mat-icon>delete_outline</mat-icon>
                            </button>
                          </div>
                        }
                      </div>

                      @if (editingLine()?.palletLineId === line.palletLineId) {
                        <div class="process-form-card">
                          <div class="form-title">Process: {{ line.materialName }}</div>
                          <div class="form-grid">
                            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                              <mat-label>Batch / Lot #</mat-label>
                              <input matInput [(ngModel)]="batchNumber" />
                            </mat-form-field>
                            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                              <mat-label>Quantity</mat-label>
                              <input matInput type="number" [(ngModel)]="quantity" />
                            </mat-form-field>
                            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                              <mat-label>Manufacture Date</mat-label>
                              <input matInput type="date" [(ngModel)]="manufactureDate" />
                            </mat-form-field>
                            <mat-form-field appearance="outline" subscriptSizing="dynamic">
                              <mat-label>Expiry Date (Optional)</mat-label>
                              <input matInput type="date" [(ngModel)]="expiryDate" />
                            </mat-form-field>
                          </div>

                          <div class="scale-row">
                            <mat-form-field appearance="outline" class="weight-input" subscriptSizing="dynamic">
                              <mat-label>Gross Weight (kg)</mat-label>
                              <input matInput type="number" [(ngModel)]="grossWeight" />
                            </mat-form-field>
                            <button
                              mat-stroked-button
                              color="primary"
                              type="button"
                              class="scale-btn"
                              [disabled]="isWeighing()"
                              (click)="captureScaleWeight()"
                            >
                              <mat-icon>monitor_weight</mat-icon>
                              <span>{{ isWeighing() ? 'Reading...' : 'Capture Scale' }}</span>
                            </button>
                          </div>

                          <div class="form-actions">
                            <button mat-button type="button" (click)="cancelProcessLine()">Cancel</button>
                            <button
                              mat-flat-button
                              color="primary"
                              type="button"
                              [disabled]="isSubmitting() || !batchNumber || !quantity || !grossWeight"
                              (click)="submitProcessLine()"
                            >
                              <mat-icon>qr_code</mat-icon>
                              <span>Process & Generate LPN</span>
                            </button>
                          </div>
                        </div>
                      }
                    }
                  </div>
                }
              </div>
            }
          }
        }
      </div>

      @if (showHelp()) {
        <div class="help-overlay" (click)="showHelp.set(false)">
          <div class="help-card" (click)="$event.stopPropagation()">
            <h2>Receiving Workflow</h2>
            <div class="guide-step">
              <div class="num">1</div>
              <div class="txt"><strong>Select or Create Session:</strong> Open an active receiving session or start a new one.</div>
            </div>
            <div class="guide-step">
              <div class="num">2</div>
              <div class="txt"><strong>Add Pallet &amp; Item:</strong> Add a pallet if needed, then tap <strong>Add Item to Pallet</strong> to pick the material/SKU.</div>
            </div>
            <div class="guide-step">
              <div class="num">3</div>
              <div class="txt"><strong>Weigh &amp; Generate LPN:</strong> Capture gross weight from the scale (or type it manually) and submit to generate the pallet LPN.</div>
            </div>
            <div class="guide-step">
              <div class="num">4</div>
              <div class="txt"><strong>Complete:</strong> Tap Complete once all pallets are processed to post inventory.</div>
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
      gap: 1rem;
    }
    .queue-header-bar,
    .session-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .section-label {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      letter-spacing: 0.1em;
    }
    .session-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .session-card {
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
      gap: 6px;
      min-height: 48px;

      &:hover {
        border-color: var(--mat-sys-primary);
      }
      .session-top {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 6px 10px;
        .supplier {
          min-width: 0;
          font-weight: 700;
          font-size: 1rem;
          overflow-wrap: anywhere;
        }
        .status-badge {
          flex-shrink: 0;
        }
      }
      .session-meta {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 4px 12px;
        font-size: 0.82rem;
        color: var(--mat-sys-on-surface-variant);
      }
      .session-time {
        font-size: 0.75rem;
        color: var(--mat-sys-on-surface-variant);
      }
    }
    .add-pallet-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      .pallet-type-select {
        flex: 1 1 180px;
        min-width: 0;
      }
      .add-pallet-btn {
        flex-shrink: 0;
        height: 56px;
        min-height: 56px;
        border-radius: 10px;
      }
    }
    .pallet-card {
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .pallet-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px 10px;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      padding-bottom: 0.65rem;
      .pallet-title-wrap {
        min-width: 0;
        flex: 1;
      }
      .pallet-number {
        display: block;
        font-weight: 700;
        font-size: 0.98rem;
        overflow-wrap: anywhere;
      }
      .pallet-type {
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
        overflow-wrap: anywhere;
      }
      .line-count {
        flex-shrink: 0;
        font-size: 0.76rem;
        color: var(--mat-sys-primary);
        font-weight: 700;
      }
    }
    .add-item-toggle-btn {
      width: 100%;
      min-height: 44px;
      border-radius: 10px;
    }
    .add-item-panel {
      background: var(--mat-sys-surface-container-low);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .material-picker-list {
      max-height: 220px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .material-option-btn {
      width: 100%;
      box-sizing: border-box;
      text-align: left;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 10px;
      padding: 0.65rem 0.75rem;
      color: var(--mat-sys-on-surface);
      font-family: inherit;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      min-height: 48px;

      &:hover:not(:disabled) {
        border-color: var(--mat-sys-primary);
      }

      .mat-option-info {
        min-width: 0;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .mat-option-name {
        font-size: 0.88rem;
        font-weight: 600;
        line-height: 1.3;
        overflow-wrap: anywhere;
      }
      .mat-option-meta {
        font-size: 0.74rem;
        color: var(--mat-sys-on-surface-variant);
        overflow-wrap: anywhere;
      }
      .mat-option-add {
        flex-shrink: 0;
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--mat-sys-primary);
      }
    }
    .no-materials {
      font-size: 0.82rem;
      color: var(--mat-sys-on-surface-variant);
      text-align: center;
      padding: 0.75rem 0.5rem;
    }
    .no-lines {
      font-size: 0.85rem;
      color: var(--mat-sys-on-surface-variant);
      padding: 0.25rem 0;
      line-height: 1.4;
    }
    .lines-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .line-row {
      background: var(--mat-sys-surface-container-low);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      padding: 0.85rem;
      display: flex;
      flex-direction: column;
      gap: 6px;
      &.is-processed { border-color: var(--status-success-border); }
      .line-main {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 6px 10px;
        .line-mat {
          min-width: 0;
          flex: 1;
          font-weight: 600;
          font-size: 0.9rem;
          overflow-wrap: anywhere;
        }
        .status-badge {
          flex-shrink: 0;
        }
      }
      .line-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 12px;
        font-size: 0.78rem;
        color: var(--mat-sys-on-surface-variant);
        span {
          overflow-wrap: anywhere;
        }
      }
      .line-actions {
        margin-top: 4px;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .process-btn {
        flex: 1;
        min-height: 44px;
        border-radius: 10px;
      }
      .remove-line-btn {
        flex-shrink: 0;
        width: 44px;
        height: 44px;
        border-radius: 10px;
        border: 1px solid var(--status-danger-border);
        background: var(--status-danger-bg);
        color: var(--status-danger-fg);
      }
    }
    .process-form-card {
      background: var(--mat-sys-surface-container);
      border: 1px solid var(--mat-sys-primary);
      border-radius: 12px;
      padding: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      .form-title {
        font-weight: 700;
        font-size: 0.92rem;
        color: var(--mat-sys-primary);
        overflow-wrap: anywhere;
      }
      .form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0.65rem;
      }
      .scale-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        .weight-input {
          flex: 1 1 150px;
          min-width: 0;
        }
        .scale-btn {
          flex-shrink: 0;
          height: 56px;
          min-height: 56px;
        }
      }
      .form-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        button { min-height: 44px; }
      }
    }
    @media (max-width: 420px) {
      .process-form-card .form-grid {
        grid-template-columns: 1fr;
      }
    }
    .empty-card {
      text-align: center;
      padding: 2.5rem 1.25rem;
      border-radius: 16px;
      background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.65rem;
      mat-icon { font-size: 2.5rem; width: 2.5rem; height: 2.5rem; color: var(--mat-sys-primary); }
      h3 { margin: 0; font-size: 1.05rem; font-weight: 700; }
      p { margin: 0 0 0.5rem; font-size: 0.88rem; color: var(--mat-sys-on-surface-variant); }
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
export class MobileReceivingComponent implements OnInit {
  private inventoryApi = inject(InventoryApiService);
  private mobile = inject(MobileService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private router = inject(Router);

  sessions = signal<ReceivingSessionDto[]>([]);
  activeSession = signal<ReceivingSessionDetailDto | null>(null);
  palletTypes = signal<PalletTypeDto[]>([]);
  selectedPalletTypeId = signal<string>('');

  addingLinePalletId = signal<string | null>(null);
  materialSearchTerm = signal('');
  materials = signal<MaterialDto[]>([]);
  isLoadingMaterials = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  editingPallet = signal<PalletDetailDto | null>(null);
  editingLine = signal<PalletLineDetailDto | null>(null);

  batchNumber = '';
  quantity = 1;
  manufactureDate = new Date().toISOString().slice(0, 10);
  expiryDate = '';
  grossWeight: number | null = null;

  isLoading = signal(true);
  isSubmitting = signal(false);
  isWeighing = signal(false);
  showHelp = signal(false);

  ngOnInit(): void {
    this.loadSessions();
    this.loadPalletTypes();
  }

  loadSessions(): void {
    this.isLoading.set(true);
    this.inventoryApi.getReceivingSessions(1, 20, '', null).subscribe({
      next: (res) => {
        this.sessions.set(res.items);
        this.isLoading.set(false);
      },
      error: () => {
        this.snackBar.open('Failed to load receiving sessions.', 'Close', { panelClass: ['error-snackbar'] });
        this.isLoading.set(false);
      },
    });
  }

  loadPalletTypes(): void {
    this.inventoryApi.getPalletTypes().subscribe({
      next: (types) => {
        this.palletTypes.set(types);
        if (types.length > 0 && !this.selectedPalletTypeId()) {
          this.selectedPalletTypeId.set(types[0].id);
        }
      },
    });
  }

  openSession(receivingId: string): void {
    this.isLoading.set(true);
    this.inventoryApi.getReceivingSessionById(receivingId).subscribe({
      next: (detail) => {
        this.activeSession.set(detail);
        this.isLoading.set(false);
      },
      error: () => {
        this.snackBar.open('Could not load session details.', 'Close', { panelClass: ['error-snackbar'] });
        this.isLoading.set(false);
      },
    });
  }

  reloadActiveSession(): void {
    const current = this.activeSession();
    if (current) {
      this.openSession(current.receivingId);
    }
  }

  closeSessionView(): void {
    this.activeSession.set(null);
    this.addingLinePalletId.set(null);
    this.editingLine.set(null);
    this.editingPallet.set(null);
    this.loadSessions();
  }

  openAddItem(pallet: PalletDetailDto): void {
    if (this.addingLinePalletId() === pallet.id) {
      this.addingLinePalletId.set(null);
      return;
    }
    this.addingLinePalletId.set(pallet.id);
    this.materialSearchTerm.set('');
    this.searchMaterials('');
  }

  onMaterialSearchChange(term: string): void {
    this.materialSearchTerm.set(term);
    if (this.searchTimer) {
      clearTimeout(this.searchTimer);
    }
    this.searchTimer = setTimeout(() => {
      this.searchMaterials(term);
    }, 200);
  }

  private searchMaterials(term: string): void {
    this.isLoadingMaterials.set(true);
    this.inventoryApi.searchMaterials(term.trim() || null, 1, 25).subscribe({
      next: (res) => {
        this.materials.set(res.items);
        this.isLoadingMaterials.set(false);
      },
      error: () => {
        this.isLoadingMaterials.set(false);
        this.snackBar.open('Failed to search materials.', 'Close', { panelClass: ['error-snackbar'] });
      },
    });
  }

  addMaterialToPallet(pallet: PalletDetailDto, material: MaterialDto): void {
    const session = this.activeSession();
    if (!session) return;

    this.isSubmitting.set(true);
    this.inventoryApi.addLineToPallet(session.receivingId, pallet.id, material.id).subscribe({
      next: () => {
        this.addingLinePalletId.set(null);
        this.mobile.notifyScan();
        this.inventoryApi.getReceivingSessionById(session.receivingId).subscribe({
          next: (detail) => {
            this.isSubmitting.set(false);
            this.activeSession.set(detail);
            const updatedPallet = detail.pallets.find(p => p.id === pallet.id);
            const pendingMatches = updatedPallet?.lines.filter(
              l => l.materialId === material.id && l.status === 'Pending'
            );
            const newLine = pendingMatches?.[pendingMatches.length - 1];
            if (updatedPallet && newLine) {
              this.startProcessLine(updatedPallet, newLine);
            }
          },
          error: () => {
            this.isSubmitting.set(false);
            this.snackBar.open('Item added, but failed to refresh pallet.', 'Close', {
              panelClass: ['warning-snackbar'],
            });
          },
        });
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.mobile.notifyError();
        this.snackBar.open(err.error?.detail || err.error?.title || 'Failed to add item to pallet.', 'Close', {
          panelClass: ['error-snackbar'],
        });
      },
    });
  }

  removePendingLine(pallet: PalletDetailDto, line: PalletLineDetailDto): void {
    const session = this.activeSession();
    if (!session) return;

    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Remove Pending Line',
        message: `Remove "${line.materialName}" from Pallet #${pallet.palletNumber}?`,
        confirmButtonText: 'Remove',
      },
    });

    dialogRef.afterClosed().pipe(filter(r => r === true)).subscribe(() => {
      this.isSubmitting.set(true);
      this.inventoryApi.deletePalletLine(session.receivingId, pallet.id, line.palletLineId).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          if (this.editingLine()?.palletLineId === line.palletLineId) {
            this.cancelProcessLine();
          }
          this.reloadActiveSession();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.snackBar.open(err.error?.title || 'Failed to remove line.', 'Close', {
            panelClass: ['error-snackbar'],
          });
        },
      });
    });
  }

  goToNewSession(): void {
    this.router.navigate(['/receiving/new']);
  }

  addPallet(): void {
    const session = this.activeSession();
    const ptId = this.selectedPalletTypeId();
    if (!session || !ptId) return;

    this.isSubmitting.set(true);
    this.inventoryApi
      .addPalletToReceiving({ receivingId: session.receivingId, palletTypeId: ptId, isCrossDock: false })
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.mobile.notifySuccess();
          this.snackBar.open('Pallet added to session.', 'OK', { duration: 2500, panelClass: ['success-snackbar'] });
          this.reloadActiveSession();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.snackBar.open(err.error?.title || 'Failed to add pallet.', 'Close', { panelClass: ['error-snackbar'] });
        },
      });
  }

  startProcessLine(pallet: PalletDetailDto, line: PalletLineDetailDto): void {
    this.editingPallet.set(pallet);
    this.editingLine.set(line);
    this.batchNumber = line.batchNumber || `BATCH-${Date.now().toString().slice(-6)}`;
    this.quantity = line.quantity || 1;
    this.manufactureDate = line.dateOfManufacture
      ? line.dateOfManufacture.slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    this.expiryDate = line.expiryDate ? line.expiryDate.slice(0, 10) : '';
    this.grossWeight = null;
  }

  cancelProcessLine(): void {
    this.editingPallet.set(null);
    this.editingLine.set(null);
  }

  captureScaleWeight(): void {
    this.isWeighing.set(true);
    this.inventoryApi.getScaleWeight().subscribe({
      next: (w) => {
        this.grossWeight = w.value;
        this.isWeighing.set(false);
        this.mobile.notifyScan();
      },
      error: () => {
        this.isWeighing.set(false);
        this.mobile.notifyError();
        this.snackBar.open('Scale read failed. Enter weight manually.', 'Close', { panelClass: ['warning-snackbar'] });
      },
    });
  }

  submitProcessLine(): void {
    const session = this.activeSession();
    const pallet = this.editingPallet();
    const line = this.editingLine();
    if (!session || !pallet || !line || !this.grossWeight) return;

    this.isSubmitting.set(true);
    this.inventoryApi
      .processPalletLine({
        receivingId: session.receivingId,
        palletId: pallet.id,
        palletLineId: line.palletLineId,
        materialId: line.materialId,
        quantity: Number(this.quantity),
        batchNumber: this.batchNumber.trim(),
        dateOfManufacture: new Date(this.manufactureDate).toISOString(),
        expiryDate: this.expiryDate ? new Date(this.expiryDate).toISOString() : null,
        grossWeight: Number(this.grossWeight),
      })
      .subscribe({
        next: (barcode) => {
          this.isSubmitting.set(false);
          this.mobile.notifySuccess();
          this.snackBar.open(`Processed! LPN: ${barcode}`, 'OK', { duration: 4000, panelClass: ['success-snackbar'] });
          this.cancelProcessLine();
          this.reloadActiveSession();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.snackBar.open(err.error?.detail || err.error?.title || 'Failed to process line.', 'Close', {
            panelClass: ['error-snackbar'],
          });
        },
      });
  }

  completeSession(): void {
    const session = this.activeSession();
    if (!session) return;

    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Complete Receiving Session',
        message: 'Finalize this receiving session and post processed pallets into inventory?',
        confirmButtonText: 'Complete',
      },
    });

    dialogRef.afterClosed().pipe(filter(r => r === true)).subscribe(() => {
      this.isSubmitting.set(true);
      this.inventoryApi.completeReceivingSession(session.receivingId).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.mobile.notifySuccess();
          this.snackBar.open('Receiving session completed.', 'OK', { duration: 4000, panelClass: ['success-snackbar'] });
          this.closeSessionView();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.snackBar.open(err.error?.detail || err.error?.title || 'Failed to complete session.', 'Close', {
            panelClass: ['error-snackbar'],
          });
        },
      });
    });
  }
}

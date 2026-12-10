import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { filter, forkJoin } from 'rxjs';
import { MobileService } from '../../../core/services/mobile.service';
import { WarehouseStateService } from '../../../core/services/warehouse-state.service';
import {
  InventoryApiService,
  LocationDto,
  PutawayTaskDto,
} from '../../inventory/inventory-api.service';
import { MobileHeaderComponent } from '../../../shared/components/mobile-header/mobile-header.component';
import { ScanHubComponent } from '../../../shared/components/scan-hub/scan-hub.component';
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';
import { ConfirmationDialogComponent } from '../../../shared/confirmation-dialog/confirmation-dialog.component';

interface PutawayHistoryEntry {
  lpn: string;
  location: string;
  time: string;
}

@Component({
  selector: 'app-mobile-putaway',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatSnackBarModule,
    MobileHeaderComponent,
    ScanHubComponent,
    SkeletonLoaderComponent,
  ],
  template: `
    <div class="mobile-container">
      <app-mobile-header
        title="Putaway / Transfer"
        [subtitle]="tasks().length + ' Pending • ' + history().length + ' Done'"
        [showRefresh]="true"
        [showHelp]="true"
        [isLoading]="isLoading()"
        (refresh)="loadData()"
        (help)="showHelp.set(true)"
      ></app-mobile-header>

      <div class="content-body">
        <app-scan-hub
          [title]="activeTask() ? 'SCAN TARGET BIN' : 'SCAN PALLET LPN'"
          [description]="
            activeTask()
              ? 'Move pallet ' + activeTask()!.palletBarcode + ' to ' + activeTask()!.suggestedLocation + ' and scan the bin barcode.'
              : 'Scan a pallet LPN or tap a pending task below.'
          "
          [icon]="activeTask() ? 'location_on' : 'pallet'"
          [placeholder]="activeTask() ? 'Enter Location Barcode...' : 'Enter Pallet LPN...'"
          [feedbackState]="feedback().state"
          [feedbackMessage]="feedback().message"
          (scan)="processInput($event)"
        ></app-scan-hub>

        @if (activeTask(); as task) {
          <div class="active-state">
            <div class="state-card">
              <div class="state-header">
                <div>
                  <span class="label">ACTIVE PALLET</span>
                  <div class="value font-mono tabular-nums">{{ task.palletBarcode }}</div>
                </div>
                <button mat-stroked-button type="button" (click)="clearActiveTask()">
                  <mat-icon>close</mat-icon>
                  <span>Cancel</span>
                </button>
              </div>

              <div class="state-meta">
                <div class="meta-row">
                  <span class="meta-label">Contents</span>
                  <span class="meta-val">{{ task.contents }}</span>
                </div>
                <div class="meta-row">
                  <span class="meta-label">Current</span>
                  <span class="meta-val font-mono">{{ task.currentLocation }}</span>
                </div>
                <div class="meta-row highlight">
                  <span class="meta-label">Suggested Bin</span>
                  <span class="meta-val font-mono">{{ task.suggestedLocation }}</span>
                </div>
              </div>

              <div class="state-actions">
                <button
                  mat-flat-button
                  color="primary"
                  type="button"
                  class="action-btn"
                  [disabled]="isSubmitting()"
                  (click)="confirmSuggestedBin(task)"
                >
                  <mat-icon>check_circle</mat-icon>
                  <span>Confirm Suggested Bin</span>
                </button>
                <button
                  mat-stroked-button
                  type="button"
                  class="action-btn"
                  [disabled]="isSubmitting()"
                  (click)="blastFreeze(task)"
                >
                  <mat-icon>ac_unit</mat-icon>
                  <span>Blast Freeze</span>
                </button>
              </div>
            </div>
          </div>
        }

        <div class="queue-section">
          <div class="section-label">PENDING PUTAWAY QUEUE ({{ tasks().length }})</div>

          @if (isLoading()) {
            <app-skeleton-loader type="cards" [count]="3"></app-skeleton-loader>
          } @else if (tasks().length === 0) {
            <div class="empty-card">
              <mat-icon>check_circle_outline</mat-icon>
              <span>No pending putaway tasks for this warehouse.</span>
            </div>
          } @else {
            <div class="queue-list">
              @for (task of tasks(); track task.palletId) {
                <button
                  type="button"
                  class="queue-card"
                  [class.selected]="activeTask()?.palletId === task.palletId"
                  (click)="selectTask(task)"
                >
                  <div class="queue-top">
                    <span class="lpn font-mono tabular-nums">{{ task.palletBarcode }}</span>
                    <mat-icon class="chevron" aria-hidden="true">chevron_right</mat-icon>
                  </div>
                  <div class="queue-contents">{{ task.contents }}</div>
                  <div class="queue-route">
                    <div class="route-row">
                      <span class="route-tag">FROM</span>
                      <span class="route-val font-mono">{{ task.currentLocation }}</span>
                    </div>
                    <div class="route-row dest">
                      <span class="route-tag">TO</span>
                      <span class="route-val font-mono">{{ task.suggestedLocation }}</span>
                    </div>
                  </div>
                </button>
              }
            </div>
          }
        </div>

        @if (history().length > 0) {
          <div class="history-section">
            <div class="section-label">COMPLETED THIS SESSION</div>
            <div class="history-list">
              @for (entry of history(); track $index) {
                <div class="history-item">
                  <div class="icon-wrap"><mat-icon>check_circle</mat-icon></div>
                  <div class="history-info">
                    <span class="lpn font-mono tabular-nums">{{ entry.lpn }}</span>
                    <span class="loc">Moved to <strong class="font-mono">{{ entry.location }}</strong></span>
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
            <h2>Putaway Workflow</h2>
            <div class="guide-step">
              <div class="num">1</div>
              <div class="txt"><strong>Scan or Tap Pallet:</strong> Scan the pallet LPN or select a task from the queue.</div>
            </div>
            <div class="guide-step">
              <div class="num">2</div>
              <div class="txt"><strong>Scan Target Bin:</strong> Move the pallet to the suggested rack and scan the bin barcode (or tap Confirm Suggested Bin).</div>
            </div>
            <div class="guide-step">
              <div class="num">3</div>
              <div class="txt"><strong>Optional Blast Freeze:</strong> Record a billable blast freeze before storing if required.</div>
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
    .state-card {
      background: var(--mat-sys-surface);
      padding: 1.15rem;
      border-radius: 16px;
      border: 1px solid var(--status-success-border);
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .state-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      > div {
        min-width: 0;
        flex: 1;
      }
      .label {
        font-size: 0.7rem;
        font-weight: 700;
        color: var(--mat-sys-on-surface-variant);
        letter-spacing: 0.08em;
      }
      .value {
        font-size: 1rem;
        line-height: 1.35;
        font-weight: 700;
        color: var(--mat-sys-on-surface);
        overflow-wrap: anywhere;
      }
      button {
        flex-shrink: 0;
      }
    }
    .state-meta {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      .meta-row {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 2px;
        font-size: 0.85rem;
        .meta-label {
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--mat-sys-on-surface-variant);
          font-weight: 700;
        }
        .meta-val {
          color: var(--mat-sys-on-surface);
          font-weight: 600;
          text-align: left;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        &.highlight {
          padding: 8px 10px;
          border-radius: 10px;
          background: var(--status-success-bg);
          border: 1px solid var(--status-success-border);
          .meta-label, .meta-val { color: var(--status-success-fg); }
        }
      }
    }
    .state-actions {
      display: grid;
      grid-template-columns: 1fr;
      gap: 0.65rem;
      .action-btn {
        min-height: 48px !important;
        height: 48px !important;
        border-radius: 12px !important;
      }
    }
    .section-label {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      letter-spacing: 0.1em;
      margin-bottom: 0.65rem;
    }
    .queue-list,
    .history-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .queue-card {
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
      .queue-top {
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
      .queue-contents {
        font-size: 0.92rem;
        font-weight: 600;
        line-height: 1.35;
        color: var(--mat-sys-on-surface);
        overflow-wrap: anywhere;
      }
      .queue-route {
        background: var(--mat-sys-surface-container-low);
        border: 1px solid var(--mat-sys-outline-variant);
        border-radius: 10px;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 4px;

        .route-row {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          font-size: 0.78rem;
          line-height: 1.35;

          .route-tag {
            flex-shrink: 0;
            font-size: 0.65rem;
            font-weight: 700;
            letter-spacing: 0.06em;
            padding: 2px 6px;
            border-radius: 4px;
            background: var(--mat-sys-surface-container);
            color: var(--mat-sys-on-surface-variant);
          }

          .route-val {
            min-width: 0;
            color: var(--mat-sys-on-surface-variant);
            overflow-wrap: anywhere;
          }

          &.dest {
            .route-tag {
              background: var(--status-info-bg);
              color: var(--status-info-fg);
              border: 1px solid var(--status-info-border);
            }

            .route-val {
              color: var(--status-info-fg);
              font-weight: 600;
            }
          }
        }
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
      mat-icon { color: var(--status-success-fg); }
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
        background: var(--status-success-bg);
        color: var(--status-success-fg);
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
export class MobilePutawayComponent implements OnInit {
  private inventoryApi = inject(InventoryApiService);
  private warehouseState = inject(WarehouseStateService);
  private mobile = inject(MobileService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  tasks = signal<PutawayTaskDto[]>([]);
  locations = signal<LocationDto[]>([]);
  activeTask = signal<PutawayTaskDto | null>(null);
  history = signal<PutawayHistoryEntry[]>([]);
  isLoading = signal(true);
  isSubmitting = signal(false);
  showHelp = signal(false);
  feedback = signal<{ state: 'idle' | 'success' | 'error'; message: string | null }>({
    state: 'idle',
    message: null,
  });

  constructor() {
    effect(() => {
      if (this.warehouseState.selectedWarehouseId()) {
        this.loadData();
      }
    });
  }

  ngOnInit(): void {
    if (!this.warehouseState.selectedWarehouseId()) {
      this.isLoading.set(false);
    }
  }

  loadData(): void {
    if (!this.warehouseState.selectedWarehouseId()) {
      this.isLoading.set(false);
      return;
    }
    this.isLoading.set(true);
    forkJoin({
      tasks: this.inventoryApi.getPutawayTasks(),
      locations: this.inventoryApi.getAvailableStorageLocations(),
    }).subscribe({
      next: ({ tasks, locations }) => {
        this.tasks.set(tasks);
        this.locations.set(locations);
        this.isLoading.set(false);
      },
      error: () => {
        this.snackBar.open('Failed to load putaway tasks.', 'Close', { panelClass: ['error-snackbar'] });
        this.isLoading.set(false);
      },
    });
  }

  selectTask(task: PutawayTaskDto): void {
    this.activeTask.set(task);
    this.mobile.notifyScan();
    this.setFeedback('success', `Selected ${task.palletBarcode} → ${task.suggestedLocation}`);
  }

  clearActiveTask(): void {
    this.activeTask.set(null);
    this.feedback.set({ state: 'idle', message: null });
  }

  processInput(rawVal: string): void {
    const val = rawVal.trim();
    if (!val) return;
    const needle = val.toLowerCase();

    const current = this.activeTask();
    if (!current) {
      const matched = this.tasks().find(t => t.palletBarcode.toLowerCase() === needle);
      if (!matched) {
        this.mobile.notifyError();
        this.setFeedback('error', `Pallet "${val}" not found in pending putaway queue.`);
        return;
      }
      this.selectTask(matched);
      return;
    }

    if (current.suggestedLocation.toLowerCase() === needle) {
      this.executePutaway(current, current.suggestedLocationId, current.suggestedLocation);
      return;
    }

    const matchedLocation = this.locations().find(
      loc => loc.displayName.toLowerCase() === needle || loc.id.toLowerCase() === needle
    );

    if (!matchedLocation) {
      this.mobile.notifyError();
      this.setFeedback('error', `Bin "${val}" not recognized as an available storage location.`);
      return;
    }

    this.executePutaway(current, matchedLocation.id, matchedLocation.displayName);
  }

  confirmSuggestedBin(task: PutawayTaskDto): void {
    this.executePutaway(task, task.suggestedLocationId, task.suggestedLocation);
  }

  blastFreeze(task: PutawayTaskDto): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Confirm Blast Freeze',
        message: `Record billable Blast Freezing for pallet ${task.palletBarcode}?`,
        confirmButtonText: 'Confirm',
      },
    });

    dialogRef.afterClosed().pipe(filter(r => r === true)).subscribe(() => {
      this.isSubmitting.set(true);
      this.inventoryApi.recordBlastFreeze(task.palletId).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.mobile.notifySuccess();
          this.setFeedback('success', `Blast freeze recorded for ${task.palletBarcode}`);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.mobile.notifyError();
          this.setFeedback('error', err.error?.title || 'Could not record blast freeze.');
        },
      });
    });
  }

  private executePutaway(task: PutawayTaskDto, destinationLocationId: string, destinationLabel: string): void {
    this.isSubmitting.set(true);
    this.inventoryApi.executePutaway(task.palletId, destinationLocationId).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.mobile.notifySuccess();
        this.setFeedback('success', `Put away ${task.palletBarcode} → ${destinationLabel}`);
        this.history.update(h => [
          {
            lpn: task.palletBarcode,
            location: destinationLabel,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...h,
        ]);
        this.tasks.update(list => list.filter(t => t.palletId !== task.palletId));
        this.activeTask.set(null);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.mobile.notifyError();
        this.setFeedback('error', err.error?.detail || err.error?.title || 'Putaway failed.');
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

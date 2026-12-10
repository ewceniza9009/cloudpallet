import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { DockAppointmentDto } from '../../../core/models/dock-appointment.dto';
import { DockApiService } from '../dock-api.service';
import { ConfirmationDialogComponent } from '../../../shared/confirmation-dialog/confirmation-dialog.component';

@Component({
  selector: 'app-appointment-details-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule, MatSnackBarModule],
  template: `
    <h2 mat-dialog-title>Appointment Details</h2>
    <mat-dialog-content>
      <div class="details-grid">
        <div class="detail-item">
          <span class="label">License Plate</span>
          <span class="value font-mono tabular-nums">{{ data.licensePlate || 'Unknown' }}</span>
        </div>
        <div class="detail-item">
          <span class="label">Dock</span>
          <span class="value">{{ data.dockName }}</span>
        </div>
        <div class="detail-item">
          <span class="label">Status</span>
          <span class="value status-chip" [ngClass]="'status-' + data.status.toLowerCase()">
            {{ data.status }}
          </span>
        </div>
        <div class="detail-item">
          <span class="label">Start Time</span>
          <span class="value font-mono tabular-nums">{{ data.startDateTime | date:'medium' }}</span>
        </div>
        <div class="detail-item">
          <span class="label">End Time</span>
          <span class="value font-mono tabular-nums">{{ data.endDateTime | date:'medium' }}</span>
        </div>
        <!-- Add more fields as needed -->
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button color="warn" (click)="cancelAppointment()" *ngIf="data.status === 'Scheduled'">Cancel Appointment</button>
      <button mat-button mat-dialog-close>Close</button>
    </mat-dialog-actions>
  `,
  styles: [`
    .details-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 16px;
      padding-top: 8px;
    }
    .detail-item {
      display: flex;
      flex-direction: column;
    }
    .label {
      font-size: 0.75rem;
      color: var(--mat-sys-on-surface-variant);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 4px;
    }
    .value {
      font-size: 0.95rem;
      color: var(--mat-sys-on-surface);
      font-weight: 500;
    }
    .status-chip {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 0.78rem;
      font-weight: 600;
      text-transform: uppercase;
      width: fit-content;
      border: 1px solid var(--status-neutral-border);
      background-color: var(--status-neutral-bg);
      color: var(--status-neutral-fg);

      &.status-scheduled,
      &.status-inprogress {
        background-color: var(--status-info-bg);
        color: var(--status-info-fg);
        border-color: var(--status-info-border);
      }
      &.status-arrived {
        background-color: var(--status-warning-bg);
        color: var(--status-warning-fg);
        border-color: var(--status-warning-border);
      }
      &.status-loading,
      &.status-completed {
        background-color: var(--status-success-bg);
        color: var(--status-success-fg);
        border-color: var(--status-success-border);
      }
      &.status-cancelled {
        background-color: var(--status-danger-bg);
        color: var(--status-danger-fg);
        border-color: var(--status-danger-border);
      }
    }
  `]
})
export class AppointmentDetailsDialogComponent {
  private dockService = inject(DockApiService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);

  constructor(
    public dialogRef: MatDialogRef<AppointmentDetailsDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: DockAppointmentDto
  ) {}

  cancelAppointment() {
    const confirmRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Cancel Appointment',
        message: 'Are you sure you want to cancel this dock appointment?',
        confirmButtonText: 'Cancel Appointment',
      },
    });

    confirmRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      this.dockService.cancelAppointment(this.data.id).subscribe({
        next: () => {
          this.snackBar.open('Appointment cancelled successfully', 'OK', { duration: 3000 });
          this.dialogRef.close(true);
        },
        error: () => {
          this.snackBar.open('Failed to cancel appointment', 'Close', { duration: 3000 });
        }
      });
    });
  }
}

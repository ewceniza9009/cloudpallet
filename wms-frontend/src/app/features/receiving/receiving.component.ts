// ---- File: receiving.component.ts ----

import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { InventoryApiService, ReceivingSessionDto } from '../inventory/inventory-api.service';
import { ConfirmationDialogComponent } from '../../shared/confirmation-dialog/confirmation-dialog.component';

@Component({
  selector: 'app-receiving',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatPaginatorModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
  ],
  templateUrl: './receiving.component.html',
  styleUrls: ['./receiving.component.scss'],
})
export class ReceivingComponent implements OnInit, OnDestroy {
  private inventoryApi = inject(InventoryApiService);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  // Data Signals
  sessions = signal<ReceivingSessionDto[]>([]);
  totalCount = signal<number>(0);
  isLoading = signal(true);

  // Pagination Signals (Default to page 0 for Material, Size 10)
  pageIndex = signal(0);
  pageSize = signal(10);

  // Search Signals
  searchTerm = signal('');
  searchDate = signal<Date | null>(null);

  displayedColumns = [
    'supplierName',
    'licensePlate',
    'status',
    'palletCount',
    'timestamp',
    'actions',
  ];

  private routerSubscription!: Subscription;

  ngOnInit(): void {
    this.loadSessions();

    this.routerSubscription = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd && event.url === '/receiving'))
      .subscribe(() => {
        // Reset pagination on full navigation reload if desired, or keep current state
        this.loadSessions();
      });
  }

  ngOnDestroy(): void {
    if (this.routerSubscription) {
      this.routerSubscription.unsubscribe();
    }
  }

  loadSessions(): void {
    this.isLoading.set(true);

    // Backend expects 1-based index, Material provides 0-based
    const apiPage = this.pageIndex() + 1;

    this.inventoryApi
      .getReceivingSessions(
        apiPage,
        this.pageSize(),
        this.searchTerm(),
        this.searchDate()
      )
      .subscribe({
        next: result => {
          // Result is now PagedResult<T>
          this.sessions.set(result.items);
          this.totalCount.set(result.totalCount);
          this.isLoading.set(false);
        },
        error: () => {
          this.snackBar.open('Failed to load receiving sessions.', 'Close');
          this.isLoading.set(false);
        },
      });
  }

  onSearch(): void {
    this.pageIndex.set(0); // Reset to first page
    this.loadSessions();
  }

  clearSearch(): void {
    this.searchTerm.set('');
    this.searchDate.set(null);
    this.onSearch();
  }

  // Handle Paginator Events
  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadSessions();
  }

  startNewSession(): void {
    this.router.navigate(['/receiving/new']);
  }

  deleteSession(receivingId: string): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Delete Receiving Session',
        message: 'Are you sure you want to delete this receiving session? This action cannot be undone.',
        confirmButtonText: 'Delete',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) {
        return;
      }
      this.inventoryApi.deleteReceivingSession(receivingId).subscribe({
        next: () => {
          this.snackBar.open('Receiving session deleted.', 'OK', { duration: 3000 });
          this.loadSessions();
        },
        error: (err) => {
          this.snackBar.open(`Failed to delete session: ${err.error?.title || 'Error'}`, 'Close', { duration: 5000 });
        },
      });
    });
  }
}

import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import {
  PickingApiService,
  PickListGroupDto,
  PickItem,
  ConfirmPickByScanRequest,
  ConfirmPickRequest,
} from '../../picking/picking-api.service';
import {
  ScanConfirmationDialogComponent,
  ScanDialogData,
} from '../../picking/scan-confirmation-dialog/scan-confirmation-dialog.component';
import { MobileHeaderComponent } from '../../../shared/components/mobile-header/mobile-header.component';
import { MobileService } from '../../../core/services/mobile.service';
import { WarehouseStateService } from '../../../core/services/warehouse-state.service';
import { CameraScannerDialogComponent } from '../../../shared/components/camera-scanner/camera-scanner-dialog.component';
import { ConfirmationDialogComponent } from '../../../shared/confirmation-dialog/confirmation-dialog.component';
import { SkeletonLoaderComponent } from '../../../shared/components/skeleton-loader/skeleton-loader.component';

@Component({
  selector: 'app-mobile-picking',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MobileHeaderComponent,
    SkeletonLoaderComponent,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatSnackBarModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    FormsModule,
  ],
  templateUrl: './mobile-picking.component.html',
  styleUrls: ['./mobile-picking.component.scss'],
})
export class MobilePickingComponent implements OnInit {
  private pickingApi = inject(PickingApiService);
  private warehouseState = inject(WarehouseStateService);
  private snackBar = inject(MatSnackBar);
  private dialog = inject(MatDialog);
  private mobile = inject(MobileService);

  pickListGroups = signal<PickListGroupDto[]>([]);
  isLoading = signal(true);
  showSearch = signal(false);
  searchQuery = signal('');
  scanFeedback = signal<{ state: 'idle' | 'success' | 'error'; message: string | null }>({
    state: 'idle',
    message: null,
  });
  expandedGroups = signal<Set<string>>(new Set());

  filteredGroups = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const groups = this.pickListGroups();
    if (!q) return groups;

    return groups
      .map(group => {
        const accountMatch = group.accountName.toLowerCase().includes(q);
        const matchingItems = accountMatch
          ? group.items
          : group.items.filter(
              item =>
                item.sku.toLowerCase().includes(q) ||
                item.material.toLowerCase().includes(q) ||
                item.location.toLowerCase().includes(q)
            );
        return { ...group, items: matchingItems };
      })
      .filter(group => group.items.length > 0);
  });

  constructor() {
    effect(() => {
      if (this.warehouseState.selectedWarehouseId()) {
        this.loadPickList();
      }
    });
  }

  ngOnInit(): void {
    if (!this.warehouseState.selectedWarehouseId()) {
      this.isLoading.set(false);
    }
  }

  loadPickList(): void {
    if (!this.warehouseState.selectedWarehouseId()) {
      this.isLoading.set(false);
      return;
    }
    this.isLoading.set(true);
    this.pickingApi.getPickList().subscribe({
      next: (data) => {
        this.pickListGroups.set(data);
        this.isLoading.set(false);
        if (data.length > 0 && this.expandedGroups().size === 0) {
          this.expandedGroups.set(new Set([data[0].accountId]));
        }
      },
      error: (err) => {
        console.error('Failed to load pick list', err);
        this.snackBar.open('Could not load pick list.', 'Close', { panelClass: ['error-snackbar'] });
        this.isLoading.set(false);
      },
    });
  }

  toggleGroup(accountId: string): void {
    const newSet = new Set(this.expandedGroups());
    if (newSet.has(accountId)) {
      newSet.delete(accountId);
    } else {
      newSet.add(accountId);
    }
    this.expandedGroups.set(newSet);
  }

  isGroupExpanded(accountId: string): boolean {
    if (this.searchQuery().trim()) return true;
    return this.expandedGroups().has(accountId);
  }

  openScanDialog(item: PickItem): void {
    const dialogRef = this.dialog.open<ScanConfirmationDialogComponent, ScanDialogData>(
      ScanConfirmationDialogComponent,
      {
        width: '92vw',
        maxWidth: '420px',
        data: {
          pickId: item.pickId,
          material: item.material,
          location: item.location,
        },
      }
    );

    dialogRef.afterClosed().pipe(filter((result) => !!result)).subscribe((result) => {
      const request: ConfirmPickByScanRequest = {
        pickTransactionId: item.pickId,
        scannedLocationCode: result.scannedLocationCode,
        scannedLpn: result.scannedLpn,
        actualWeight: result.actualWeight,
      };

      this.pickingApi.confirmPickByScan(request).subscribe({
        next: () => {
          this.updateItemStatus(item.pickId, 'Confirmed');
          this.mobile.notifySuccess();
          this.setFeedback('success', `Confirmed pick for ${item.sku}`);
        },
        error: (err) => {
          this.mobile.notifyError();
          this.setFeedback('error', err.error?.detail || err.error?.title || 'Scan confirmation failed.');
          this.snackBar.open(
            `Scan Confirmation Failed: ${err.error?.detail || err.error?.title || 'Check details.'}`,
            'Close',
            { duration: 5000, panelClass: ['error-snackbar'] }
          );
        },
      });
    });
  }

  markAsShort(item: PickItem): void {
    const dialogRef = this.dialog.open(ConfirmationDialogComponent, {
      data: {
        title: 'Mark Item as Short',
        message: `Mark "${item.material}" as SHORT?`,
        confirmButtonText: 'Mark Short',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      const request: ConfirmPickRequest = {
        pickTransactionId: item.pickId,
        newStatus: 'Short',
      };

      this.pickingApi.confirmPickManually(request).subscribe({
        next: () => {
          this.updateItemStatus(item.pickId, 'Short');
          this.mobile.notifyScan();
        },
        error: (err) =>
          this.snackBar.open(
            `Failed to mark as short: ${err.error?.title || 'Unknown error'}`,
            'Close',
            { duration: 5000, panelClass: ['error-snackbar'] }
          ),
      });
    });
  }

  startGeneralScan(): void {
    const dialogRef = this.dialog.open(CameraScannerDialogComponent, {
      width: '100vw',
      height: '100vh',
      maxWidth: 'none',
      panelClass: 'full-screen-scanner',
    });

    dialogRef.afterClosed().pipe(filter(r => !!r)).subscribe((result: string) => {
      const code = result.trim();
      const needle = code.toLowerCase();

      const matchedItem = this.pickListGroups()
        .flatMap(g => g.items)
        .find(
          item =>
            item.status === 'Planned' &&
            (item.sku.toLowerCase() === needle ||
              item.location.toLowerCase() === needle ||
              item.material.toLowerCase().includes(needle))
        );

      if (matchedItem) {
        this.mobile.notifyScan();
        this.setFeedback('success', `Matched ${matchedItem.sku} at ${matchedItem.location}`);
        this.openScanDialog(matchedItem);
      } else {
        this.searchQuery.set(code);
        this.showSearch.set(true);
        this.mobile.notifyError();
        this.setFeedback('error', `No planned pick matched "${code}"`);
      }
    });
  }

  getProgress(group: PickListGroupDto): number {
    if (!group.items.length) return 0;
    const confirmed = group.items.filter(i => i.status === 'Confirmed').length;
    return (confirmed / group.items.length) * 100;
  }

  private setFeedback(state: 'success' | 'error', message: string): void {
    this.scanFeedback.set({ state, message });
    setTimeout(() => {
      if (this.scanFeedback().message === message) {
        this.scanFeedback.set({ state: 'idle', message: null });
      }
    }, 3500);
  }

  private updateItemStatus(pickId: string, newStatus: 'Confirmed' | 'Short'): void {
    this.pickListGroups.update((groups) =>
      groups.map((g) => ({
        ...g,
        items: g.items.map((item) =>
          item.pickId === pickId ? { ...item, status: newStatus } : item
        ),
      }))
    );
    this.snackBar.open(`Item marked as ${newStatus}.`, 'OK', {
      duration: 3000,
      panelClass: ['success-snackbar'],
    });
  }
}

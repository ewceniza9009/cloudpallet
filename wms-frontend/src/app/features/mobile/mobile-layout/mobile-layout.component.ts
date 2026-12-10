import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { SignalRService } from '../../../core/services/signal-r.service';
import { WarehouseStateService } from '../../../core/services/warehouse-state.service';

interface WarehouseDto {
  id: string;
  name: string;
}

@Component({
  selector: 'app-mobile-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './mobile-layout.component.html',
  styleUrls: ['./mobile-layout.component.scss'],
})
export class MobileLayoutComponent implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private warehouseState = inject(WarehouseStateService);
  private signalRService = inject(SignalRService);

  warehouses = signal<WarehouseDto[]>([]);

  ngOnInit(): void {
    this.applySavedTheme();
    this.ensureWarehouseSelected();
    this.signalRService
      .startConnections()
      .catch(err => console.error('Mobile SignalR connection failed:', err));
  }

  ngOnDestroy(): void {
    this.signalRService.stopConnections();
  }

  private applySavedTheme(): void {
    if (localStorage.getItem('theme') === 'light') {
      document.documentElement.classList.add('light-mode');
    } else {
      document.documentElement.classList.remove('light-mode');
    }
  }

  private ensureWarehouseSelected(): void {
    this.http.get<WarehouseDto[]>(`${environment.apiUrl}/Lookups/warehouses`).subscribe({
      next: (data) => {
        this.warehouses.set(data);
        if (!this.warehouseState.selectedWarehouseId() && data.length > 0) {
          this.warehouseState.setSelectedWarehouseId(data[0].id);
        }
      },
      error: (err) => console.error('Failed to load warehouses for mobile layout', err),
    });
  }
}

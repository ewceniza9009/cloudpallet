import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { WarehouseStateService } from '../../../core/services/warehouse-state.service';
import { InventoryApiService } from '../../inventory/inventory-api.service';
import { PickingApiService } from '../../picking/picking-api.service';
import { ShippingApiService } from '../../shipping/shipping-api.service';

interface MobileMenuItem {
  key: string;
  label: string;
  subtitle: string;
  icon: string;
  route: string;
  accentClass: string;
}

interface WarehouseDto {
  id: string;
  name: string;
}

@Component({
  selector: 'app-mobile-menu',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  templateUrl: './mobile-menu.component.html',
  styleUrls: ['./mobile-menu.component.scss'],
})
export class MobileMenuComponent implements OnInit {
  public authService = inject(AuthService);
  public warehouseState = inject(WarehouseStateService);
  private inventoryApi = inject(InventoryApiService);
  private pickingApi = inject(PickingApiService);
  private shippingApi = inject(ShippingApiService);
  private http = inject(HttpClient);
  private router = inject(Router);

  warehouses = signal<WarehouseDto[]>([]);
  taskCounts = signal<Record<string, number>>({});
  isDarkMode = signal(localStorage.getItem('theme') !== 'light');

  menuItems: MobileMenuItem[] = [
    { key: 'receiving', label: 'Receiving', subtitle: 'Inbound pallets & LPNs', icon: 'input', route: '/mobile/receiving', accentClass: 'accent-success' },
    { key: 'putaway', label: 'Putaway', subtitle: 'Rack & zone storage', icon: 'place', route: '/mobile/putaway', accentClass: 'accent-warning' },
    { key: 'picking', label: 'Picking', subtitle: 'FIFO order fulfillment', icon: 'shopping_cart', route: '/mobile/picking', accentClass: 'accent-info' },
    { key: 'inventory', label: 'Inventory', subtitle: 'Trace & pallet lookup', icon: 'inventory_2', route: '/mobile/inventory', accentClass: 'accent-primary' },
    { key: 'vas', label: 'VAS', subtitle: 'Blast freeze & labeling', icon: 'auto_fix_high', route: '/mobile/vas', accentClass: 'accent-warning' },
    { key: 'shipping', label: 'Shipping', subtitle: 'Outbound dispatch', icon: 'local_shipping', route: '/mobile/shipping', accentClass: 'accent-primary' },
  ];

  constructor() {
    effect(() => {
      const whId = this.warehouseState.selectedWarehouseId();
      if (whId) {
        this.loadLiveCounts();
      }
    });
  }

  ngOnInit(): void {
    this.http.get<WarehouseDto[]>(`${environment.apiUrl}/Lookups/warehouses`).subscribe({
      next: (data) => {
        this.warehouses.set(data);
        if (!this.warehouseState.selectedWarehouseId() && data.length > 0) {
          this.warehouseState.setSelectedWarehouseId(data[0].id);
        }
      },
      error: (err) => console.error('Failed to load warehouses', err),
    });
  }

  loadLiveCounts(): void {
    forkJoin({
      receiving: this.inventoryApi.getReceivingSessions(1, 50, '', null).pipe(catchError(() => of(null))),
      putaway: this.inventoryApi.getPutawayTasks().pipe(catchError(() => of(null))),
      picking: this.pickingApi.getPickList().pipe(catchError(() => of(null))),
      shipping: this.shippingApi.getShippableGroups().pipe(catchError(() => of(null))),
    }).subscribe((res) => {
      const counts: Record<string, number> = {};
      if (res.receiving) {
        counts['receiving'] = res.receiving.items.filter(s => s.status === 'InProgress').length;
      }
      if (res.putaway) {
        counts['putaway'] = res.putaway.length;
      }
      if (res.picking) {
        counts['picking'] = res.picking.reduce(
          (sum, g) => sum + g.items.filter(i => i.status === 'Planned').length,
          0
        );
      }
      if (res.shipping) {
        counts['shipping'] = res.shipping.length;
      }
      this.taskCounts.set(counts);
    });
  }

  getWarehouseName(id: string | null): string {
    if (!id) return 'Select Warehouse';
    return this.warehouses().find(w => w.id === id)?.name || 'Warehouse';
  }

  selectWarehouse(id: string): void {
    this.warehouseState.setSelectedWarehouseId(id);
  }

  toggleTheme(): void {
    this.isDarkMode.update(d => !d);
    if (this.isDarkMode()) {
      document.documentElement.classList.remove('light-mode');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.add('light-mode');
      localStorage.setItem('theme', 'light');
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}

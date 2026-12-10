import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Inject,
  Optional,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

export interface CommandPaletteData {
  onToggleTheme?: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  section: string;
  icon: string;
  keywords: string;
  route?: string;
  queryParams?: Record<string, string>;
  role?: 'Admin' | 'Operator' | 'Finance' | 'AdminOrFinance';
  action?: () => void;
  badge?: string;
}

@Component({
  selector: 'app-command-palette-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatIconModule],
  template: `
    <div class="cp-shell" (keydown)="onKeyDown($event)">
      <div class="cp-search-row">
        <mat-icon class="cp-search-icon" aria-hidden="true">search</mat-icon>
        <input
          #searchInput
          type="text"
          class="cp-input"
          [ngModel]="query()"
          (ngModelChange)="onQueryChange($event)"
          placeholder="Jump to a screen, run an action, or paste a Pallet LPN..."
          aria-label="Command palette search"
          autocomplete="off"
        />
        <kbd class="cp-esc-hint">ESC</kbd>
      </div>

      <div class="cp-results" role="listbox" aria-label="Command results">
        @for (item of filteredItems(); track item.id; let i = $index) {
          <button
            type="button"
            class="cp-item"
            [class.active]="i === selectedIndex()"
            role="option"
            [attr.aria-selected]="i === selectedIndex()"
            (mouseenter)="selectedIndex.set(i)"
            (click)="execute(item)"
          >
            <div class="cp-item-left">
              <mat-icon class="cp-item-icon" aria-hidden="true">{{ item.icon }}</mat-icon>
              <div class="cp-item-text">
                <span class="cp-item-label">{{ item.label }}</span>
                <span class="cp-item-section">{{ item.section }}</span>
              </div>
            </div>
            @if (item.badge) {
              <span class="cp-item-badge font-mono">{{ item.badge }}</span>
            } @else {
              <mat-icon class="cp-item-arrow" aria-hidden="true">subdirectory_arrow_left</mat-icon>
            }
          </button>
        } @empty {
          <div class="cp-empty">
            <mat-icon aria-hidden="true">search_off</mat-icon>
            <span>No matching screens or commands</span>
          </div>
        }
      </div>

      <div class="cp-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
        <span><kbd>Enter</kbd> Open</span>
        <span><kbd>Esc</kbd> Close</span>
      </div>
    </div>
  `,
  styles: [`
    .cp-shell {
      display: flex;
      flex-direction: column;
      background: var(--mat-sys-surface);
      color: var(--mat-sys-on-surface);
      width: 100%;
    }
    .cp-search-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 18px;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      background: var(--mat-sys-surface-container-low);
    }
    .cp-search-icon {
      color: var(--mat-sys-primary);
      flex-shrink: 0;
    }
    .cp-input {
      flex: 1;
      border: none;
      background: transparent;
      color: var(--mat-sys-on-surface);
      font-family: var(--font-sans);
      font-size: 0.98rem;
      outline: none !important;
      &::placeholder {
        color: var(--mat-sys-on-surface-variant);
      }
    }
    .cp-esc-hint,
    .cp-footer kbd {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      font-weight: 600;
      padding: 2px 6px;
      border-radius: 5px;
      border: 1px solid var(--mat-sys-outline);
      background: var(--mat-sys-surface-container);
      color: var(--mat-sys-on-surface-variant);
    }
    .cp-results {
      max-height: 360px;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .cp-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      padding: 10px 12px;
      border: 1px solid transparent;
      border-radius: 8px;
      background: transparent;
      color: var(--mat-sys-on-surface);
      text-align: left;
      cursor: pointer;
      font-family: var(--font-sans);

      &.active,
      &:hover {
        background: var(--mat-sys-surface-container-high);
        border-color: var(--mat-sys-outline-variant);
        .cp-item-icon,
        .cp-item-arrow {
          color: var(--mat-sys-primary);
          opacity: 1;
        }
      }
    }
    .cp-item-left {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .cp-item-icon {
      color: var(--mat-sys-on-surface-variant);
      font-size: 20px;
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }
    .cp-item-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .cp-item-label {
      font-size: 0.9rem;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cp-item-section {
      font-size: 0.74rem;
      color: var(--mat-sys-on-surface-variant);
    }
    .cp-item-badge {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--status-info-bg);
      color: var(--status-info-fg);
      border: 1px solid var(--status-info-border);
      flex-shrink: 0;
    }
    .cp-item-arrow {
      font-size: 16px;
      width: 16px;
      height: 16px;
      opacity: 0.4;
      flex-shrink: 0;
    }
    .cp-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 28px 16px;
      color: var(--mat-sys-on-surface-variant);
      font-size: 0.9rem;
    }
    .cp-footer {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 8px 16px;
      border-top: 1px solid var(--mat-sys-outline-variant);
      background: var(--mat-sys-surface-container-low);
      font-size: 0.74rem;
      color: var(--mat-sys-on-surface-variant);
      span {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
    }
  `],
})
export class CommandPaletteDialogComponent implements AfterViewInit {
  private dialogRef = inject(MatDialogRef<CommandPaletteDialogComponent>);
  private router = inject(Router);
  private authService = inject(AuthService);

  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;

  query = signal('');
  selectedIndex = signal(0);

  private readonly baseItems: CommandItem[] = [
    // Intelligence
    { id: 'dashboard', label: 'Energy Analytics', section: 'Intelligence', icon: 'thermostat', route: '/dashboard', keywords: 'temperature energy cold storage analytics' },
    { id: 'inventory-overview', label: 'Inventory Overview', section: 'Intelligence', icon: 'analytics', route: '/inventory-overview', keywords: 'utilization bays rooms grid' },
    { id: 'dock-monitoring', label: 'Live Dock Status', section: 'Intelligence', icon: 'monitor_heart', route: '/dock-monitoring', keywords: 'docks live occupancy trucks' },

    // Warehouse Ops
    { id: 'yard', label: 'Yard Management', section: 'Warehouse Ops', icon: 'local_parking', route: '/yard', role: 'Operator', keywords: 'trailer yard spots parking' },
    { id: 'docks', label: 'Dock Appointments', section: 'Warehouse Ops', icon: 'event_available', route: '/docks', role: 'Operator', keywords: 'schedule calendar dock appointments' },
    { id: 'receiving', label: 'Goods Receiving', section: 'Warehouse Ops', icon: 'call_received', route: '/receiving', role: 'Operator', keywords: 'inbound receiving sessions' },
    { id: 'receiving-new', label: 'Start New Receiving Session', section: 'Quick Action', icon: 'add_circle', route: '/receiving/new', role: 'Operator', keywords: 'new inbound session create', badge: 'Action' },
    { id: 'putaway', label: 'Putaway Tasks', section: 'Warehouse Ops', icon: 'drive_file_move', route: '/putaway', role: 'Operator', keywords: 'putaway location rack' },
    { id: 'inventory-manager', label: 'Inventory Manager', section: 'Warehouse Ops', icon: 'inventory_2', route: '/inventory-manager', role: 'Operator', keywords: 'stock inventory quarantine transfer' },
    { id: 'cycle-counting', label: 'Cycle Counting', section: 'Warehouse Ops', icon: 'fact_check', route: '/cycle-counting', role: 'Operator', keywords: 'audit count adjustment' },
    { id: 'kitting', label: 'Kitting', section: 'Warehouse Ops', icon: 'build', route: '/kitting', role: 'Operator', keywords: 'bom assemble kitting vas' },
    { id: 'repacking', label: 'Repacking', section: 'Warehouse Ops', icon: 'auto_fix_high', route: '/repacking', role: 'Operator', keywords: 'repack vas' },
    { id: 'picking', label: 'Order Picking', section: 'Warehouse Ops', icon: 'checklist', route: '/picking', role: 'Operator', keywords: 'pick list fifo outbound' },
    { id: 'shipping', label: 'Shipping', section: 'Warehouse Ops', icon: 'local_shipping', route: '/shipping', role: 'Operator', keywords: 'dispatch shipment withdrawal' },

    // Auditing
    { id: 'tracer', label: 'Pallet Tracer', section: 'Auditing', icon: 'gps_fixed', route: '/tracer', keywords: 'lpn sscc barcode history trace' },
    { id: 'inventory-ledger', label: 'Inventory Ledger', section: 'Auditing', icon: 'chrome_reader_mode', route: '/reports/inventory-ledger', role: 'AdminOrFinance', keywords: 'ledger report' },
    { id: 'stock-on-hand', label: 'Stock on Hand', section: 'Auditing', icon: 'view_in_ar', route: '/reports/stock-on-hand', role: 'AdminOrFinance', keywords: 'stock report' },
    { id: 'custom-report', label: 'Report Generator', section: 'Auditing', icon: 'dashboard_customize', route: '/reports/custom', role: 'AdminOrFinance', keywords: 'custom pdf report' },
    { id: 'cycle-variance', label: 'Cycle Count Variance', section: 'Auditing', icon: 'rule', route: '/reports/cycle-count-variance', role: 'AdminOrFinance', keywords: 'variance report' },
    { id: 'activity-log', label: 'Activity Logs', section: 'Auditing', icon: 'history', route: '/reports/activity-log', role: 'Admin', keywords: 'audit trail logs' },

    // Master Files & Admin
    { id: 'billing', label: 'Billing & Invoicing', section: 'Administration', icon: 'payments', route: '/billing', role: 'AdminOrFinance', keywords: 'invoices finance 3pl billing' },
    { id: 'vas-tx', label: 'VAS Transactions', section: 'Administration', icon: 'edit_note', route: '/vas-transactions', role: 'AdminOrFinance', keywords: 'value added services' },
    { id: 'warehouses', label: 'Warehouses Setup', section: 'Master Files', icon: 'domain', route: '/setup/warehouses', role: 'Admin', keywords: 'facility warehouse' },
    { id: 'rooms', label: 'Rooms & Zones', section: 'Master Files', icon: 'ac_unit', route: '/setup/rooms', role: 'Admin', keywords: 'freezer chiller locations' },
    { id: 'dock-yard', label: 'Docks & Yards Setup', section: 'Master Files', icon: 'dock', route: '/setup/dock-yard', role: 'Admin', keywords: 'dock yard setup' },
    { id: 'carriers', label: 'Carriers', section: 'Master Files', icon: 'local_shipping', route: '/setup/carriers', role: 'Admin', keywords: 'carriers trucks' },
    { id: 'suppliers', label: 'Suppliers', section: 'Master Files', icon: 'inventory', route: '/setup/suppliers', role: 'Admin', keywords: 'vendors suppliers' },
    { id: 'accounts', label: 'Customers / Accounts', section: 'Master Files', icon: 'handshake', route: '/setup/accounts', role: 'Admin', keywords: 'clients accounts' },
    { id: 'materials', label: 'Materials', section: 'Master Files', icon: 'category', route: '/admin/materials', role: 'Admin', keywords: 'sku materials products' },
    { id: 'rates', label: 'Rates', section: 'Master Files', icon: 'payments', route: '/admin/rates', role: 'AdminOrFinance', keywords: 'rates pricing' },
    { id: 'users', label: 'Users & Roles', section: 'Administration', icon: 'admin_panel_settings', route: '/admin/users', role: 'Admin', keywords: 'users rbac permissions' },
    { id: 'company', label: 'Company Profile', section: 'Administration', icon: 'apartment', route: '/admin/company', role: 'Admin', keywords: 'company settings' },

    // Quick Actions
    { id: 'profile', label: 'My Profile', section: 'Account', icon: 'account_circle', route: '/profile', keywords: 'profile password account' },
  ];

  filteredItems = computed(() => {
    const q = this.query().trim().toLowerCase();
    const raw = this.query().trim();

    const authorized = this.baseItems.filter(item => this.isAuthorized(item));
    const allItems: CommandItem[] = [
      ...authorized,
      ...(this.data?.onToggleTheme
        ? [{
            id: 'toggle-theme',
            label: 'Toggle Dark / Light Mode',
            section: 'Quick Action',
            icon: 'contrast',
            keywords: 'theme dark light mode appearance',
            badge: 'Action',
            action: () => this.data?.onToggleTheme?.(),
          }]
        : []),
    ];

    const matched = q
      ? allItems.filter(
          item =>
            item.label.toLowerCase().includes(q) ||
            item.section.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q)
        )
      : allItems;

    if (raw.length >= 2) {
      const traceItem: CommandItem = {
        id: 'trace-lpn-dynamic',
        label: `Trace Pallet / LPN "${raw}"`,
        section: 'Pallet Tracer',
        icon: 'qr_code_scanner',
        route: '/tracer',
        queryParams: { barcode: raw },
        keywords: '',
        badge: 'LPN',
      };
      return [traceItem, ...matched].slice(0, 12);
    }

    return matched.slice(0, 12);
  });

  constructor(
    @Optional() @Inject(MAT_DIALOG_DATA) public data?: CommandPaletteData
  ) {}

  ngAfterViewInit(): void {
    setTimeout(() => this.searchInput?.nativeElement?.focus(), 0);
  }

  onQueryChange(value: string): void {
    this.query.set(value);
    this.selectedIndex.set(0);
  }

  onKeyDown(event: KeyboardEvent): void {
    const items = this.filteredItems();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (items.length > 0) {
        this.selectedIndex.update(i => (i + 1) % items.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length > 0) {
        this.selectedIndex.update(i => (i - 1 + items.length) % items.length);
      }
    } else if (event.key === 'Enter') {
      const item = items[this.selectedIndex()];
      if (item) {
        event.preventDefault();
        this.execute(item);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.dialogRef.close();
    }
  }

  execute(item: CommandItem): void {
    if (item.action) {
      item.action();
    } else if (item.route) {
      this.router.navigate([item.route], item.queryParams ? { queryParams: item.queryParams } : undefined);
    }
    this.dialogRef.close();
  }

  private isAuthorized(item: CommandItem): boolean {
    if (!item.role) return true;
    if (item.role === 'AdminOrFinance') {
      return this.authService.hasRole('Admin') || this.authService.hasRole('Finance');
    }
    return this.authService.hasRole(item.role);
  }
}

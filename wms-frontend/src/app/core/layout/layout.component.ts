import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, HostListener, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterModule, NavigationEnd, ActivatedRoute } from '@angular/router';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { filter, map, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { HttpStatusService } from '../services/http-status.service';
import { NotificationService } from '../services/notification.service';
import { SignalRService } from '../services/signal-r.service';
import { WarehouseStateService } from '../services/warehouse-state.service';
import { CommandPaletteDialogComponent } from '../../shared/components/command-palette/command-palette-dialog.component';

export interface WarehouseDto {
  id: string;
  name: string;
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatSidenavModule,
    MatListModule,
    MatDividerModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTooltipModule,
    MatMenuModule,
    MatBadgeModule,
    MatInputModule,
    MatDialogModule,
    MatProgressBarModule,
  ],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss'],
})
export class LayoutComponent implements OnInit, OnDestroy {
  public authService = inject(AuthService);
  public warehouseState = inject(WarehouseStateService);
  public notificationService = inject(NotificationService);
  public signalRService = inject(SignalRService);
  public httpStatus = inject(HttpStatusService);
  private dialog = inject(MatDialog);
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private http = inject(HttpClient);
  private breakpointObserver = inject(BreakpointObserver);

  isHandset$ = this.breakpointObserver.observe(Breakpoints.Handset)
    .pipe(
      map(result => result.matches),
      shareReplay()
    );

  isMobile = signal(false);

  // Helper to initialize signals from localStorage
  private getSavedState(key: string, defaultValue: boolean): boolean {
    try {
      const saved = localStorage.getItem('sidebar_state');
      if (saved) {
        const state = JSON.parse(saved);
        return state[key] !== undefined ? state[key] : defaultValue;
      }
    } catch (e) {
      return defaultValue;
    }
    return defaultValue;
  }

  isExpanded = signal(this.getSavedState('isExpanded', true));
  isMobileDrawerOpen = signal(false);
  warehouseViewVersion = signal(0);
  currentSection = signal('Operations');
  currentTitle = signal('Dashboard');
  warehouses = signal<WarehouseDto[]>([]);
  currentUser = this.authService.currentUser;

  // Sidebar Section Expansion States
  isOperationsExpanded = signal(this.getSavedState('isOperationsExpanded', true));
  isSetupExpanded = signal(this.getSavedState('isSetupExpanded', false));
  isAdminExpanded = signal(this.getSavedState('isAdminExpanded', false));
  isDashboardsExpanded = signal(this.getSavedState('isDashboardsExpanded', false));
  isReportsExpanded = signal(this.getSavedState('isReportsExpanded', true));
  isDarkMode = signal(localStorage.getItem('theme') !== 'light');

  constructor() {
    // Effect to save state whenever any signal changes
    effect(() => {
      const state = {
        isExpanded: this.isExpanded(),
        isOperationsExpanded: this.isOperationsExpanded(),
        isSetupExpanded: this.isSetupExpanded(),
        isAdminExpanded: this.isAdminExpanded(),
        isDashboardsExpanded: this.isDashboardsExpanded(),
        isReportsExpanded: this.isReportsExpanded(),
      };
      localStorage.setItem('sidebar_state', JSON.stringify(state));
    });
  }

  ngOnInit(): void {
    this.applyTheme();
    this.loadWarehouses();
    this.updateRouteMetadata();

    // Subscribe to mobile detection
    this.isHandset$.subscribe(isMobile => {
      this.isMobile.set(isMobile);
      if (!isMobile) {
        this.isMobileDrawerOpen.set(false);
      }
      this.checkMobileOperatorRedirect();
    });

    // Listen for navigation to re-check mobile state and update header breadcrumb
    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.isMobileDrawerOpen.set(false);
      this.updateRouteMetadata();
      this.checkMobileOperatorRedirect();
    });

    this.signalRService
      .startConnections()
      .catch(err => console.error('Global SignalR connection failed:', err));
  }

  private updateRouteMetadata(): void {
    let route: ActivatedRoute | null = this.activatedRoute;
    let section = '';
    let title = '';

    while (route) {
      const data = route.snapshot.data;
      if (data?.['section']) {
        section = data['section'];
      }
      if (data?.['title']) {
        title = data['title'];
      }
      route = route.firstChild;
    }

    this.currentSection.set(section || 'Operations');
    this.currentTitle.set(title || 'Command Center');
  }

  private checkMobileOperatorRedirect(): void {
    const isOperator = this.authService.currentUserRole() === 'Operator';
    const isMobileUrl = this.router.url.startsWith('/mobile');
    
    if (isOperator) {
      if (this.isMobile()) {
        // MOBILE OPERATOR: Force sidenav closed and ensure we are on mobile routes
        this.isExpanded.set(false);
        if (this.router.url === '/' || this.router.url === '/dashboard') {
          this.router.navigate(['/mobile/menu']);
        }
      } else {
        // DESKTOP OPERATOR: If somehow on a mobile route, push back to dashboard
        if (isMobileUrl) {
          this.router.navigate(['/dashboard']);
        }
      }
    }
  }

  ngOnDestroy(): void {
    this.signalRService.stopConnections();
  }

  loadWarehouses(): void {
    this.http.get<WarehouseDto[]>(`${environment.apiUrl}/Lookups/warehouses`).subscribe(data => {
      this.warehouses.set(data);
      if (!this.warehouseState.selectedWarehouseId() && data.length > 0) {
        this.warehouseState.setSelectedWarehouseId(data[0].id);
      }
    });
  }

  getWarehouseName(warehouseId: string): string {
    const warehouse = this.warehouses().find(wh => wh.id === warehouseId);
    return warehouse?.name || 'Select Warehouse';
  }

  onWarehouseChange(warehouseId: string): void {
    if (warehouseId === this.warehouseState.selectedWarehouseId()) {
      return;
    }
    this.warehouseState.setSelectedWarehouseId(warehouseId);
    this.warehouseViewVersion.update(v => v + 1);
  }

  toggleSidenav(): void {
    if (this.isMobile()) {
      this.isMobileDrawerOpen.update(open => !open);
    } else {
      this.isExpanded.update(expanded => !expanded);
    }
  }

  toggleOperationsMenu(): void {
    this.isOperationsExpanded.update(expanded => !expanded);
  }

  toggleSetupMenu(): void {
    this.isSetupExpanded.update(expanded => !expanded);
  }

  toggleAdminMenu(): void {
    this.isAdminExpanded.update(expanded => !expanded);
  }

  toggleDashboardsMenu(): void {
    this.isDashboardsExpanded.update(expanded => !expanded);
  }

  toggleReportsMenu(): void {
    this.isReportsExpanded.update(expanded => !expanded);
  }

  toggleTheme(): void {
    this.isDarkMode.update(dark => !dark);
    this.applyTheme();
  }

  private applyTheme(): void {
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

  stopPropagation(event: Event): void {
    event.stopPropagation();
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openCommandPalette();
    }
  }

  openCommandPalette(): void {
    if (this.dialog.openDialogs.some(d => d.componentInstance instanceof CommandPaletteDialogComponent)) {
      return;
    }
    this.dialog.open(CommandPaletteDialogComponent, {
      width: 'min(600px, 94vw)',
      panelClass: 'command-palette-panel',
      data: {
        onToggleTheme: () => this.toggleTheme(),
      },
    });
  }
}

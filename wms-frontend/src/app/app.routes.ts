import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { LayoutComponent } from './core/layout/layout.component';
import { AuthService } from './core/services/auth.service';
import { adminGuard } from './core/guards/admin.guard';

const financeGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const userRole = authService.currentUserRole();

  if (userRole === 'Admin' || userRole === 'Finance') {
    return true;
  }

  return router.parseUrl('/dashboard');
};

const landingGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (authService.isLoggedIn()) {
    return router.parseUrl('/dashboard');
  }
  return true;
};

export const routes: Routes = [
  {
    path: '',
    canActivate: [landingGuard],
    loadComponent: () =>
      import('./features/landing/landing.component').then(
        (c) => c.LandingComponent
      ),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then((c) => c.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./features/register/register.component').then(
        (c) => c.RegisterComponent
      ),
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        data: { section: 'Intelligence', title: 'Energy Analytics' },
        loadComponent: () =>
          import(
            './features/dashboard/energy-dashboard/energy-dashboard.component'
          ).then((c) => c.EnergyDashboardComponent),
      },
      {
        path: 'profile',
        data: { section: 'Account', title: 'My Profile' },
        loadComponent: () =>
          import('./features/profile/profile.component').then(
            (c) => c.ProfileComponent
          ),
      },
      {
        path: 'inventory-overview',
        data: { section: 'Intelligence', title: 'Inventory Overview' },
        loadComponent: () =>
          import(
            './features/dashboard/inventory-overview/inventory-overview.component'
          ).then((c) => c.InventoryOverviewComponent),
      },
      {
        path: 'docks',
        data: { section: 'Warehouse Ops', title: 'Dock Appointments' },
        loadComponent: () =>
          import(
            './features/dock-scheduling/dock-scheduler/dock-scheduler.component'
          ).then((c) => c.DockSchedulerComponent),
      },
      {
        path: 'dock-monitoring',
        data: { section: 'Intelligence', title: 'Live Dock Status' },
        loadComponent: () =>
          import('./features/dock-monitoring/dock-monitoring.component').then(
            (c) => c.DockMonitoringComponent
          ),
      },
      {
        path: 'yard',
        data: { section: 'Warehouse Ops', title: 'Yard Management' },
        loadComponent: () =>
          import('./features/yard/yard-management.component').then(
            (c) => c.YardManagementComponent
          ),
      },
      {
        path: 'receiving',
        data: { section: 'Warehouse Ops', title: 'Goods Receiving' },
        loadComponent: () =>
          import('./features/receiving/receiving.component').then(
            (c) => c.ReceivingComponent
          ),
      },
      {
        path: 'receiving/new',
        data: { section: 'Warehouse Ops', title: 'New Receiving Session' },
        loadComponent: () =>
          import('./features/receiving/receiving-session.component').then(
            (c) => c.ReceivingSessionComponent
          ),
      },
      {
        path: 'receiving/:id',
        data: { section: 'Warehouse Ops', title: 'Receiving Session' },
        loadComponent: () =>
          import('./features/receiving/receiving-session.component').then(
            (c) => c.ReceivingSessionComponent
          ),
      },
      {
        path: 'putaway',
        data: { section: 'Warehouse Ops', title: 'Putaway Tasks' },
        loadComponent: () =>
          import('./features/putaway/putaway-list.component').then(
            (c) => c.PutawayListComponent
          ),
      },

      {
        path: 'inventory-manager',
        data: { section: 'Warehouse Ops', title: 'Inventory Manager' },
        loadComponent: () =>
          import(
            './features/inventory/inventory-manager/inventory-manager.component'
          ).then((c) => c.InventoryManagerComponent),
      },

      {
        path: 'repacking',
        data: { section: 'Warehouse Ops', title: 'Repacking' },
        loadComponent: () =>
          import('./features/inventory/repack/repack.component').then(
            (c) => c.RepackComponent
          ),
      },
      {
        path: 'kitting',
        data: { section: 'Warehouse Ops', title: 'Kitting' },
        loadComponent: () =>
          import('./features/inventory/kitting/kitting.component').then(
            (c) => c.KittingComponent
          ),
      },
      {
        path: 'cycle-counting',
        data: { section: 'Warehouse Ops', title: 'Cycle Counting' },
        loadComponent: () =>
          import(
            './features/inventory/cycle-counting/cycle-counting.component'
          ).then((c) => c.CycleCountingComponent),
      },
      {
        path: 'vas-transactions',
        data: { section: 'Administration', title: 'VAS Transactions' },
        loadComponent: () =>
          import(
            './features/inventory/vas-transactions-list/vas-transactions-list.component'
          ).then((c) => c.VasTransactionsListComponent),
      },
      {
        path: 'tracer',
        data: { section: 'Auditing', title: 'Pallet Tracer' },
        loadComponent: () =>
          import(
            './features/tracer/pallet-tracer/pallet-tracer.component'
          ).then((c) => c.PalletTracerComponent),
      },
      {
        path: 'picking',
        data: { section: 'Warehouse Ops', title: 'Order Picking' },
        loadComponent: () =>
          import('./features/picking/picking.component').then(
            (c) => c.PickingComponent
          ),
      },
      {
        path: 'shipping',
        data: { section: 'Warehouse Ops', title: 'Shipping' },
        loadComponent: () =>
          import('./features/shipping/shipping.component').then(
            (c) => c.ShippingComponent
          ),
      },
      {
        path: 'billing',
        canActivate: [financeGuard],
        data: { section: 'Administration', title: 'Billing & Invoicing' },
        loadComponent: () =>
          import('./features/billing/invoice-list/invoice-list.component').then(
            (c) => c.InvoiceListComponent
          ),
      },
      {
        path: 'billing/:id',
        canActivate: [financeGuard],
        data: { section: 'Administration', title: 'Invoice Details' },
        loadComponent: () =>
          import(
            './features/billing/invoice-detail/invoice-detail.component'
          ).then((c) => c.InvoiceDetailComponent),
      },
      {
        path: 'admin/company',
        canActivate: [adminGuard],
        data: { section: 'Administration', title: 'Company Profile' },
        loadComponent: () =>
          import(
            './features/admin/company-management/company-management.component'
          ).then((c) => c.CompanyManagementComponent),
      },
      {
        path: 'setup/warehouses',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Warehouses' },
        loadComponent: () =>
          import(
            './features/admin/warehouse-management/warehouse-management.component'
          ).then((c) => c.WarehouseManagementComponent),
        children: [
          {
            path: 'detail/:id',
            loadComponent: () =>
              import(
                './features/admin/warehouse-management/warehouse-detail/warehouse-detail.component'
              ).then((c) => c.WarehouseDetailComponent),
          },
          {
            path: 'new',
            loadComponent: () =>
              import(
                './features/admin/warehouse-management/warehouse-detail/warehouse-detail.component'
              ).then((c) => c.WarehouseDetailComponent),
          },
          {
            path: '',
            loadComponent: () =>
              import(
                './features/admin/warehouse-management/warehouse-list/warehouse-list.component'
              ).then((c) => c.WarehouseListComponent),
          },
        ],
      },
      {
        path: 'setup/rooms',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Rooms & Zones' },
        loadComponent: () =>
          import(
            './features/admin/location-management/location-management.component'
          ).then((c) => c.LocationManagementComponent),
        children: [
          {
            path: 'detail/:id',
            loadComponent: () =>
              import(
                './features/admin/location-management/room-detail/room-detail.component'
              ).then((c) => c.RoomDetailComponent),
          },
          {
            path: 'new',
            loadComponent: () =>
              import(
                './features/admin/location-management/room-detail/room-detail.component'
              ).then((c) => c.RoomDetailComponent),
          },
          {
            path: '',
            loadComponent: () =>
              import(
                './features/admin/location-management/room-list/room-list.component'
              ).then((c) => c.RoomListComponent),
          },
        ],
      },
      {
        path: 'setup/dock-yard',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Docks & Yards' },
        loadComponent: () => import('./features/admin/dock-yard-setup/dock-yard-setup.component')
          .then(c => c.DockYardSetupComponent)
      },
      {
        path: 'setup/suppliers',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Suppliers' },
        loadComponent: () => import('./features/admin/supplier-setup/supplier-setup.component')
          .then(c => c.SupplierSetupComponent)
      },
      {
        path: 'setup/accounts',
        canActivate: [adminGuard], // or financeGuard
        data: { section: 'Master Files', title: 'Customers' },
        loadComponent: () => import('./features/admin/account-setup/account-setup.component')
          .then(c => c.AccountSetupComponent)
      },
      {
        path: 'setup/carriers',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Carriers' },
        loadComponent: () =>
          import(
            './features/admin/carrier-management/carrier-management.component'
          ).then((c) => c.CarrierManagementComponent),
        children: [
          {
            path: 'detail/:id',
            loadComponent: () =>
              import(
                './features/admin/carrier-management/carrier-detail/carrier-detail.component'
              ).then((c) => c.CarrierDetailComponent),
          },
          {
            path: 'new',
            loadComponent: () =>
              import(
                './features/admin/carrier-management/carrier-detail/carrier-detail.component'
              ).then((c) => c.CarrierDetailComponent),
          },
          {
            path: '',
            loadComponent: () =>
              import(
                './features/admin/carrier-management/carrier-list/carrier-list.component'
              ).then((c) => c.CarrierListComponent),
          },
        ],
      },
      {
        path: 'setup/units-of-measure',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Units of Measure' },
        loadComponent: () => import('./features/admin/uom-setup/uom-setup.component')
          .then(c => c.UomSetupComponent)
      },
      {
        path: 'setup/pallet-types',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Pallet Types' },
        loadComponent: () => import('./features/admin/pallet-type-setup/pallet-type-setup.component')
          .then(c => c.PalletTypeSetupComponent)
      },
      {
        path: 'admin/users',
        canActivate: [adminGuard],
        data: { section: 'Administration', title: 'Users & Roles' },
        loadComponent: () =>
          import(
            './features/admin/user-management/user-management.component'
          ).then((c) => c.UserManagementComponent),
      },
      {
        path: 'admin/rates',
        canActivate: [financeGuard],
        data: { section: 'Master Files', title: 'Rates' },
        loadComponent: () =>
          import(
            './features/admin/rate-management/rate-management.component'
          ).then((c) => c.RateManagementComponent),
        children: [
          {
            path: 'detail/:id',
            loadComponent: () =>
              import(
                './features/admin/rate-management/rate-detail/rate-detail.component'
              ).then((c) => c.RateDetailComponent),
          },
          {
            path: 'new',
            loadComponent: () =>
              import(
                './features/admin/rate-management/rate-detail/rate-detail.component'
              ).then((c) => c.RateDetailComponent),
          },
          {
            path: '',
            loadComponent: () =>
              import(
                './features/admin/rate-management/rate-list/rate-list.component'
              ).then((c) => c.RateListComponent),
          },
        ],
      },
      {
        path: 'admin/materials',
        canActivate: [adminGuard],
        data: { section: 'Master Files', title: 'Materials' },
        loadComponent: () =>
          import(
            './features/admin/material-management/material-management.component'
          ).then((c) => c.MaterialManagementComponent),
        children: [
          {
            path: 'detail/:id',
            loadComponent: () =>
              import(
                './features/admin/material-management/material-detail/material-detail.component'
              ).then((c) => c.MaterialDetailComponent),
          },
          {
            path: 'new',
            loadComponent: () =>
              import(
                './features/admin/material-management/material-detail/material-detail.component'
              ).then((c) => c.MaterialDetailComponent),
          },
          {
            path: '',
            loadComponent: () =>
              import(
                './features/admin/material-management/material-list/material-list.component'
              ).then((c) => c.MaterialListComponent),
          },
        ],
      },
      {
        path: 'reports/inventory-ledger',
        canActivate: [financeGuard],
        data: { section: 'Auditing', title: 'Inventory Ledger' },
        loadComponent: () =>
          import(
            './features/reports/inventory-ledger/inventory-ledger.component'
          ).then((c) => c.InventoryLedgerComponent),
      },
      {
        path: 'reports/stock-on-hand',
        canActivate: [financeGuard],
        data: { section: 'Auditing', title: 'Stock on Hand' },
        loadComponent: () =>
          import(
            './features/reports/stock-on-hand/stock-on-hand.component'
          ).then((c) => c.StockOnHandComponent),
      },
      {
        path: 'reports/custom',
        canActivate: [financeGuard],
        data: { section: 'Auditing', title: 'Report Generator' },
        loadComponent: () =>
          import(
            './features/reports/custom-report/custom-report.component'
          ).then((c) => c.CustomReportComponent),
      },
      {
        path: 'reports/cycle-count-variance',
        canActivate: [financeGuard],
        data: { section: 'Auditing', title: 'Cycle Count Variance' },
        loadComponent: () =>
          import(
            './features/reports/cycle-count-variance/cycle-count-variance.component'
          ).then((c) => c.CycleCountVarianceComponent),
      },
      {
        path: 'reports/activity-log',
        canActivate: [adminGuard],
        data: { section: 'Auditing', title: 'Activity Logs' },
        loadComponent: () =>
          import('./features/reports/activity-log/activity-log.component').then(
            (c) => c.ActivityLogComponent
          ),
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
  {
    path: 'mobile',
    canActivate: [authGuard],
    loadChildren: () =>
      import('./features/mobile/mobile.routes').then((m) => m.MOBILE_ROUTES),
  },
  { path: '**', redirectTo: '', pathMatch: 'full' },
];

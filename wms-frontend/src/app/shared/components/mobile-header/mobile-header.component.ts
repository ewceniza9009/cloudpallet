import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-mobile-header',
  standalone: true,
  imports: [CommonModule, RouterModule, MatButtonModule, MatIconModule],
  template: `
    <header class="mobile-header-root">
      <button
        mat-icon-button
        type="button"
        class="back-btn"
        (click)="onBack()"
        [attr.aria-label]="'Back to ' + (title ? 'menu' : 'previous')"
      >
        <mat-icon>{{ backIcon }}</mat-icon>
      </button>

      <div class="header-titles">
        <h1>{{ title }}</h1>
        <span class="subtitle" *ngIf="subtitle">{{ subtitle }}</span>
      </div>

      <div class="header-actions">
        <button
          mat-icon-button
          type="button"
          class="action-icon-btn"
          *ngIf="showSearch"
          (click)="searchToggled.emit(!searchActive); searchActive = !searchActive"
          [class.active]="searchActive"
          [attr.aria-label]="searchActive ? 'Close search' : 'Search tasks'"
          [attr.aria-pressed]="searchActive"
        >
          <mat-icon>{{ searchActive ? 'close' : 'search' }}</mat-icon>
        </button>
        <button
          mat-icon-button
          type="button"
          class="action-icon-btn"
          *ngIf="showRefresh"
          (click)="refresh.emit()"
          [disabled]="isLoading"
          aria-label="Refresh tasks"
        >
          <mat-icon [class.spinning]="isLoading">refresh</mat-icon>
        </button>
        <button
          mat-icon-button
          type="button"
          class="action-icon-btn"
          *ngIf="showHelp"
          (click)="help.emit()"
          aria-label="Workflow help"
        >
          <mat-icon>help_outline</mat-icon>
        </button>
      </div>
    </header>
  `,
  styles: [`
    .mobile-header-root {
      padding: max(0.75rem, env(safe-area-inset-top)) 1rem 0.75rem 1rem;
      background: var(--glass-bg);
      backdrop-filter: var(--glass-blur);
      -webkit-backdrop-filter: var(--glass-blur);
      color: var(--mat-sys-on-surface);
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      box-shadow: var(--glow-soft);
      z-index: 1000;
      position: sticky;
      top: 0;
    }
    .back-btn,
    .action-icon-btn {
      flex-shrink: 0;
      min-width: 44px;
      min-height: 44px;
      color: var(--mat-sys-on-surface) !important;
      border-radius: 10px;
    }
    .back-btn {
      background: var(--mat-sys-surface-container) !important;
      border: 1px solid var(--mat-sys-outline-variant);
    }
    .header-titles {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      h1 {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 700;
        color: var(--mat-sys-on-surface) !important;
        line-height: 1.2;
        letter-spacing: -0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .subtitle {
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--mat-sys-primary);
        letter-spacing: 0.04em;
        margin-top: 2px;
        text-transform: uppercase;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
    .header-actions {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .spinning {
      animation: rotate 1.2s linear infinite;
    }
    .active {
      color: var(--mat-sys-primary) !important;
      background: rgba(var(--mat-sys-primary-rgb), 0.12) !important;
    }
    @keyframes rotate {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinning { animation: none; }
    }
  `]
})
export class MobileHeaderComponent {
  @Input() title: string = '';
  @Input() subtitle: string = '';
  @Input() backLink: string = '/mobile/menu';
  @Input() backIcon: string = 'arrow_back';
  @Input() showHelp: boolean = false;
  @Input() showSearch: boolean = false;
  @Input() showRefresh: boolean = false;
  @Input() isLoading: boolean = false;

  @Output() help = new EventEmitter<void>();
  @Output() refresh = new EventEmitter<void>();
  @Output() searchToggled = new EventEmitter<boolean>();

  searchActive = false;
  private router = inject(Router);

  onBack(): void {
    if (this.backLink) {
      this.router.navigate([this.backLink]);
    }
  }
}

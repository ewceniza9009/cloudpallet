import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MobileService } from '../../../core/services/mobile.service';
import { CameraScannerComponent } from '../camera-scanner/camera-scanner.component';

@Component({
  selector: 'app-scan-hub',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    CameraScannerComponent,
  ],
  template: `
    <div class="scan-hub-wrapper">
      <input
        #scannerInput
        type="text"
        class="hidden-scanner"
        (keyup.enter)="onScan($event)"
        aria-label="Hardware barcode scanner input"
      />

      <div
        class="scan-hub-card"
        [class.state-success]="effectiveState() === 'success'"
        [class.state-error]="effectiveState() === 'error'"
        (click)="focusScanner()"
      >
        <div
          class="status-indicator"
          [class.success]="effectiveState() === 'success'"
          [class.error]="effectiveState() === 'error'"
        >
          <mat-icon class="status-icon">
            {{
              effectiveState() === 'success'
                ? 'check_circle'
                : effectiveState() === 'error'
                  ? 'error_outline'
                  : icon
            }}
          </mat-icon>
        </div>

        <div class="text-content">
          <h2>{{ title }}</h2>
          <p>{{ description }}</p>
        </div>

        <div
          class="feedback-banner"
          *ngIf="feedbackMessage && effectiveState() !== 'idle'"
          [class.banner-success]="effectiveState() === 'success'"
          [class.banner-error]="effectiveState() === 'error'"
          role="status"
        >
          <mat-icon aria-hidden="true">
            {{ effectiveState() === 'success' ? 'check_circle' : 'error_outline' }}
          </mat-icon>
          <span>{{ feedbackMessage }}</span>
        </div>

        <div class="actions-stack">
          <button
            mat-flat-button
            color="primary"
            type="button"
            class="camera-primary-btn"
            (click)="onCameraScan($event)"
          >
            <mat-icon>photo_camera</mat-icon>
            <span>Open Camera Scanner</span>
          </button>

          <button
            mat-stroked-button
            type="button"
            class="manual-toggle-btn"
            (click)="toggleManual($event)"
          >
            <mat-icon>{{ showManual() ? 'close' : 'keyboard' }}</mat-icon>
            <span>{{ showManual() ? 'Cancel Manual Entry' : 'Use Keyboard Entry' }}</span>
          </button>
        </div>

        <div class="manual-input-area" *ngIf="showManual()" (click)="$event.stopPropagation()">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>{{ placeholder }}</mat-label>
            <input
              matInput
              [(ngModel)]="manualVal"
              (keyup.enter)="onManualSubmit()"
              [placeholder]="placeholder"
            />
            <button
              mat-icon-button
              matSuffix
              type="button"
              (click)="onManualSubmit()"
              [disabled]="!manualVal.trim()"
              aria-label="Submit manual barcode"
            >
              <mat-icon>send</mat-icon>
            </button>
          </mat-form-field>
        </div>
      </div>

      <app-camera-scanner
        *ngIf="showCamera()"
        (scan)="handleCameraScan($event)"
        (closed)="showCamera.set(false)"
      ></app-camera-scanner>
    </div>
  `,
  styles: [`
    .scan-hub-wrapper {
      width: 100%;
      position: relative;
    }
    .hidden-scanner {
      position: absolute;
      opacity: 0;
      left: -9999px;
      pointer-events: none;
    }
    .scan-hub-card {
      background: var(--mat-sys-surface);
      border-radius: 20px;
      border: 1px solid var(--mat-sys-outline-variant);
      padding: 1.35rem 1.15rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      box-shadow: var(--glow-soft);
      transition: border-color 0.2s ease, background-color 0.2s ease, transform 0.2s ease;
      cursor: pointer;

      &.state-success {
        border-color: var(--status-success-border);
        background: var(--status-success-bg);
      }
      &.state-error {
        border-color: var(--status-danger-border);
        background: var(--status-danger-bg);
        animation: scanShake 0.35s ease;
      }
    }
    .status-indicator {
      width: 68px;
      height: 68px;
      border-radius: 18px;
      background: rgba(var(--mat-sys-primary-rgb), 0.12);
      border: 2px solid rgba(var(--mat-sys-primary-rgb), 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 1rem;
      transition: transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease;

      &.success {
        background: var(--status-success-bg);
        border-color: var(--status-success-fg);
        transform: scale(1.05);
        .status-icon { color: var(--status-success-fg); }
      }
      &.error {
        background: var(--status-danger-bg);
        border-color: var(--status-danger-fg);
        .status-icon { color: var(--status-danger-fg); }
      }
    }
    .status-icon {
      font-size: 2.25rem;
      width: 2.25rem;
      height: 2.25rem;
      color: var(--mat-sys-primary);
    }
    .text-content {
      margin-bottom: 1.1rem;
      max-width: 100%;
      h2 {
        font-size: 1.15rem;
        font-weight: 700;
        color: var(--mat-sys-on-surface) !important;
        margin: 0 0 0.35rem;
      }
      p {
        color: var(--mat-sys-on-surface-variant);
        font-size: 0.88rem;
        line-height: 1.45;
        margin: 0 auto;
        max-width: 100%;
        overflow-wrap: anywhere;
      }
    }
    .feedback-banner {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      max-width: 100%;
      text-align: left;
      overflow-wrap: anywhere;
      padding: 8px 14px;
      border-radius: 10px;
      font-size: 0.84rem;
      font-weight: 600;
      margin-bottom: 1rem;
      border: 1px solid transparent;

      mat-icon { flex-shrink: 0; font-size: 18px; width: 18px; height: 18px; }
      &.banner-success {
        background: var(--status-success-bg);
        color: var(--status-success-fg);
        border-color: var(--status-success-border);
      }
      &.banner-error {
        background: var(--status-danger-bg);
        color: var(--status-danger-fg);
        border-color: var(--status-danger-border);
      }
    }
    .actions-stack {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      width: 100%;
      max-width: 320px;
    }
    .camera-primary-btn,
    .manual-toggle-btn {
      min-height: 48px !important;
      height: 48px !important;
      border-radius: 12px !important;
      font-weight: 600 !important;
      width: 100%;
    }
    .manual-input-area {
      margin-top: 1rem;
      width: 100%;
      max-width: 320px;
    }
    .full-width {
      width: 100%;
    }
    @keyframes scanShake {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-6px); }
      40%, 80% { transform: translateX(6px); }
    }
    @media (prefers-reduced-motion: reduce) {
      .scan-hub-card.state-error { animation: none; }
    }
  `]
})
export class ScanHubComponent implements AfterViewInit {
  @Input() title: string = 'SCAN BARCODE';
  @Input() description: string = 'Point your device at a barcode to begin.';
  @Input() icon: string = 'qr_code_scanner';
  @Input() placeholder: string = 'Enter Value Manually...';
  @Input() feedbackState: 'idle' | 'success' | 'error' = 'idle';
  @Input() feedbackMessage: string | null = null;

  @Output() scan = new EventEmitter<string>();

  @ViewChild('scannerInput') scannerInput!: ElementRef<HTMLInputElement>;

  private mobile = inject(MobileService);

  showManual = signal(false);
  showCamera = signal(false);
  internalFlash = signal<'idle' | 'success'>('idle');
  manualVal = '';

  effectiveState = computed<'idle' | 'success' | 'error'>(() => {
    if (this.feedbackState !== 'idle') return this.feedbackState;
    return this.internalFlash();
  });

  ngAfterViewInit(): void {
    this.focusScanner();
  }

  focusScanner(): void {
    if (this.scannerInput && !this.showManual()) {
      this.scannerInput.nativeElement.focus();
    }
  }

  onScan(event: Event): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.trim();
    if (val) {
      this.handleInput(val);
      input.value = '';
    }
  }

  onManualSubmit(): void {
    const val = this.manualVal.trim();
    if (val) {
      this.handleInput(val);
      this.manualVal = '';
      this.showManual.set(false);
    }
  }

  private handleInput(val: string): void {
    this.mobile.notifyScan();
    this.internalFlash.set('success');
    this.scan.emit(val);
    setTimeout(() => this.internalFlash.set('idle'), 1100);
  }

  toggleManual(event: Event): void {
    event.stopPropagation();
    this.showManual.update(v => !v);
  }

  onCameraScan(event: Event): void {
    event.stopPropagation();
    this.showCamera.set(true);
  }

  handleCameraScan(result: string): void {
    this.showCamera.set(false);
    this.handleInput(result);
  }
}

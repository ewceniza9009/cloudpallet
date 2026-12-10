import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class HttpStatusService {
  private activeRequests = 0;
  private wakeTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly COLD_START_THRESHOLD_MS = 3500;

  public isServerWakingUp = signal(false);

  requestStarted(): void {
    this.activeRequests++;
    if (this.activeRequests === 1 && !this.wakeTimer) {
      this.wakeTimer = setTimeout(() => {
        if (this.activeRequests > 0) {
          this.isServerWakingUp.set(true);
        }
      }, this.COLD_START_THRESHOLD_MS);
    }
  }

  requestFinished(): void {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    if (this.activeRequests === 0) {
      if (this.wakeTimer) {
        clearTimeout(this.wakeTimer);
        this.wakeTimer = null;
      }
      if (this.isServerWakingUp()) {
        this.isServerWakingUp.set(false);
      }
    }
  }
}

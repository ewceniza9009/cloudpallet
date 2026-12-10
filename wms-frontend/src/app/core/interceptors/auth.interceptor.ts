import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, finalize, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { HttpStatusService } from '../services/http-status.service';

let lastToastAt = 0;
function showThrottledToast(
  snackBar: MatSnackBar,
  message: string,
  panelClass: string,
  duration = 5000
): void {
  const now = Date.now();
  if (now - lastToastAt < 4000) return;
  lastToastAt = now;
  snackBar.open(message, 'Close', { duration, panelClass: [panelClass] });
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const httpStatus = inject(HttpStatusService);
  const router = inject(Router);
  const snackBar = inject(MatSnackBar);

  const token = authService.getToken();
  const request = token
    ? req.clone({ headers: req.headers.set('Authorization', `Bearer ${token}`) })
    : req;

  const isAuthEndpoint =
    req.url.includes('/Authentication/login') ||
    req.url.includes('/Authentication/register');

  httpStatus.requestStarted();

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if (!isAuthEndpoint) {
        if (error.status === 401) {
          authService.logout();
          router.navigate(['/login']);
          showThrottledToast(snackBar, 'Session expired. Please sign in again.', 'error-snackbar');
        } else if (error.status === 403) {
          showThrottledToast(snackBar, 'You do not have permission to perform this action.', 'warning-snackbar');
        } else if (error.status === 0) {
          showThrottledToast(
            snackBar,
            'Unable to reach server. It may be waking up—please try again shortly.',
            'warning-snackbar'
          );
        }
      }
      return throwError(() => error);
    }),
    finalize(() => httpStatus.requestFinished())
  );
};

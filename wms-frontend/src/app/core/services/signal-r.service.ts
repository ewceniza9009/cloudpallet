import { Injectable, inject, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

export interface DockStatusUpdate {
  dockId: string;
  isAvailable: boolean;
  appointmentId: string | null;
}

export interface NotificationDto {
  icon: string;
  text: string;
  time: string;
}

// Add warehouseId to the temperature alert payload ---
export interface TemperatureAlert {
    warehouseId: string;
    roomId: string;
    roomName: string;
    currentTemperature: number;
    threshold: number;
}

@Injectable({ providedIn: 'root' })
export class SignalRService {
  private tempHubConnection?: signalR.HubConnection;
  private dockHubConnection?: signalR.HubConnection;
  private notificationHubConnection?: signalR.HubConnection;
  private authService = inject(AuthService);
  private isStarting = false;

  public connectionState = signal<'connected' | 'reconnecting' | 'disconnected'>('disconnected');
  public temperatureAlerts$ = new Subject<TemperatureAlert>(); // MODIFIED
  public dockStatusUpdate$ = new Subject<DockStatusUpdate>();
  public notificationReceived$ = new Subject<NotificationDto>();

  public startConnections = async (): Promise<void> => {
    if (this.isStarting || this.connectionState() === 'connected') {
      return;
    }

    this.isStarting = true;
    await this.stopConnections();

    const accessTokenFactory = () => this.authService.getToken()!;

    this.tempHubConnection = new signalR.HubConnectionBuilder()
      .withUrl(environment.hubs.temperature, { accessTokenFactory })
      .withAutomaticReconnect().build();

    this.dockHubConnection = new signalR.HubConnectionBuilder()
      .withUrl(environment.hubs.docks, { accessTokenFactory })
      .withAutomaticReconnect().build();

    this.notificationHubConnection = new signalR.HubConnectionBuilder()
      .withUrl(environment.hubs.notifications, { accessTokenFactory })
      .withAutomaticReconnect().build();

    this.registerLifecycleHandlers(this.tempHubConnection);
    this.registerLifecycleHandlers(this.dockHubConnection);
    this.registerLifecycleHandlers(this.notificationHubConnection);

    this.addTemperatureAlertListener();
    this.addDockStatusUpdateListener();
    this.addNotificationReceivedListener();

    try {
      const results = await Promise.allSettled([
        this.tempHubConnection.start(),
        this.dockHubConnection.start(),
        this.notificationHubConnection.start()
      ]);

      const anyConnected = results.some(r => r.status === 'fulfilled');
      results.forEach((r, idx) => {
        if (r.status === 'rejected') {
          const names = ['Temperature', 'Dock', 'Notification'];
          console.error(`${names[idx]} Hub connection failed:`, r.reason);
        }
      });

      this.connectionState.set(anyConnected ? 'connected' : 'disconnected');
    } finally {
      this.isStarting = false;
    }
  }

  public stopConnections = async (): Promise<void> => {
    const stops: Promise<void>[] = [];
    if (this.tempHubConnection) {
      stops.push(this.tempHubConnection.stop().catch(err => console.error('Error stopping Temperature Hub:', err)));
    }
    if (this.dockHubConnection) {
      stops.push(this.dockHubConnection.stop().catch(err => console.error('Error stopping Dock Hub:', err)));
    }
    if (this.notificationHubConnection) {
      stops.push(this.notificationHubConnection.stop().catch(err => console.error('Error stopping Notification Hub:', err)));
    }
    await Promise.allSettled(stops);
    this.tempHubConnection = undefined;
    this.dockHubConnection = undefined;
    this.notificationHubConnection = undefined;
    this.connectionState.set('disconnected');
  }

  private registerLifecycleHandlers(connection: signalR.HubConnection): void {
    connection.onreconnecting(() => {
      this.connectionState.set('reconnecting');
    });
    connection.onreconnected(() => {
      this.connectionState.set('connected');
    });
    connection.onclose(() => {
      this.updateAggregateConnectionState();
    });
  }

  private updateAggregateConnectionState(): void {
    const states = [
      this.tempHubConnection?.state,
      this.dockHubConnection?.state,
      this.notificationHubConnection?.state,
    ];
    if (states.some(s => s === signalR.HubConnectionState.Connected)) {
      this.connectionState.set('connected');
    } else if (states.some(s => s === signalR.HubConnectionState.Reconnecting)) {
      this.connectionState.set('reconnecting');
    } else {
      this.connectionState.set('disconnected');
    }
  }

  private addTemperatureAlertListener = () => {
    // Handle the warehouseId parameter ---
    this.tempHubConnection?.on('ReceiveTemperatureAlert', (warehouseId, roomId, roomName, currentTemperature, threshold) => {
      this.temperatureAlerts$.next({ warehouseId, roomId, roomName, currentTemperature, threshold });
    });
  }

  private addDockStatusUpdateListener = () => {
    this.dockHubConnection?.on('ReceiveDockStatusUpdate', (update: DockStatusUpdate) => {
      this.dockStatusUpdate$.next(update);
    });
  }

  private addNotificationReceivedListener = () => {
    this.notificationHubConnection?.on('ReceiveNotification', (notification: NotificationDto) => {
      this.notificationReceived$.next(notification);
    });
  }
}

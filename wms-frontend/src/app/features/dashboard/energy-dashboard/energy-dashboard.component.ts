import { Component, OnDestroy, OnInit, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxChartsModule, Color, ScaleType } from '@swimlane/ngx-charts';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  SignalRService,
  TemperatureAlert,
} from '../../../core/services/signal-r.service';
import { Subscription } from 'rxjs';

import { HttpClient, HttpParams } from '@angular/common/http';
import { WarehouseStateService } from '../../../core/services/warehouse-state.service';

import { environment } from '../../../../environments/environment';

interface RoomDto {
  roomId: string;
  roomName: string;
  targetTemperature: number;
}
interface ChartData {
  name: string;
  value: number;
}
@Component({
  selector: 'app-energy-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    NgxChartsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  templateUrl: './energy-dashboard.component.html',
  styleUrls: ['./energy-dashboard.component.scss'],
})
export class EnergyDashboardComponent implements OnInit, OnDestroy {
  private signalRService = inject(SignalRService);
  private http = inject(HttpClient);
  private warehouseState = inject(WarehouseStateService);

  private sub?: Subscription;
  private apiUrl = environment.apiUrl;
  private roomTargets = new Map<string, number>();
  private readonly handleResize = () => this.updateChartSize();

  roomTemperatures: ChartData[] = [];
  isLoading = true;
  hasError = false;
  lastUpdateTime: Date | null = null;
  updateCount = 0;
  view: [number, number] = [800, 400];
  colorScheme: Color = {
    name: 'temperature',
    selectable: true,
    group: ScaleType.Ordinal,
    domain: ['#00897b', '#00acc1', '#039be5', '#1e88e5', '#3949ab', '#5e35b1'],
  };
  xAxis = true;
  yAxis = true;
  showXAxisLabel = true;
  showYAxisLabel = true;
  showDataLabel = true;
  animations = true;

  constructor() {
    effect(() => {
      this.warehouseState.selectedWarehouseId();
      this.initializeDashboard();
    });
  }

  ngOnInit(): void {
    this.setupResponsiveChart();
  }

  initializeDashboard(): void {
    const warehouseId = this.warehouseState.selectedWarehouseId();
    if (!warehouseId) {
      this.isLoading = false;
      this.hasError = false;
      this.roomTemperatures = [];
      return;
    }
    this.isLoading = true;
    this.hasError = false;
    this.updateCount = 0;

    const params = new HttpParams().set('warehouseId', warehouseId);

    this.http
      .get<RoomDto[]>(`${this.apiUrl}/Warehouse/rooms`, { params })
      .subscribe({
        next: (rooms) => {
          this.roomTargets.clear();
          rooms.forEach(room => this.roomTargets.set(room.roomName, room.targetTemperature));

          this.roomTemperatures = rooms.map((room) => ({
            name: room.roomName,
            value: room.targetTemperature,
          }));
          this.isLoading = false;
          this.lastUpdateTime = new Date();
          setTimeout(() => this.updateChartSize());

          if (this.sub) {
            this.sub.unsubscribe();
          }

          this.sub = this.signalRService.temperatureAlerts$.subscribe(
            (alert) => {
              this.handleTemperatureUpdate(alert);
            }
          );
        },
        error: (err: any) => {
          console.error('Failed to load initial room data', err);
          this.isLoading = false;
          this.hasError = true;
        },
      });
  }

  private handleTemperatureUpdate(alert: TemperatureAlert): void {
    const selectedWarehouseId = this.warehouseState.selectedWarehouseId();
    if (alert.warehouseId !== selectedWarehouseId) {
      return;
    }

    if (!this.roomTargets.has(alert.roomName)) {
      this.roomTargets.set(alert.roomName, alert.threshold);
    }

    const roomIndex = this.roomTemperatures.findIndex(
      (room) => room.name === alert.roomName
    );

    if (roomIndex > -1) {
      this.roomTemperatures[roomIndex].value = alert.currentTemperature;
      this.roomTemperatures = [...this.roomTemperatures];
    } else {
      const newRoom: ChartData = {
        name: alert.roomName,
        value: alert.currentTemperature,
      };
      this.roomTemperatures = [...this.roomTemperatures, newRoom];
    }
    this.updateCount++;
    this.lastUpdateTime = new Date();
  }

  getRoomStatus(room: ChartData): 'optimal' | 'warm' | 'critical' {
    const target = this.roomTargets.get(room.name) ?? room.value;
    const delta = room.value - target;
    if (delta > 4) return 'critical';
    if (delta > 1.5) return 'warm';
    return 'optimal';
  }

  getRoomStatusLabel(room: ChartData): string {
    const status = this.getRoomStatus(room);
    if (status === 'critical') return 'Critical';
    if (status === 'warm') return 'Warm';
    return 'Optimal';
  }

  getRoomStatusIcon(room: ChartData): string {
    const status = this.getRoomStatus(room);
    if (status === 'critical') return 'error';
    if (status === 'warm') return 'warning';
    return 'check_circle';
  }

  calculateAverageTemp(): number {
    if (this.roomTemperatures.length === 0) return 0;
    const sum = this.roomTemperatures.reduce(
      (acc, room) => acc + room.value,
      0
    );
    return sum / this.roomTemperatures.length;
  }

  calculateMinTemp(): number {
    if (this.roomTemperatures.length === 0) return 0;
    return Math.min(...this.roomTemperatures.map((room) => room.value));
  }

  calculateMaxTemp(): number {
    if (this.roomTemperatures.length === 0) return 0;
    return Math.max(...this.roomTemperatures.map((room) => room.value));
  }

  getLastUpdateTime(): string {
    return this.lastUpdateTime
      ? this.lastUpdateTime.toLocaleTimeString()
      : 'Never';
  }

  onSelect(event: any): void {
    console.log('Chart item selected:', event);
  }

  private setupResponsiveChart(): void {
    this.updateChartSize();
    window.addEventListener('resize', this.handleResize);
  }

  private updateChartSize(): void {
    const container = document.querySelector('.chart-container');
    if (container) {
      const width = Math.max(container.clientWidth - 40, 280);
      this.view = [width, 380];
    }
  }

  ngOnDestroy(): void {
    if (this.sub) {
      this.sub.unsubscribe();
    }
    window.removeEventListener('resize', this.handleResize);
  }
}

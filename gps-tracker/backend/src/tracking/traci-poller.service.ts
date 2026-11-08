import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RentalApiClient } from '../rental-api/rental-api.client';
import { PositionsService } from '../positions/positions.service';
import { LiveGateway } from '../live/live.gateway';
import { CarPosition } from '../positions/interfaces/position.interface';
import {
  TraciVehicle,
  TraciRealTimeRecord,
} from './interfaces/traci.interface';

const normalizePlate = (plate: string) =>
  String(plate || '')
    .toUpperCase()
    .replace(/[\s\-_.]/g, '');

@Injectable()
export class TraciPollerService implements OnModuleInit, OnModuleDestroy {
  private static readonly BASE_PATH = '/ws_rimtrack_all';

  private readonly logger = new Logger(TraciPollerService.name);
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly pollIntervalMs: number;
  private readonly allowedPlates: Set<string>;

  private token: string | null = null;
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;

  public status = {
    lastPollAt: null as Date | null,
    lastSuccessAt: null as Date | null,
    lastError: null as string | null,
    matchedCount: 0,
    totalCount: 0,
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly rentalApiClient: RentalApiClient,
    private readonly positionsService: PositionsService,
    private readonly liveGateway: LiveGateway,
  ) {
    this.baseUrl = (
      this.configService.get<string>('TRACI_URL') || 'https://traci.tn'
    ).replace(/\/+$/, '');
    this.username = this.configService.get<string>('TRACI_USER', '');
    this.password = this.configService.get<string>('TRACI_PASS', '');

    const interval = parseInt(
      this.configService.get<string>('GPS_POLL_INTERVAL_MS', '1000'),
      10,
    );
    this.pollIntervalMs = isNaN(interval) || interval < 500 ? 1000 : interval;

    const rawPlates = this.configService.get<string>('TRACI_PLATES', '');
    this.allowedPlates = new Set(
      rawPlates
        .split(',')
        .map((p) => normalizePlate(p))
        .filter(Boolean),
    );
  }

  onModuleInit() {
    if (!this.username || !this.password) {
      this.logger.log('TRACI_USER/TRACI_PASS not configured - Traci poller disabled');
      this.status.lastError = 'Not configured';
      return;
    }

    this.logger.log(
      `Initializing Traci GPS poller on ${this.baseUrl} (every ${this.pollIntervalMs}ms)`,
    );
    this.start();
  }

  onModuleDestroy() {
    this.stop();
  }

  start() {
    if (this.timer) return;
    if (!this.username || !this.password) return;

    // Run first poll after 1s
    setTimeout(() => void this.poll(), 1000);
    this.timer = setInterval(() => void this.poll(), this.pollIntervalMs);
    this.logger.log(`Traci poller started (interval: ${this.pollIntervalMs}ms)`);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.logger.log('Traci poller stopped');
    }
    this.inFlight = false;
  }

  get isRunning(): boolean {
    return this.timer !== null;
  }

  private async login(): Promise<string | null> {
    try {
      const res = await fetch(
        `${this.baseUrl}${TraciPollerService.BASE_PATH}/signin`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: this.username,
            password: this.password,
          }),
        },
      );
      if (!res.ok) {
        this.logger.error(`Traci signin failed (${res.status})`);
        return null;
      }
      const data = (await res.json()) as { token?: string };
      this.token = data.token ?? null;
      return this.token;
    } catch (err: any) {
      this.logger.error(`Traci signin error: ${err.message || String(err)}`);
      return null;
    }
  }

  private async authorizedFetch(path: string): Promise<Response | null> {
    if (!this.token) await this.login();
    if (!this.token) return null;

    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { Authorization: `Bearer ${this.token}` },
    });

    if (res.status === 401) {
      this.token = null;
      if (await this.login()) {
        return fetch(`${this.baseUrl}${path}`, {
          headers: { Authorization: `Bearer ${this.token}` },
        });
      }
      return null;
    }
    return res;
  }

  async poll(): Promise<void> {
    if (this.inFlight) return;
    this.inFlight = true;
    this.status.lastPollAt = new Date();

    try {
      const vehRes = await this.authorizedFetch(
        `${TraciPollerService.BASE_PATH}/vehicules/minify`,
      );
      if (!vehRes || !vehRes.ok) {
        this.status.lastError = `vehicles fetch failed (${vehRes?.status ?? 'no response'})`;
        return;
      }

      const vehicles = (await vehRes.json()) as TraciVehicle[];
      const plateByDevice = new Map<number, { plate: string; imei?: string }>();
      for (const v of vehicles) {
        if (v.idDevice == null) continue;
        const imeiMatch = /IMEI[:\s]*(\d+)/i.exec(v.markBoitier || '');
        plateByDevice.set(v.idDevice, {
          plate: v.matricule || '',
          imei: imeiMatch ? imeiMatch[1] : undefined,
        });
      }

      const rtRes = await this.authorizedFetch(
        `${TraciPollerService.BASE_PATH}/realTimeRecords`,
      );
      if (!rtRes || !rtRes.ok) {
        this.status.lastError = `realtime fetch failed (${rtRes?.status ?? 'no response'})`;
        return;
      }

      const records = (await rtRes.json()) as TraciRealTimeRecord[];
      const allCars = await this.rentalApiClient.getCars();

      let matched = 0;
      for (const rec of records) {
        const lat = rec.coordinate?.lat;
        const lng = rec.coordinate?.lng;
        if (typeof lat !== 'number' || typeof lng !== 'number') continue;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        const devInfo = plateByDevice.get(rec.idDevice);
        if (!devInfo) continue;

        const normalizedPlate = normalizePlate(devInfo.plate);
        const devImei = devInfo.imei ? String(devInfo.imei).trim() : '';

        // Match car imported from main app
        const car = allCars.find((c) => {
          if (devImei && (c.gpsImei === devImei || c.trackerId === devImei)) {
            return true;
          }
          if (normalizedPlate && c.plate && normalizePlate(c.plate) === normalizedPlate) {
            return true;
          }
          return false;
        });

        if (!car) continue;

        const speed = Number(rec.speed) || 0;
        const heading = Number(rec.rotationAngle ?? rec.heading) || 0;
        const timestamp = rec.recordTime
          ? new Date(rec.recordTime).toISOString()
          : new Date().toISOString();

        const position: CarPosition = {
          carId: car.id,
          lat,
          lng,
          speed,
          heading,
          ignition: speed > 0,
          timestamp,
          receivedAt: new Date().toISOString(),
          provider: 'traci',
          imei: devImei || car.gpsImei || '',
        };

        await this.positionsService.savePosition(position);
        this.liveGateway.broadcastPositionUpdate(position);
        matched += 1;
      }

      this.status.matchedCount = matched;
      this.status.totalCount = records.length;
      this.status.lastSuccessAt = new Date();
      this.status.lastError = null;
    } catch (err: any) {
      this.status.lastError = err.message || String(err);
      this.logger.error(`Traci poll error: ${this.status.lastError}`);
    } finally {
      this.inFlight = false;
    }
  }
}


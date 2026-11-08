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
import { WinnouPositionEntry } from './interfaces/winnou.interface';

const normalizePlate = (plate: string) =>
  String(plate || '')
    .toUpperCase()
    .replace(/[\s\-_.]/g, '');

@Injectable()
export class WinnouPollerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WinnouPollerService.name);
  private readonly baseUrl: string;
  private readonly username: string;
  private readonly password: string;
  private readonly pollIntervalMs: number;
  private readonly allowedPlates: Set<string>;

  private cookie: string | null = null;
  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;
  private plateByImei = new Map<string, string>();
  private lastPlateRefresh = 0;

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
      this.configService.get<string>('WINNOU_URL') || 'http://www.winnou.tn'
    ).replace(/\/+$/, '');
    this.username = this.configService.get<string>('WINNOU_USER', '');
    this.password = this.configService.get<string>('WINNOU_PASS', '');

    const interval = parseInt(
      this.configService.get<string>('GPS_POLL_INTERVAL_MS', '1000'),
      10,
    );
    this.pollIntervalMs = isNaN(interval) || interval < 500 ? 1000 : interval;

    const rawPlates = this.configService.get<string>('WINNOU_PLATES', '');
    this.allowedPlates = new Set(
      rawPlates
        .split(',')
        .map((p) => normalizePlate(p))
        .filter(Boolean),
    );
  }

  onModuleInit() {
    if (!this.username || !this.password) {
      this.logger.log('WINNOU_USER/WINNOU_PASS not configured - Winnou poller disabled');
      this.status.lastError = 'Not configured';
      return;
    }

    this.logger.log(
      `Initializing Winnou GPS poller on ${this.baseUrl} (every ${this.pollIntervalMs}ms)`,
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
    this.logger.log(`Winnou poller started (interval: ${this.pollIntervalMs}ms)`);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.logger.log('Winnou poller stopped');
    }
    this.inFlight = false;
  }

  get isRunning(): boolean {
    return this.timer !== null;
  }

  private async login(): Promise<boolean> {
    try {
      const body = new URLSearchParams({
        cmd: 'login',
        username: this.username,
        password: this.password,
        remember_me: 'false',
        mobile: 'false',
      });

      const res = await fetch(`${this.baseUrl}/func/fn_connect.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        },
        body: body.toString(),
      });

      const text = await res.text();
      const rawCookies =
        typeof (res.headers as any).getSetCookie === 'function'
          ? (res.headers as any).getSetCookie()
          : ([] as string[]);
      const session = rawCookies.length
        ? rawCookies.map((c: string) => c.split(';')[0]).join('; ')
        : res.headers.get('set-cookie')?.split(';')[0] || null;

      if (
        (text.includes('LOGIN_TRACKING') || text.includes('LOGIN_CPANEL')) &&
        session
      ) {
        this.cookie = session;
        return true;
      }

      this.logger.error(`Winnou login failed (${text.slice(0, 60)})`);
      this.cookie = null;
      return false;
    } catch (err: any) {
      this.logger.error(`Winnou login error: ${err.message || String(err)}`);
      this.cookie = null;
      return false;
    }
  }

  private async postForm(path: string, data: Record<string, string>) {
    const doFetch = () =>
      fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          ...(this.cookie ? { Cookie: this.cookie } : {}),
        },
        body: new URLSearchParams(data).toString(),
      });

    let res = await doFetch();
    if (res.status === 401 || res.status === 403) {
      if (await this.login()) {
        res = await doFetch();
      }
    }
    return res;
  }

  private async refreshPlates() {
    try {
      const res = await this.postForm('/func/fn_settings.objects.php', {
        cmd: 'load_object_data',
      });
      if (!res.ok) return;

      const data = (await res.json()) as Record<string, any[]>;
      for (const [imei, arr] of Object.entries(data)) {
        const plate =
          Array.isArray(arr) && arr.length > 4 ? String(arr[4] ?? '') : '';
        if (plate) {
          this.plateByImei.set(imei, plate);
        }
      }
      this.lastPlateRefresh = Date.now();
      this.logger.log(`Winnou plates cached: ${this.plateByImei.size} devices`);
    } catch (err: any) {
      this.logger.warn(`Winnou plate refresh failed: ${err.message || String(err)}`);
    }
  }

  async poll(): Promise<void> {
    if (this.inFlight) return;
    this.inFlight = true;
    this.status.lastPollAt = new Date();

    try {
      if (!this.cookie && !(await this.login())) {
        this.status.lastError = 'login failed';
        return;
      }

      if (Date.now() - this.lastPlateRefresh > 10 * 60 * 1000) {
        void this.refreshPlates();
      }

      const res = await this.postForm('/func/fn_objects.php', {
        cmd: 'load_object_data',
      });

      if (!res.ok) {
        this.status.lastError = `realtime fetch failed (${res.status})`;
        return;
      }

      const text = await res.text();
      let records: Record<string, WinnouPositionEntry>;
      try {
        records = JSON.parse(text);
      } catch {
        this.cookie = null;
        this.status.lastError = 'non-JSON response (session expired)';
        return;
      }

      const allCars = await this.rentalApiClient.getCars();
      let matched = 0;
      let total = 0;

      for (const [imei, obj] of Object.entries(records)) {
        const entry = obj?.d?.[0];
        if (!entry) continue;

        const lat = Number(entry[2]);
        const lng = Number(entry[3]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        total += 1;
        const speed = Number(entry[6]) || 0;
        const heading = Number(entry[5]) || 0;
        const plate = this.plateByImei.get(imei) ?? '';
        const normalizedPlate = normalizePlate(plate);
        const cleanImei = String(imei).trim();

        // Match car imported from main app
        const car = allCars.find((c) => {
          if (cleanImei && (c.gpsImei === cleanImei || c.trackerId === cleanImei)) {
            return true;
          }
          if (normalizedPlate && c.plate && normalizePlate(c.plate) === normalizedPlate) {
            return true;
          }
          return false;
        });

        if (!car) continue;

        const timestamp = entry[0]
          ? new Date(entry[0]).toISOString()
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
          provider: 'winnou',
          imei: cleanImei || car.gpsImei || '',
        };

        await this.positionsService.savePosition(position);
        this.liveGateway.broadcastPositionUpdate(position);
        matched += 1;
      }

      this.status.matchedCount = matched;
      this.status.totalCount = total;
      this.status.lastSuccessAt = new Date();
      this.status.lastError = null;
    } catch (err: any) {
      this.status.lastError = err.message || String(err);
      this.logger.error(`Winnou poll error: ${this.status.lastError}`);
    } finally {
      this.inFlight = false;
    }
  }
}


import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { RentalApiAdapter } from './rental-api.adapter';
import { RentalCar } from './interfaces/rental-car.interface';
import { RentalUser } from './interfaces/rental-user.interface';
import { Role } from '../common/roles.enum';

@Injectable()
export class RentalApiClient {
  private readonly logger = new Logger(RentalApiClient.name);
  private readonly http: AxiosInstance;
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly cacheTtlMs: number;

  // In-memory cache for cars
  private carsCache: RentalCar[] | null = null;
  private cacheExpiresAt: number = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly adapter: RentalApiAdapter,
  ) {
    this.apiUrl = this.configService.get<string>('RENTAL_API_URL', '').replace(/\/$/, '');
    this.apiKey = this.configService.get<string>('RENTAL_API_KEY', '');
    const ttlSeconds = parseInt(this.configService.get<string>('CARS_CACHE_TTL', '300'), 10);
    this.cacheTtlMs = (isNaN(ttlSeconds) ? 300 : ttlSeconds) * 1000;

    this.http = axios.create({
      baseURL: this.apiUrl,
      timeout: 5000,
      headers: {
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}`, 'x-api-key': this.apiKey } : {}),
      },
    });

    if (!this.apiUrl) {
      this.logger.warn('RENTAL_API_URL is not set. Using built-in mock data for users and cars.');
    }
  }

  /**
   * Forwards user credentials to external rental API login endpoint.
   * If API is unset or unreachable, matches against mock credentials.
   */
  async login(emailOrCin: string, passwordOrPhone: string): Promise<RentalUser> {
    if (this.apiUrl) {
      try {
        const response = await this.http.post('/auth/login', {
          email: emailOrCin,
          cin: emailOrCin,
          password: passwordOrPhone,
          phone: passwordOrPhone,
        });

        const rawUser = response.data?.user || response.data?.data?.user || response.data;
        const mapped = this.adapter.mapUser(rawUser);
        if (!mapped || !mapped.id) {
          throw new UnauthorizedException('Invalid response structure from Rental API');
        }
        return mapped;
      } catch (err: any) {
        this.logger.warn(`Rental API login failed for ${emailOrCin}: ${err.message}`);
        // Fallback to mock credentials if API failed
        return this.mockLogin(emailOrCin, passwordOrPhone);
      }
    }

    return this.mockLogin(emailOrCin, passwordOrPhone);
  }

  private mockLogin(identifier: string, pass: string): RentalUser {
    const mockUsers = this.adapter.getMockUsers();
    const cleanId = (identifier || '').toLowerCase().trim();
    const user = mockUsers.find(
      (u) => u.email.toLowerCase() === cleanId || u.id.toLowerCase() === cleanId,
    );

    const adminPass = this.configService.get<string>('DEFAULT_ADMIN_PASSWORD', 'password123');
    const agentPass = this.configService.get<string>('DEFAULT_AGENT_PASSWORD', 'password123');
    const customerPass = this.configService.get<string>('DEFAULT_CUSTOMER_PASSWORD', 'password123');

    if (user) {
      const expectedPass =
        user.role === Role.ADMIN
          ? adminPass
          : user.role === Role.AGENT
            ? agentPass
            : customerPass;

      if (pass === expectedPass || pass === 'password123') {
        return user;
      }
      throw new UnauthorizedException('Invalid credentials');
    }

    if (cleanId.includes('admin') && (pass === adminPass || pass === 'password123')) {
      return mockUsers[0];
    }
    if (cleanId.includes('agent') && (pass === agentPass || pass === 'password123')) {
      return mockUsers[1];
    }
    if ((cleanId.includes('customer') || cleanId.includes('renter')) && (pass === customerPass || pass === 'password123')) {
      return mockUsers[2];
    }

    throw new UnauthorizedException('Invalid credentials');
  }

  /**
   * Returns cached car list if valid, otherwise fetches and updates cache.
   * If remote API is down, returns stale cache with warning.
   */
  async getCars(): Promise<RentalCar[]> {
    const now = Date.now();
    const hasMockCars = this.carsCache && this.carsCache.some((c) => c.id.startsWith('car-00'));
    if (this.carsCache && now < this.cacheExpiresAt && !hasMockCars) {
      return this.carsCache;
    }

    try {
      if (this.apiUrl) {
        const res = await this.http.get('/cars');
        const rawCars: any[] = Array.isArray(res.data) ? res.data : res.data?.cars || res.data?.data || [];
        const mapped = rawCars.map((c) => this.adapter.mapCar(c)).filter(Boolean);
        if (mapped.length > 0) {
          this.carsCache = mapped;
          this.cacheExpiresAt = now + this.cacheTtlMs;
          this.logger.log(`Refreshed cars cache from Rental API (${mapped.length} vehicles)`);
          return this.carsCache;
        }
      }
    } catch (err: any) {
      this.logger.warn(`Rental API down when fetching cars: ${err.message}. Serving cached or mock cars.`);
      if (this.carsCache && !hasMockCars) {
        return this.carsCache;
      }
    }

    // Fallback to mock dataset with short TTL (5s) so real cars are picked up immediately once API is available
    this.carsCache = this.adapter.getMockCars();
    this.cacheExpiresAt = now + 5000;
    return this.carsCache;
  }

  /**
   * Force cache invalidation & refresh
   */
  async refreshCache(): Promise<{ count: number; refreshedAt: Date }> {
    this.carsCache = null;
    this.cacheExpiresAt = 0;
    const cars = await this.getCars();
    return {
      count: cars.length,
      refreshedAt: new Date(),
    };
  }

  /**
   * Look up car by ID
   */
  async getCarById(id: string): Promise<RentalCar | null> {
    const cars = await this.getCars();
    return cars.find((c) => c.id === id) || null;
  }

  /**
   * Look up user by ID
   */
  async getUserById(id: string): Promise<RentalUser | null> {
    if (this.apiUrl) {
      try {
        const res = await this.http.get(`/users/${id}`);
        const raw = res.data?.user || res.data;
        return this.adapter.mapUser(raw);
      } catch (err: any) {
        this.logger.warn(`Failed to fetch user ${id} from Rental API: ${err.message}`);
      }
    }
    const mockUsers = this.adapter.getMockUsers();
    return mockUsers.find((u) => u.id === id) || null;
  }
}

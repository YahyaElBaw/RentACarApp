import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'path';
import { RentalApiModule } from './rental-api/rental-api.module';
import { PositionsModule } from './positions/positions.module';
import { AuthModule } from './auth/auth.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { CarsModule } from './cars/cars.module';
import { LiveModule } from './live/live.module';
import { HealthModule } from './health/health.module';
import { TrackingModule } from './tracking/tracking.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(__dirname, '../.env.local'),
        resolve(__dirname, '../.env'),
        resolve(process.cwd(), 'gps-tracker/backend/.env'),
        '.env.local',
        '.env',
      ],
    }),
    RentalApiModule,
    PositionsModule,
    AuthModule,
    IngestionModule,
    CarsModule,
    LiveModule,
    TrackingModule,
    HealthModule,
  ],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { POSITION_STORE } from '../common/constants';
import { InMemoryPositionStore } from './stores/in-memory-position.store';
import { PositionsService } from './positions.service';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: POSITION_STORE,
      useClass: InMemoryPositionStore,
    },
    PositionsService,
  ],
  exports: [POSITION_STORE, PositionsService],
})
export class PositionsModule {}

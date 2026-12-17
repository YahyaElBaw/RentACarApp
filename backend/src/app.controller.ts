import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { AppService } from './app.service';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { Roles } from './auth/decorators/roles.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('version')
  getVersion(): { version: string } {
    return { version: this.appService.getAppVersion() };
  }

  @Get('ping')
  ping(): { ok: boolean; ts: number } {
    // Lightweight keep-alive endpoint — used by Vercel cron to prevent cold starts
    return { ok: true, ts: Date.now() };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Post('admin/backup-db')
  async triggerBackupPost(@Body('uri') customUri?: string) {
    return this.appService.backupDatabase(customUri);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Get('admin/backup-db')
  async triggerBackupGet(@Query('uri') customUri?: string) {
    return this.appService.backupDatabase(customUri);
  }
}

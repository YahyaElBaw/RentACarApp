import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TransferService } from './transfer.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('transfers')
export class TransferController {
  constructor(private readonly transferService: TransferService) {}

  @Get('next-code')
  getNextCode() {
    return this.transferService.generateNextCode().then((code) => ({ code }));
  }

  @Post()
  create(@Body() createDto: any, @Req() req: any) {
    return this.transferService.create(createDto, req.user);
  }

  @Get()
  findAll(@Query('type') type?: string, @Query('status') status?: string) {
    return this.transferService.findAll({ type, status });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.transferService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateDto: any, @Req() req: any) {
    return this.transferService.update(id, updateDto, req.user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.transferService.remove(id, req.user);
  }
}

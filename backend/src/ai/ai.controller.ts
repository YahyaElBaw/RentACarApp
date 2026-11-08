import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AiService, DocImageInput } from './ai.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('extract-client-docs')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async extractClientDocs(@Body() body: { images: DocImageInput[] }) {
    return this.aiService.extractClientDocuments(body.images || []);
  }
}


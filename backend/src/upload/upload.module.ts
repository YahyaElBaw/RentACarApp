import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { CarLogosController } from './car-logos.controller';
import { CloudinaryModule } from '../cloudinary/cloudinary.module';

@Module({
  imports: [CloudinaryModule],
  controllers: [UploadController, CarLogosController],
})
export class UploadModule {}

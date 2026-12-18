import {
  Controller,
  Get,
  Post,
  Req,
  BadRequestException,
  Inject,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { CLOUDINARY } from '../cloudinary/cloudinary.provider';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Busboy = require('busboy');

const CLOUDINARY_FOLDER = 'RentACarData/CarLogos';

function normalizeBrandKey(brand: string): string {
  return brand
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Controller('car-logos')
export class CarLogosController {
  private cachedLogos: Record<string, string> | null = null;
  private cacheTimestamp = 0;

  constructor(@Inject(CLOUDINARY) private readonly cloudinary: any) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getAllLogos(): Promise<{ logos: Record<string, string> }> {
    const now = Date.now();
    if (this.cachedLogos && now - this.cacheTimestamp < 60_000) {
      return { logos: this.cachedLogos };
    }

    try {
      const res = await this.cloudinary.api.resources({
        type: 'upload',
        prefix: `${CLOUDINARY_FOLDER}/`,
        max_results: 200,
      });

      const logos: Record<string, string> = {};
      if (Array.isArray(res?.resources)) {
        for (const item of res.resources) {
          const publicId: string = item.public_id || '';
          const key = publicId.split('/').pop()?.toLowerCase();
          if (key && item.secure_url) {
            logos[key] = item.secure_url;
          }
        }
      }

      this.cachedLogos = logos;
      this.cacheTimestamp = now;
      return { logos };
    } catch {
      return { logos: this.cachedLogos || {} };
    }
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  @Post()
  async uploadBrandLogo(@Req() req: Request) {
    return new Promise<any>((resolve, reject) => {
      let fileBuffer: Buffer | null = null;
      let brandName = '';
      let sizeExceeded = false;

      const busboy = Busboy({
        headers: req.headers,
        limits: { fileSize: 5 * 1024 * 1024, files: 1 },
      });

      busboy.on('field', (fieldname: string, val: string) => {
        if (fieldname === 'brand') {
          brandName = val;
        }
      });

      busboy.on('file', (_fieldname: string, file: NodeJS.ReadableStream) => {
        const chunks: Buffer[] = [];
        file.on('data', (chunk: Buffer) => chunks.push(chunk));
        file.on('limit', () => {
          sizeExceeded = true;
        });
        file.on('end', () => {
          if (!sizeExceeded) {
            fileBuffer = Buffer.concat(chunks);
          }
        });
      });

      busboy.on('finish', async () => {
        if (sizeExceeded) {
          reject(new BadRequestException('Logo size exceeds 5MB limit'));
          return;
        }
        const brandKey = normalizeBrandKey(brandName);
        if (!brandKey) {
          reject(new BadRequestException('Brand name is required'));
          return;
        }
        if (!fileBuffer) {
          reject(new BadRequestException('Logo image file is required'));
          return;
        }

        try {
          const result = await new Promise<any>(
            (resolveUpload, rejectUpload) => {
              const uploadStream = this.cloudinary.uploader.upload_stream(
                {
                  resource_type: 'image',
                  folder: CLOUDINARY_FOLDER,
                  public_id: brandKey,
                  overwrite: true,
                  invalidate: true,
                },
                (error: any, res: any) => {
                  if (error) rejectUpload(error);
                  else resolveUpload(res);
                },
              );
              uploadStream.end(fileBuffer!);
            },
          );

          if (!this.cachedLogos) this.cachedLogos = {};
          this.cachedLogos[brandKey] = result.secure_url;
          this.cacheTimestamp = Date.now();

          resolve({
            brand: brandKey,
            url: result.secure_url,
            publicId: result.public_id,
          });
        } catch (err) {
          reject(err);
        }
      });

      busboy.on('error', () => {
        reject(new BadRequestException('Logo upload failed'));
      });

      req.pipe(busboy);
    });
  }
}

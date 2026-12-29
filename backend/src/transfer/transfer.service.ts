import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Transfer, TransferDocument } from './schemas/transfer.schema';
import { EventsGateway } from '../events/events.gateway';
import { LogService } from '../log/log.service';

@Injectable()
export class TransferService {
  constructor(
    @InjectModel(Transfer.name)
    private readonly transferModel: Model<TransferDocument>,
    private readonly eventsGateway: EventsGateway,
    private readonly logService: LogService,
  ) {}

  async generateNextCode(): Promise<string> {
    const latest = await this.transferModel
      .find({ numTransfer: /^TRF-\d+$/i })
      .select('numTransfer')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();

    let maxNum = 0;
    for (const item of latest) {
      const match = String(item.numTransfer || '').match(/^TRF-(\d+)$/i);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `TRF-${String(maxNum + 1).padStart(5, '0')}`;
  }

  private sanitizePayload(dto: any) {
    const payload = { ...dto };
    if (!payload.client) delete payload.client;
    if (!payload.car) delete payload.car;
    if (!payload.chauffeur) delete payload.chauffeur;
    if (payload.price !== undefined) {
      payload.price = Math.max(0, Number(payload.price) || 0);
    }
    return payload;
  }

  async create(createDto: any, actor?: any): Promise<TransferDocument> {
    const payload = this.sanitizePayload(createDto);
    if (!payload.chauffeur) {
      throw new BadRequestException('Le chauffeur (client de l\'agence) est obligatoire.');
    }
    if (!payload.car) {
      throw new BadRequestException('Le véhicule est obligatoire.');
    }
    if (!payload.numTransfer || !String(payload.numTransfer).trim()) {
      payload.numTransfer = await this.generateNextCode();
    } else {
      payload.numTransfer = String(payload.numTransfer).trim().toUpperCase();
    }

    const existing = await this.transferModel
      .findOne({ numTransfer: payload.numTransfer })
      .lean()
      .exec();
    if (existing) {
      throw new BadRequestException(`Le code ${payload.numTransfer} existe déjà.`);
    }

    const actorId = actor?.id || actor?._id;
    if (actorId) {
      payload.createdBy = actorId;
    }

    const created = new this.transferModel(payload);
    const saved = await created.save();

    this.eventsGateway.broadcastDataChange('transfer:change', {
      action: 'created',
      id: saved._id,
    });

    await this.logService.add({
      action: 'TRANSFER_CREATED',
      actorId: actor?.id,
      actorName: actor?.name,
      role: actor?.role,
      detail: `${saved.type === 'excursion' ? 'Excursion' : 'Transfert'} ${saved.numTransfer} (${saved.start} → ${saved.end}) — ${saved.price} TND`,
    });

    return this.findOne(saved._id.toString());
  }

  async findAll(filters: any = {}): Promise<TransferDocument[]> {
    const query: any = {};
    if (filters.type) query.type = filters.type;
    if (filters.status) query.status = filters.status;

    return this.transferModel
      .find(query)
      .populate({ path: 'chauffeur', model: 'Client', select: 'firstName lastName cin drivingLicense phone phoneCountryCode idCardType isChauffeur address nationality' })
      .populate({ path: 'client', model: 'Client', select: 'firstName lastName cin drivingLicense phone phoneCountryCode idCardType isChauffeur address nationality' })
      .populate({
        path: 'car',
        model: 'Car',
        select: 'brand model matricule color agence',
        populate: { path: 'agence', model: 'Agence', select: 'name address phone mf rc logo' }
      })
      .populate({ path: 'createdBy', model: 'User', select: 'firstName lastName' })
      .sort({ date: -1, createdAt: -1 })
      .lean()
      .exec() as any;
  }

  async findOne(id: string): Promise<TransferDocument> {
    const transfer = await this.transferModel
      .findById(id)
      .populate({ path: 'chauffeur', model: 'Client', select: 'firstName lastName cin drivingLicense phone phoneCountryCode idCardType isChauffeur address nationality' })
      .populate({ path: 'client', model: 'Client', select: 'firstName lastName cin drivingLicense phone phoneCountryCode idCardType isChauffeur address nationality' })
      .populate({
        path: 'car',
        model: 'Car',
        select: 'brand model matricule color agence',
        populate: { path: 'agence', model: 'Agence', select: 'name address phone mf rc logo' }
      })
      .populate({ path: 'createdBy', model: 'User', select: 'firstName lastName' })
      .exec();
    if (!transfer) {
      throw new NotFoundException(`Transfer ${id} not found`);
    }
    return transfer;
  }

  async update(id: string, updateDto: any, actor?: any): Promise<TransferDocument> {
    const payload = this.sanitizePayload(updateDto);
    if (updateDto.client === '' || updateDto.client === null) {
      payload.$unset = { ...(payload.$unset || {}), client: 1 };
      delete payload.client;
    }
    if (payload.numTransfer) {
      payload.numTransfer = String(payload.numTransfer).trim().toUpperCase();
    }

    const updated = await this.transferModel
      .findByIdAndUpdate(id, payload, { new: true })
      .populate({ path: 'chauffeur', model: 'Client', select: 'firstName lastName cin drivingLicense phone phoneCountryCode idCardType isChauffeur address nationality' })
      .populate({ path: 'client', model: 'Client', select: 'firstName lastName cin drivingLicense phone phoneCountryCode idCardType isChauffeur address nationality' })
      .populate({
        path: 'car',
        model: 'Car',
        select: 'brand model matricule color agence',
        populate: { path: 'agence', model: 'Agence', select: 'name address phone mf rc logo' }
      })
      .populate({ path: 'createdBy', model: 'User', select: 'firstName lastName' })
      .exec();

    if (!updated) {
      throw new NotFoundException(`Transfer ${id} not found`);
    }

    this.eventsGateway.broadcastDataChange('transfer:change', {
      action: 'updated',
      id,
    });

    await this.logService.add({
      action: 'TRANSFER_UPDATED',
      actorId: actor?.id,
      actorName: actor?.name,
      role: actor?.role,
      detail: `Mise à jour ${updated.numTransfer} (${updated.start} → ${updated.end})`,
    });

    return updated;
  }

  async remove(id: string, actor?: any): Promise<void> {
    const deleted = await this.transferModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException(`Transfer ${id} not found`);
    }

    this.eventsGateway.broadcastDataChange('transfer:change', {
      action: 'removed',
      id,
    });

    await this.logService.add({
      action: 'TRANSFER_DELETED',
      actorId: actor?.id,
      actorName: actor?.name,
      role: actor?.role,
      detail: `Suppression ${deleted.numTransfer} (${deleted.start} → ${deleted.end})`,
    });
  }
}

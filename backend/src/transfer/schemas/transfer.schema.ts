import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema({ timestamps: true })
export class Transfer {
  @Prop({ required: true, unique: true })
  numTransfer: string;

  @Prop({ default: 'transfer', enum: ['transfer', 'excursion'] })
  type: string;

  @Prop({ required: true })
  date: Date;

  @Prop({ required: true })
  start: string;

  @Prop({ required: true })
  end: string;

  @Prop({ type: Types.ObjectId, ref: 'Client', required: true })
  chauffeur: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Client', required: false })
  client?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Car', required: true })
  car: Types.ObjectId;

  @Prop({ default: '' })
  description: string;

  @Prop({ default: 0 })
  price: number;

  @Prop({ default: 'completed', enum: ['pending', 'completed', 'cancelled'] })
  status: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}

export type TransferDocument = Transfer & Document;
export const TransferSchema = SchemaFactory.createForClass(Transfer);

TransferSchema.index({ date: -1 });
TransferSchema.index({ type: 1 });
TransferSchema.index({ status: 1 });

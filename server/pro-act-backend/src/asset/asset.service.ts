import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { assetFieldsOf } from './asset-fields';
import { Asset } from './asset.entity';
import { CreateAssetDto } from './dto/create-asset.dto';
import { UpdateAssetDto } from './dto/update-asset.dto';
import { RealtimeGateway } from '../realtime.gateway';
import { findOrThrow } from '../common/helpers/find-or-throw';

@Injectable()
export class AssetService {
  constructor(
    @InjectRepository(Asset)
    private readonly assetRepository: Repository<Asset>,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  findAll(): Promise<Asset[]> {
    return this.assetRepository.find();
  }

  findOne(id: string): Promise<Asset | null> {
    return this.assetRepository.findOneBy({ id });
  }

  async create(data: CreateAssetDto): Promise<Asset> {
    const asset = this.assetRepository.create({
      id: randomUUID(),
      ...assetFieldsOf(data),
    });
    const saved = await this.assetRepository.save(asset);
    this.realtimeGateway.broadcastEntityEvent('Created', 'asset', saved);
    return saved;
  }

  async update(id: string, data: UpdateAssetDto): Promise<Asset | null> {
    await findOrThrow(this.findOne(id), 'Asset', id);
    await this.assetRepository.update(id, assetFieldsOf(data));
    const updated = await findOrThrow(this.findOne(id), 'Asset', id);
    this.realtimeGateway.broadcastEntityEvent('Updated', 'asset', updated);
    return updated;
  }

  async remove(id: string): Promise<void> {
    await findOrThrow(this.findOne(id), 'Asset', id);
    await this.assetRepository.delete(id);
    this.realtimeGateway.broadcastEntityEvent('Deleted', 'asset', { id });
  }
}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PIConnection } from '../pi-connection/pi-connection.entity';
import { PISyncWatermark } from '../pi-sync-watermark/pi-sync-watermark.entity';
import { SourceMappingModule } from '../source-mapping/source-mapping.module';
import { AttributeMappingModule } from '../attribute-mapping/attribute-mapping.module';
import { IntakeEventsModule } from '../intake/events/intake-events.module';
import { IntakeModule } from '../intake/intake.module';
import { PiIntakeBridge } from './pi-intake-bridge';
import { PiIntervalHandler } from './pi-interval.handler';
import { PiWebApiAdapter } from './pi-web-api.adapter';
import { PiPageManifest } from './pi/entities/pi-page-manifest.entity';
import { PiOpenFrame } from './pi/entities/pi-open-frame.entity';
import { PiSyncJobLink } from './pi/entities/pi-sync-job-link.entity';
import { PiClientFactory } from './pi/pi-client-factory';
import { PiFrameReader } from './pi/pi-frame-reader';
import { PiInventory } from './pi/pi-inventory';
import { PiLegacyJobLink } from './pi/pi-legacy-job-link';
import { PiManifestStore } from './pi/pi-manifest-store';
import { PiOpenFrameRefresh } from './pi/pi-open-frame-refresh';
import { PiOpenFrameStore } from './pi/pi-open-frame-store';
import { PiWindowFetch } from './pi/pi-window-fetch';
import { PiWindowRead } from './pi/pi-window-read';
import { PiRecordedRead } from './pi/pi-recorded-read';
import { PiSignalRead } from './pi/pi-signal-read';
import { PiStreamUpdates } from './pi/pi-stream-updates';
import { PiSummaryRead } from './pi/pi-summary-read';
import { SignalsModule } from '../signals/signals.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PIConnection,
      PISyncWatermark,
      PiPageManifest,
      PiOpenFrame,
      PiSyncJobLink,
    ]),
    SourceMappingModule,
    AttributeMappingModule,
    // the shared event-ingest path (code resolution, frame mapping, store; P3 3.1)
    IntakeEventsModule,
    // durable intake (plan 1.5): the PI adapter and normaliser register themselves on init
    IntakeModule,
    // signals and the measurement normaliser (plan 1.7)
    SignalsModule,
  ],
  providers: [
    PiIntervalHandler,
    PiIntakeBridge,
    PiWebApiAdapter,
    // certified PI read path (plan 1.6)
    PiClientFactory,
    PiFrameReader,
    PiManifestStore,
    PiOpenFrameStore,
    PiWindowRead,
    PiOpenFrameRefresh,
    PiInventory,
    PiWindowFetch,
    PiLegacyJobLink,
    // PI signal jobs (plan 1.7)
    PiSignalRead,
    PiRecordedRead,
    PiSummaryRead,
    PiStreamUpdates,
  ],
  exports: [PiLegacyJobLink],
})
export class IntegrationModule {}

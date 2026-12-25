import { Module } from '@nestjs/common';
import { AssetsModule } from '@/modules/assets';
import { CanvaController } from './canva.controller';
import { CanvaApiClient } from './canva-api.client';
import { CanvaEditSessionRepository } from './canva-edit-session.repository';
import { CanvaEditSessionService } from './canva-edit-session.service';
import { CanvaExportService, CANVA_EXPORT_TIMING, DEFAULT_EXPORT_TIMING } from './canva-export.service';
import { CanvaSaveService } from './canva-save.service';
import { CANVA_RETURN_KEYS, CanvaReturnService } from './canva-return.service';
import { remoteCanvaKeys } from './canva-return-token';
import { CanvaImportService, CANVA_IMPORT_TIMING, DEFAULT_IMPORT_TIMING } from './canva-import.service';
import { CanvaConnectionService, CANVA_REFRESH_TIMING, DEFAULT_REFRESH_TIMING } from './canva-connection.service';
import { CanvaFlowSigner } from './canva-flow';
import { CanvaOAuthClient } from './canva-oauth.client';
import { CanvaTokenCipher } from './canva-token-cipher';
import { CANVA_CONNECTION_STORE } from './canva-connection.store';
import { PrismaCanvaConnectionStore } from './canva-connection.prisma-store';

@Module({
  imports: [AssetsModule],
  controllers: [CanvaController],
  providers: [
    CanvaOAuthClient,
    CanvaFlowSigner,
    CanvaTokenCipher,
    CanvaConnectionService,
    PrismaCanvaConnectionStore,
    { provide: CANVA_CONNECTION_STORE, useExisting: PrismaCanvaConnectionStore },
    { provide: CANVA_REFRESH_TIMING, useValue: DEFAULT_REFRESH_TIMING },
    CanvaApiClient,
    CanvaEditSessionRepository,
    CanvaEditSessionService,
    CanvaImportService,
    { provide: CANVA_IMPORT_TIMING, useValue: DEFAULT_IMPORT_TIMING },
    CanvaExportService,
    { provide: CANVA_EXPORT_TIMING, useValue: DEFAULT_EXPORT_TIMING },
    CanvaSaveService,
    CanvaReturnService,
    { provide: CANVA_RETURN_KEYS, useFactory: remoteCanvaKeys },
  ],
  exports: [CanvaConnectionService],
})
export class CanvaModule {}

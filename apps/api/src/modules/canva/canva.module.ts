import { Module } from '@nestjs/common';
import { CanvaController } from './canva.controller';
import { CanvaConnectionService, CANVA_REFRESH_TIMING, DEFAULT_REFRESH_TIMING } from './canva-connection.service';
import { CanvaFlowSigner } from './canva-flow';
import { CanvaOAuthClient } from './canva-oauth.client';
import { CanvaTokenCipher } from './canva-token-cipher';
import { CANVA_CONNECTION_STORE } from './canva-connection.store';
import { PrismaCanvaConnectionStore } from './canva-connection.prisma-store';

@Module({
  controllers: [CanvaController],
  providers: [
    CanvaOAuthClient,
    CanvaFlowSigner,
    CanvaTokenCipher,
    CanvaConnectionService,
    PrismaCanvaConnectionStore,
    { provide: CANVA_CONNECTION_STORE, useExisting: PrismaCanvaConnectionStore },
    { provide: CANVA_REFRESH_TIMING, useValue: DEFAULT_REFRESH_TIMING },
  ],
  exports: [CanvaConnectionService],
})
export class CanvaModule {}

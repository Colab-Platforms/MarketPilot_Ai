import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { CashfreeGateway } from './cashfree.gateway';
import { CheckoutService } from './checkout.service';
import { CreditService } from './credit.service';
import { EntitlementService } from './entitlement.service';
import { EnterpriseService } from './enterprise.service';
import { RenewalReminderScanner } from './renewal-reminder.scanner';
import { FxRateService } from './fx-rate.service';
import { SubscriptionService } from './subscription.service';

@Module({
  controllers: [BillingController],
  providers: [CreditService, SubscriptionService, FxRateService, CashfreeGateway, CheckoutService, EnterpriseService, EntitlementService, RenewalReminderScanner],
  exports: [CreditService, EntitlementService],
})
export class BillingModule {}

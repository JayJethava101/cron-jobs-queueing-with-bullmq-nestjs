import { Module } from "@nestjs/common";
import { QueueModule } from "../queue/queue.module";
import { HealthInsightsService } from "./health-insights.service";
import { HealthInsightsProcessor } from "./health-insights.processor";

@Module({
  imports: [QueueModule],
  providers: [HealthInsightsService, HealthInsightsProcessor],
  exports: [HealthInsightsService],
})
export class HealthInsightsModule {}

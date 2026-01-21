import { Module } from "@nestjs/common";
import { QueueModule } from "../queue/queue.module";
import { HealthReportsService } from "./health-reports.service";
import { HealthReportsProcessor } from "./health-reports.processor";

@Module({
  imports: [QueueModule],
  providers: [HealthReportsService, HealthReportsProcessor],
  exports: [HealthReportsService],
})
export class HealthReportsModule {}

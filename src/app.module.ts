import { Module } from "@nestjs/common";
import { ScheduleModule } from "@nestjs/schedule";
import { QueueModule } from "./queue/queue.module";
import { HealthInsightsModule } from "./health-insights/health-insights.module";
import { HealthReportsModule } from "./health-reports/health-reports.module";
import { AppController } from "./app.controller";

@Module({
  imports: [
    ScheduleModule.forRoot(),
    QueueModule,
    HealthInsightsModule,
    HealthReportsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}

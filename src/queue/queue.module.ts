import { Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bull";

@Module({
  imports: [
    BullModule.forRoot({
      redis: {
        host: "localhost",
        port: 6379,
      },
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: false,
      },
    }),
    BullModule.registerQueue(
      {
        name: "health-insights",
      },
      {
        name: "health-reports",
      },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}

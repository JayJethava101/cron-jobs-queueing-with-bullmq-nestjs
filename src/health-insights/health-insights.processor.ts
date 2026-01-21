import { Process, Processor } from "@nestjs/bull";
import { Logger } from "@nestjs/common";
import { Job } from "bull";
import { HealthInsightsService } from "./health-insights.service";
import { BaseQueueProcessor } from "../queue/base-queue.processor";
import { QUEUE_BACKOFF_DELAYS } from "../queue/queue.config";

@Processor("health-insights")
export class HealthInsightsProcessor extends BaseQueueProcessor {
  protected readonly logger = new Logger(HealthInsightsProcessor.name);
  protected readonly backoffDelayMs = QUEUE_BACKOFF_DELAYS.healthInsights;

  constructor(private readonly healthInsightsService: HealthInsightsService) {
    super();
  }

  @Process("generate-insights")
  async handleGenerateInsights(
    job: Job<{ userId: string; simulateFailure?: boolean }>,
  ) {
    const { userId, simulateFailure } = job.data;

    try {
      // Simulate failure for testing retry mechanism
      if (simulateFailure) {
        this.logger.warn(`⚠️ Simulating failure for test user ${userId}`);
        throw new Error(
          `Simulated failure for testing retry mechanism (Attempt ${job.attemptsMade + 1})`,
        );
      }

      // Fetch fitness data from Google Fit
      const fitnessData =
        await this.healthInsightsService.fetchGoogleFitData(userId);

      this.logger.debug(
        `Fitness data for ${userId}: Steps=${fitnessData.steps}, Sleep=${fitnessData.sleep.duration}h`,
      );

      // Generate personalized insights
      const insights = this.healthInsightsService.generateInsights(fitnessData);

      this.logger.debug(`Generated ${insights.length} insights for ${userId}`);

      // Send notification to user
      await this.healthInsightsService.sendNotification(userId, insights);

      return {
        userId,
        insightsCount: insights.length,
        status: "success",
      };
    } catch (error) {
      throw error; // This will trigger a retry
    }
  }
}

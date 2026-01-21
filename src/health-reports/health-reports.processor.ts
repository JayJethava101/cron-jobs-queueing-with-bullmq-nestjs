import { Process, Processor } from "@nestjs/bull";
import { Logger } from "@nestjs/common";
import { Job } from "bull";
import { HealthReportsService } from "./health-reports.service";
import { BaseQueueProcessor } from "../queue/base-queue.processor";
import { QUEUE_BACKOFF_DELAYS } from "../queue/queue.config";

@Processor("health-reports")
export class HealthReportsProcessor extends BaseQueueProcessor {
  protected readonly logger = new Logger(HealthReportsProcessor.name);
  protected readonly backoffDelayMs = QUEUE_BACKOFF_DELAYS.healthReports;

  constructor(private readonly healthReportsService: HealthReportsService) {
    super();
  }

  @Process("generate-report")
  async handleGenerateReport(
    job: Job<{ userId: string; period: string; simulateFailure?: boolean }>,
  ) {
    const { userId, period, simulateFailure } = job.data;

    try {
      // Simulate failure for testing retry mechanism
      if (simulateFailure) {
        this.logger.warn(`⚠️ Simulating failure for test user ${userId}`);
        throw new Error(
          `Simulated failure for testing retry mechanism (Attempt ${job.attemptsMade + 1})`,
        );
      }

      // Fetch monthly fitness data from Google Fit
      const monthlyData =
        await this.healthReportsService.fetchMonthlyFitnessData(userId, period);

      this.logger.debug(
        `Fetched ${monthlyData.length} days of data for ${userId}`,
      );

      // Generate comprehensive monthly report
      const report = this.healthReportsService.generateMonthlyReport(
        userId,
        period,
        monthlyData,
      );

      this.logger.debug(
        `Generated report for ${userId}: Grade=${report.grade}, Achievements=${report.achievements.length}`,
      );

      // Send report card to user
      await this.healthReportsService.sendReportCard(report);

      this.logger.log(
        `✅ Successfully processed monthly report for user ${userId} (Grade: ${report.grade})`,
      );

      return {
        userId,
        period,
        grade: report.grade,
        status: "success",
      };
    } catch (error) {
      this.logger.error(
        `❌ Failed to process monthly report for user ${userId}: ${error.message}`,
      );
      throw error; // This will trigger a retry
    }
  }
}

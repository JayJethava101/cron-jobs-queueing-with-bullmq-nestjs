import { Controller, Post, Get, Query, Logger } from "@nestjs/common";
import { HealthInsightsService } from "./health-insights/health-insights.service";
import { HealthReportsService } from "./health-reports/health-reports.service";

@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  constructor(
    private readonly healthInsightsService: HealthInsightsService,
    private readonly healthReportsService: HealthReportsService,
  ) {}

  @Get()
  getInfo() {
    return {
      message: "Health Insights Cron Jobs API",
      version: "1.0.0",
      endpoints: {
        "POST /trigger/daily-insights":
          "Manually trigger daily health insights cron job (add ?testFailure=true to simulate failures)",
        "POST /trigger/monthly-reports":
          "Manually trigger monthly health reports cron job",
        "GET /": "This info page",
      },
      cronSchedules: {
        dailyInsights: "Every day at 8:00 AM UTC",
        monthlyReports: "1st of every month at 9:00 AM UTC",
      },
      queueConfig: {
        redis: "localhost:6379",
        retries: 3,
        backoff: "exponential (2000ms base)",
      },
    };
  }

  @Post("trigger/daily-insights")
  async triggerDailyInsights(@Query("testFailure") testFailure?: string) {
    const simulateFailure = testFailure === "true";

    if (simulateFailure) {
      this.logger.warn(
        "⚠️ Manual trigger with FAILURE SIMULATION: Daily Health Insights",
      );
    } else {
      this.logger.log("Manual trigger: Daily Health Insights");
    }

    try {
      await this.healthInsightsService.scheduleDailyHealthInsights(
        simulateFailure,
      );
      return {
        status: "success",
        message: simulateFailure
          ? "Daily health insights jobs queued with failure simulation. Watch the logs to see retry behavior!"
          : "Daily health insights jobs queued successfully",
        mode: simulateFailure ? "test-failure" : "normal",
        note: simulateFailure
          ? "Jobs will fail 3 times with exponential backoff (1min, 2min, 4min)"
          : undefined,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error("Failed to trigger daily insights:", error.message);
      return {
        status: "error",
        message: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  @Post("trigger/monthly-reports")
  async triggerMonthlyReports(@Query("testFailure") testFailure?: string) {
    const simulateFailure = testFailure === "true";

    if (simulateFailure) {
      this.logger.warn(
        "⚠️ Manual trigger with FAILURE SIMULATION: Monthly Health Reports",
      );
    } else {
      this.logger.log("Manual trigger: Monthly Health Reports");
    }

    try {
      await this.healthReportsService.scheduleMonthlyHealthReports(
        simulateFailure,
      );
      return {
        status: "success",
        message: "Monthly health report jobs queued successfully",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      this.logger.error("Failed to trigger monthly reports:", error.message);
      return {
        status: "error",
        message: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }
}

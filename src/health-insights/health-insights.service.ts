import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bull";
import { Queue } from "bull";
import { Cron, CronExpression } from "@nestjs/schedule";
import { UserFitnessData, HealthInsight } from "../types/health.types";
import { QUEUE_JOB_CONFIG } from "../queue/queue.config";

@Injectable()
export class HealthInsightsService {
  private readonly logger = new Logger(HealthInsightsService.name);

  constructor(
    @InjectQueue("health-insights") private healthInsightsQueue: Queue,
  ) {}

  /**
   * Daily cron job - runs every day at 8:00 AM
   * Fetches users and queues health insights jobs
   */
  @Cron("0 8 * * *", {
    name: "daily-health-insights",
    timeZone: "UTC",
  })
  async scheduleDailyHealthInsights(simulateFailure: boolean = false) {
    this.logger.log("Starting daily health insights cron job...");

    try {
      // Simulate fetching users from database
      const users = await this.getActiveUsers();
      this.logger.log(`Found ${users.length} active users for health insights`);

      // Get current date for idempotency (YYYY-MM-DD format)
      const today = new Date().toISOString().split("T")[0];

      // Queue a job for each user
      for (const user of users) {
        await this.healthInsightsQueue.add(
          "generate-insights",
          { userId: user.userId, simulateFailure },
          {
            ...QUEUE_JOB_CONFIG.healthInsights,
            priority: user.isPremium ? 1 : 5,
            jobId: `health-insights-${user.userId}-${today}`, // Idempotent: one job per user per day
          },
        );
      }

      this.logger.log(
        `Successfully queued ${users.length} health insights jobs`,
      );
    } catch (error) {
      this.logger.error("Error scheduling health insights:", error.message);
      throw error;
    }
  }

  /**
   * Simulate fetching Google Fit data for a user
   */
  async fetchGoogleFitData(userId: string): Promise<UserFitnessData> {
    // Simulate API call to Google Fit
    this.logger.debug(`Fetching Google Fit data for user ${userId}...`);

    // Simulate random fitness data
    const fitnessData: UserFitnessData = {
      userId,
      steps: Math.floor(Math.random() * 15000) + 3000,
      distance: Math.random() * 10 + 2,
      calories: Math.floor(Math.random() * 2500) + 1500,
      activeMinutes: Math.floor(Math.random() * 120) + 20,
      heartRate: {
        average: Math.floor(Math.random() * 20) + 70,
        max: Math.floor(Math.random() * 30) + 150,
        min: Math.floor(Math.random() * 10) + 55,
      },
      sleep: {
        duration: Math.random() * 3 + 5,
        quality: ["poor", "fair", "good", "excellent"][
          Math.floor(Math.random() * 4)
        ] as "poor" | "fair" | "good" | "excellent",
      },
    };

    return fitnessData;
  }

  /**
   * Generate health insights based on fitness data
   */
  generateInsights(fitnessData: UserFitnessData): HealthInsight[] {
    const insights: HealthInsight[] = [];

    // Steps analysis
    if (fitnessData.steps >= 10000) {
      insights.push({
        type: "achievement",
        message: `🎉 Great job! You walked ${fitnessData.steps.toLocaleString()} steps today, exceeding your 10,000 step goal!`,
        priority: "high",
      });
    } else if (fitnessData.steps < 5000) {
      insights.push({
        type: "recommendation",
        message: `You only walked ${fitnessData.steps.toLocaleString()} steps today. Try to reach at least 10,000 steps for better health.`,
        priority: "medium",
      });
    }

    // Heart rate analysis
    if (fitnessData.heartRate.average > 100) {
      insights.push({
        type: "warning",
        message: `Your average heart rate (${fitnessData.heartRate.average} bpm) is higher than normal. Consider consulting a healthcare provider.`,
        priority: "high",
      });
    } else if (
      fitnessData.heartRate.average >= 60 &&
      fitnessData.heartRate.average <= 80
    ) {
      insights.push({
        type: "achievement",
        message: `💚 Your heart rate is in the healthy range (${fitnessData.heartRate.average} bpm).`,
        priority: "low",
      });
    }

    // Sleep analysis
    if (fitnessData.sleep.duration < 6) {
      insights.push({
        type: "warning",
        message: `⚠️ You only slept ${fitnessData.sleep.duration.toFixed(1)} hours. Adults need 7-9 hours of sleep for optimal health.`,
        priority: "high",
      });
    } else if (
      fitnessData.sleep.duration >= 7 &&
      fitnessData.sleep.duration <= 9
    ) {
      insights.push({
        type: "achievement",
        message: `😴 Excellent! You got ${fitnessData.sleep.duration.toFixed(1)} hours of ${fitnessData.sleep.quality} quality sleep.`,
        priority: "low",
      });
    }

    // Activity analysis
    if (fitnessData.activeMinutes >= 60) {
      insights.push({
        type: "achievement",
        message: `💪 Amazing! You were active for ${fitnessData.activeMinutes} minutes today. Keep up the great work!`,
        priority: "medium",
      });
    } else if (fitnessData.activeMinutes < 30) {
      insights.push({
        type: "recommendation",
        message: `Try to be active for at least 30 minutes daily. You logged ${fitnessData.activeMinutes} minutes today.`,
        priority: "medium",
      });
    }

    // Calorie burn analysis
    if (fitnessData.calories >= 2500) {
      insights.push({
        type: "achievement",
        message: `🔥 You burned ${fitnessData.calories.toLocaleString()} calories today!`,
        priority: "low",
      });
    }

    return insights;
  }

  /**
   * Send notification to user (simulated)
   */
  async sendNotification(
    userId: string,
    insights: HealthInsight[],
  ): Promise<void> {
    this.logger.log(`Sending notification to user ${userId}...`);

    // Simulate sending notification (push notification, email, etc.)
    const notification = {
      userId,
      title: "Your Daily Health Insights",
      body: insights
        .filter((i) => i.priority === "high" || i.priority === "medium")
        .map((i) => i.message)
        .join("\n\n"),
      timestamp: new Date().toISOString(),
    };

    this.logger.debug(
      `Notification sent to ${userId}: ${JSON.stringify(notification, null, 2)}`,
    );
  }

  /**
   * Simulate getting active users from database
   */
  private async getActiveUsers(): Promise<
    Array<{ userId: string; isPremium: boolean }>
  > {
    // Simulate database query
    return [
      { userId: "user-001", isPremium: true },
      //   { userId: "user-002", isPremium: false },
      //   { userId: "user-003", isPremium: true },
      //   { userId: "user-004", isPremium: false },
      //   { userId: "user-005", isPremium: false },
    ];
  }
}

import { Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bull";
import { Queue } from "bull";
import { Cron } from "@nestjs/schedule";
import { MonthlyHealthReport, UserFitnessData } from "../types/health.types";
import { QUEUE_JOB_CONFIG } from "../queue/queue.config";

@Injectable()
export class HealthReportsService {
  private readonly logger = new Logger(HealthReportsService.name);

  constructor(
    @InjectQueue("health-reports") private healthReportsQueue: Queue,
  ) {}

  /**
   * Monthly cron job - runs on the 1st of every month at 9:00 AM
   * Generates monthly health report cards for all users
   */
  @Cron("0 9 1 * *", {
    name: "monthly-health-reports",
    timeZone: "UTC",
  })
  async scheduleMonthlyHealthReports(simulateFailure: boolean = false) {
    this.logger.log("Starting monthly health reports cron job...");

    try {
      // Simulate fetching users from database
      const users = await this.getActiveUsers();
      const previousMonth = this.getPreviousMonth();

      // Queue a job for each user
      for (const user of users) {
        await this.healthReportsQueue.add(
          "generate-report",
          {
            userId: user.userId,
            period: previousMonth,
            simulateFailure,
          },
          {
            ...QUEUE_JOB_CONFIG.healthReports,
            priority: user.isPremium ? 1 : 5,
            jobId: `health-report-${user.userId}-${previousMonth}`,
          },
        );
      }

      this.logger.log(
        `Successfully queued ${users.length} health report jobs for ${previousMonth}`,
      );
    } catch (error) {
      this.logger.error("Error scheduling health reports:", error.message);
      throw error;
    }
  }

  /**
   * Fetch monthly fitness data from Google Fit
   */
  async fetchMonthlyFitnessData(
    userId: string,
    period: string,
  ): Promise<UserFitnessData[]> {
    this.logger.debug(
      `Fetching monthly Google Fit data for user ${userId} (${period})...`,
    );

    // Simulate fetching 30 days of data
    const dailyData: UserFitnessData[] = [];
    const daysInMonth = 30;

    for (let day = 1; day <= daysInMonth; day++) {
      dailyData.push({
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
      });
    }

    return dailyData;
  }

  /**
   * Generate monthly health report
   */
  generateMonthlyReport(
    userId: string,
    period: string,
    monthlyData: UserFitnessData[],
  ): MonthlyHealthReport {
    const daysInMonth = monthlyData.length;

    // Calculate summary statistics
    const totalSteps = monthlyData.reduce((sum, day) => sum + day.steps, 0);
    const totalDistance = monthlyData.reduce(
      (sum, day) => sum + day.distance,
      0,
    );
    const totalCalories = monthlyData.reduce(
      (sum, day) => sum + day.calories,
      0,
    );
    const averageHeartRate =
      monthlyData.reduce((sum, day) => sum + day.heartRate.average, 0) /
      daysInMonth;
    const totalActiveMinutes = monthlyData.reduce(
      (sum, day) => sum + day.activeMinutes,
      0,
    );
    const averageSleep =
      monthlyData.reduce((sum, day) => sum + day.sleep.duration, 0) /
      daysInMonth;

    const summary = {
      totalSteps: Math.round(totalSteps),
      totalDistance: Math.round(totalDistance * 10) / 10,
      totalCalories: Math.round(totalCalories),
      averageHeartRate: Math.round(averageHeartRate),
      totalActiveMinutes: Math.round(totalActiveMinutes),
      averageSleep: Math.round(averageSleep * 10) / 10,
    };

    // Generate achievements
    const achievements: string[] = [];
    if (summary.totalSteps >= 300000) {
      achievements.push("🏆 Walked over 300,000 steps this month!");
    }
    if (summary.totalActiveMinutes >= 1800) {
      achievements.push("💪 Maintained 30+ minutes of daily activity!");
    }
    if (summary.averageSleep >= 7) {
      achievements.push("😴 Achieved healthy sleep patterns!");
    }
    if (summary.totalDistance >= 200) {
      achievements.push("🚶 Traveled over 200 kilometers on foot!");
    }

    // Generate recommendations
    const recommendations: string[] = [];
    if (summary.totalSteps < 200000) {
      recommendations.push(
        "Try to increase your daily steps. Aim for at least 10,000 steps per day.",
      );
    }
    if (summary.averageSleep < 7) {
      recommendations.push(
        "Focus on improving sleep quality. Aim for 7-9 hours per night.",
      );
    }
    if (summary.totalActiveMinutes < 900) {
      recommendations.push(
        "Increase physical activity. Try to be active for at least 30 minutes daily.",
      );
    }
    if (summary.averageHeartRate > 90) {
      recommendations.push(
        "Your heart rate is elevated. Consider stress management and consult a doctor.",
      );
    }

    // Calculate trends (simulated comparison with previous month)
    const trends = {
      stepsChange: Math.round((Math.random() - 0.5) * 40), // -20% to +20%
      sleepChange: Math.round((Math.random() - 0.5) * 30), // -15% to +15%
      activityChange: Math.round((Math.random() - 0.5) * 50), // -25% to +25%
    };

    // Calculate grade
    const grade = this.calculateGrade(summary, achievements.length);

    return {
      userId,
      period,
      summary,
      achievements,
      recommendations,
      trends,
      grade,
    };
  }

  /**
   * Calculate health grade based on performance
   */
  private calculateGrade(
    summary: MonthlyHealthReport["summary"],
    achievementCount: number,
  ): "A" | "B" | "C" | "D" | "F" {
    let score = 0;

    // Steps scoring (0-30 points)
    if (summary.totalSteps >= 300000) score += 30;
    else if (summary.totalSteps >= 250000) score += 25;
    else if (summary.totalSteps >= 200000) score += 20;
    else if (summary.totalSteps >= 150000) score += 15;
    else score += 10;

    // Sleep scoring (0-25 points)
    if (summary.averageSleep >= 7 && summary.averageSleep <= 9) score += 25;
    else if (summary.averageSleep >= 6.5 || summary.averageSleep <= 9.5)
      score += 20;
    else if (summary.averageSleep >= 6) score += 15;
    else score += 5;

    // Activity scoring (0-25 points)
    if (summary.totalActiveMinutes >= 1800) score += 25;
    else if (summary.totalActiveMinutes >= 1500) score += 20;
    else if (summary.totalActiveMinutes >= 1200) score += 15;
    else if (summary.totalActiveMinutes >= 900) score += 10;
    else score += 5;

    // Heart rate scoring (0-20 points)
    if (summary.averageHeartRate >= 60 && summary.averageHeartRate <= 80)
      score += 20;
    else if (summary.averageHeartRate >= 55 && summary.averageHeartRate <= 90)
      score += 15;
    else score += 5;

    // Grade assignment
    if (score >= 85) return "A";
    if (score >= 70) return "B";
    if (score >= 55) return "C";
    if (score >= 40) return "D";
    return "F";
  }

  /**
   * Send report card to user (simulated)
   */
  async sendReportCard(report: MonthlyHealthReport): Promise<void> {
    this.logger.log(
      `Sending monthly report card to user ${report.userId} for ${report.period}...`,
    );

    // Simulate sending email with report
    const emailContent = `
╔════════════════════════════════════════════════════════════╗
║          MONTHLY HEALTH REPORT CARD - ${report.period}          ║
╚════════════════════════════════════════════════════════════╝

📊 SUMMARY:
   • Total Steps: ${report.summary.totalSteps.toLocaleString()}
   • Total Distance: ${report.summary.totalDistance} km
   • Total Calories: ${report.summary.totalCalories.toLocaleString()}
   • Average Heart Rate: ${report.summary.averageHeartRate} bpm
   • Total Active Minutes: ${report.summary.totalActiveMinutes}
   • Average Sleep: ${report.summary.averageSleep} hours

🏆 ACHIEVEMENTS:
${report.achievements.map((a) => `   ${a}`).join("\n")}

📈 TRENDS:
   • Steps: ${report.trends.stepsChange > 0 ? "↑" : "↓"} ${Math.abs(report.trends.stepsChange)}%
   • Sleep: ${report.trends.sleepChange > 0 ? "↑" : "↓"} ${Math.abs(report.trends.sleepChange)}%
   • Activity: ${report.trends.activityChange > 0 ? "↑" : "↓"} ${Math.abs(report.trends.activityChange)}%

💡 RECOMMENDATIONS:
${report.recommendations.map((r) => `   • ${r}`).join("\n")}

📝 OVERALL GRADE: ${report.grade}

Keep up the great work! 💪
    `;

    this.logger.debug(`Report card for ${report.userId}:\n${emailContent}`);
  }

  /**
   * Get previous month in YYYY-MM format
   */
  private getPreviousMonth(): string {
    const now = new Date();
    const previousMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const year = previousMonth.getFullYear();
    const month = String(previousMonth.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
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
      { userId: "user-002", isPremium: false },
      { userId: "user-003", isPremium: true },
      { userId: "user-004", isPremium: false },
      { userId: "user-005", isPremium: false },
    ];
  }
}

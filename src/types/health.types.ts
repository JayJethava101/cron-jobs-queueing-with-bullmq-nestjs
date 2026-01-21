export interface UserFitnessData {
  userId: string;
  steps: number;
  distance: number; // in kilometers
  calories: number;
  activeMinutes: number;
  heartRate: {
    average: number;
    max: number;
    min: number;
  };
  sleep: {
    duration: number; // in hours
    quality: "poor" | "fair" | "good" | "excellent";
  };
}

export interface HealthInsight {
  type: "achievement" | "recommendation" | "warning";
  message: string;
  priority: "low" | "medium" | "high";
}

export interface MonthlyHealthReport {
  userId: string;
  period: string;
  summary: {
    totalSteps: number;
    totalDistance: number;
    totalCalories: number;
    averageHeartRate: number;
    totalActiveMinutes: number;
    averageSleep: number;
  };
  achievements: string[];
  recommendations: string[];
  trends: {
    stepsChange: number; // percentage
    sleepChange: number; // percentage
    activityChange: number; // percentage
  };
  grade: "A" | "B" | "C" | "D" | "F";
}

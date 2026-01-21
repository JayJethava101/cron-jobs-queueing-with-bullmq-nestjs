import { JobOptions } from "bull";

/**
 * Centralized queue job configurations
 * Update these settings to apply changes across all processors
 */
export const QUEUE_JOB_CONFIG = {
  healthInsights: {
    attempts: 3,
    backoff: {
      type: "exponential" as const,
      delay: 60000, // 1 minute base delay (1min, 2min, 4min)
    },
    timeout: 300000, // 5 minutes - job will fail if it takes longer
    removeOnComplete: true,
    removeOnFail: false,
  } as JobOptions,

  healthReports: {
    attempts: 5,
    backoff: {
      type: "exponential" as const,
      delay: 3600000, // 1 hour base delay (1h, 2h, 4h, 8h, 16h)
    },
    timeout: 600000, // 10 minutes - job will fail if it takes longer
    removeOnComplete: true,
    removeOnFail: false,
  } as JobOptions,
};

/**
 * Base delay in milliseconds for each queue type
 * Used by BaseQueueProcessor for logging retry delays
 */
export const QUEUE_BACKOFF_DELAYS = {
  healthInsights: 60000, // 1 minute
  healthReports: 3600000, // 1 hour
};

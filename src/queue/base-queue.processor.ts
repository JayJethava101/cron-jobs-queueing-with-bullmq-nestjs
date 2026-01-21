import { OnQueueActive, OnQueueCompleted, OnQueueFailed } from "@nestjs/bull";
import { Logger } from "@nestjs/common";
import { Job } from "bull";

export abstract class BaseQueueProcessor {
  protected abstract readonly logger: Logger;
  protected abstract readonly backoffDelayMs: number; // Base delay in milliseconds

  @OnQueueActive()
  onActive(job: Job) {
    this.logger.log(
      `🔄 [ACTIVE] Job ${job.id} started processing (Attempt ${job.attemptsMade + 1}/${job.opts.attempts})`,
    );
  }

  @OnQueueCompleted()
  onCompleted(job: Job, result: any) {
    this.logger.log(
      `✅ [COMPLETED] Job ${job.id} finished successfully after ${job.attemptsMade + 1} attempt(s) - Result: ${JSON.stringify(result)}`,
    );
  }

  @OnQueueFailed()
  onFailed(job: Job, error: Error) {
    this.logger.error(
      `❌ [FAILED] Job ${job.id} failed after ${job.attemptsMade} attempt(s) - Error: ${error.message}`,
    );

    if (job.attemptsMade < job.opts.attempts) {
      // Calculate exponential backoff delay
      const nextDelay = Math.pow(2, job.attemptsMade - 1) * this.backoffDelayMs;
      const delayUnit = this.getDelayUnit(nextDelay);

      this.logger.warn(
        `⏳ [RETRY] Job ${job.id} will retry in ${delayUnit} (Attempt ${job.attemptsMade + 1}/${job.opts.attempts})`,
      );
    } else {
      this.logger.error(
        `🚫 [MAX_ATTEMPTS] Job ${job.id} exhausted all ${job.opts.attempts} retry attempts`,
      );
    }
  }

  /**
   * Format delay time with appropriate unit (seconds, minutes, or hours)
   */
  private getDelayUnit(delayMs: number): string {
    if (delayMs < 60000) {
      return `${delayMs / 1000} seconds`;
    } else if (delayMs < 3600000) {
      return `${delayMs / 60000} minute(s)`;
    } else {
      return `${delayMs / 3600000} hour(s)`;
    }
  }
}

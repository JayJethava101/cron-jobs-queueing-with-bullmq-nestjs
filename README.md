# Scheduling Cron Jobs with BullMQ & NestJS

A comprehensive guide demonstrating how to schedule cron jobs with BullMQ queue processing and retry mechanisms using NestJS. This project showcases production-ready patterns for reliable background job processing with automatic retries, exponential backoff, and complete lifecycle logging.

## 📋 Prerequisites

- Node.js (v18+)
- Redis server running on `localhost:6379`

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start Redis (if not running)
redis-server

# Run the application
npm run start:dev
```

The application will start on `http://localhost:3000` with two scheduled cron jobs running in the background.

## 📖 How to Schedule Cron Jobs with BullMQ

### Step 1: Configure BullMQ Queue Module

Set up BullMQ with Redis connection in `src/queue/queue.module.ts`:

```typescript
@Module({
  imports: [
    BullModule.forRoot({
      redis: {
        host: "localhost",
        port: 6379,
      },
    }),
    BullModule.registerQueue(
      { name: "health-insights" },
      { name: "health-reports" },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
```

### Step 2: Create Centralized Job Configuration

Define retry policies in `src/queue/queue.config.ts`:

```typescript
export const QUEUE_JOB_CONFIG = {
  healthInsights: {
    attempts: 3, // Retry 3 times
    backoff: {
      type: "exponential", // Exponential backoff
      delay: 60000, // Base delay: 1 minute
    },
    timeout: 300000, // 5 min timeout
    removeOnComplete: true,
    removeOnFail: false, // Keep failed jobs for debugging
  },
};
```

### Step 3: Schedule Cron Job in Service

Use `@Cron` decorator to schedule jobs in `src/health-insights/health-insights.service.ts`:

```typescript
@Injectable()
export class HealthInsightsService {
  constructor(@InjectQueue("health-insights") private queue: Queue) {}

  @Cron("0 8 * * *", { timeZone: "UTC" }) // Every day at 8:00 AM
  async scheduleDailyHealthInsights() {
    const users = await this.getActiveUsers();
    const today = new Date().toISOString().split("T")[0];

    for (const user of users) {
      await this.queue.add(
        "generate-insights",
        { userId: user.userId },
        {
          ...QUEUE_JOB_CONFIG.healthInsights,
          jobId: `health-insights-${user.userId}-${today}`, // Idempotent
        },
      );
    }
  }
}
```

### Step 4: Create Job Processor

Process queued jobs in `src/health-insights/health-insights.processor.ts`:

```typescript
@Processor("health-insights")
export class HealthInsightsProcessor extends BaseQueueProcessor {
  protected readonly logger = new Logger(HealthInsightsProcessor.name);
  protected readonly backoffDelayMs = QUEUE_BACKOFF_DELAYS.healthInsights;

  @Process("generate-insights")
  async handleGenerateInsights(job: Job<{ userId: string }>) {
    const { userId } = job.data;

    // Your business logic here
    const data = await this.fetchData(userId);
    await this.processData(data);

    return { userId, status: "success" };
  }
}
```

### Step 5: Implement Base Processor for Logging

Create reusable event handlers in `src/queue/base-queue.processor.ts`:

```typescript
export abstract class BaseQueueProcessor {
  protected abstract readonly logger: Logger;
  protected abstract readonly backoffDelayMs: number;

  @OnQueueActive()
  onActive(job: Job) {
    this.logger.log(
      `🔄 [ACTIVE] Job ${job.id} started (Attempt ${job.attemptsMade + 1}/${job.opts.attempts})`,
    );
  }

  @OnQueueCompleted()
  onCompleted(job: Job, result: any) {
    this.logger.log(`✅ [COMPLETED] Job ${job.id} finished successfully`);
  }

  @OnQueueFailed()
  onFailed(job: Job, error: Error) {
    this.logger.error(`❌ [FAILED] Job ${job.id} - Error: ${error.message}`);

    if (job.attemptsMade < job.opts.attempts) {
      const nextDelay = Math.pow(2, job.attemptsMade) * this.backoffDelayMs;
      this.logger.warn(
        `⏳ [RETRY] Job ${job.id} will retry in ${this.formatDelay(nextDelay)}`,
      );
    } else {
      this.logger.error(
        `🚫 [MAX_ATTEMPTS] Job ${job.id} exhausted all attempts`,
      );
    }
  }
}
```

### Step 6: Enable Graceful Shutdown

Implement graceful shutdown to ensure in-progress jobs complete before application termination.

**Configure shutdown hooks in `src/main.ts`:**

```typescript
async function bootstrap() {
  const logger = new Logger("Bootstrap");
  const app = await NestFactory.create(AppModule);

  // Enable graceful shutdown hooks
  app.enableShutdownHooks();

  // Handle shutdown signals
  const gracefulShutdown = async (signal: string) => {
    logger.warn(`⚠️ Received ${signal} signal. Starting graceful shutdown...`);
    try {
      await app.close();
      logger.log("✅ Application shut down gracefully");
      process.exit(0);
    } catch (error) {
      logger.error(`❌ Error during shutdown: ${error.message}`);
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));

  await app.listen(3000);
}
```

**Add cleanup lifecycle hook in `src/queue/base-queue.processor.ts`:**

```typescript
import { OnModuleDestroy } from "@nestjs/common";

export abstract class BaseQueueProcessor implements OnModuleDestroy {
  // ... existing code ...

  async onModuleDestroy() {
    this.logger.warn("🛑 Shutting down queue processor gracefully...");
    // NestJS waits for in-progress jobs to complete
    this.logger.log("✅ Queue processor cleanup completed");
  }
}
```

**What happens on shutdown (Ctrl+C or SIGTERM):**

- ⏸️ Application stops accepting new jobs
- ⏳ In-progress jobs are allowed to complete
- 🔌 Redis connections close properly
- ✅ Clean process termination without data loss

## 🧪 Testing with Manual Trigger Endpoints

The application provides REST endpoints to manually trigger cron jobs for testing without waiting for scheduled times.

### Test Endpoints

#### 1. **GET /** - View API Information

```bash
curl http://localhost:3000
```

Returns information about available endpoints and configuration.

#### 2. **POST /trigger/daily-insights** - Trigger Daily Job

```bash
curl -X POST http://localhost:3000/trigger/daily-insights
```

Manually triggers the daily cron job, queuing jobs for all users.

#### 3. **POST /trigger/daily-insights?testFailure=true** - Test Retry Mechanism

```bash
curl -X POST "http://localhost:3000/trigger/daily-insights?testFailure=true"
```

**⚠️ Special test mode**: Simulates job failures to demonstrate the retry mechanism in action.

**What happens:**

- Jobs are queued with `simulateFailure: true` flag
- Each job will fail intentionally
- BullMQ automatically retries with exponential backoff
- You can observe the complete retry lifecycle in logs

**Expected log output:**

```
🔄 [ACTIVE] Job started (Attempt 1/3)
⚠️ Simulating failure for test user user-001
❌ [FAILED] Job failed - Error: Simulated failure
⏳ [RETRY] Job will retry in 1 minute (Attempt 1/3)

... wait 1 minute ...

🔄 [ACTIVE] Job started (Attempt 2/3)
❌ [FAILED] Job failed - Error: Simulated failure
⏳ [RETRY] Job will retry in 2 minute(s) (Attempt 2/3)

... wait 2 minutes ...

🔄 [ACTIVE] Job started (Attempt 3/3)
❌ [FAILED] Job failed - Error: Simulated failure
🚫 [MAX_ATTEMPTS] Job exhausted all 3 retry attempts
```

#### 4. **POST /trigger/monthly-reports** - Trigger Monthly Job

```bash
curl -X POST http://localhost:3000/trigger/monthly-reports
```

Manually triggers the monthly cron job for the previous month.

### Testing Workflow

1. **Start the application:**

   ```bash
   npm run start:dev
   ```

2. **Test normal job processing:**

   ```bash
   curl -X POST http://localhost:3000/trigger/daily-insights
   ```

   Watch logs for successful job completion.

3. **Test retry mechanism:**

   ```bash
   curl -X POST "http://localhost:3000/trigger/daily-insights?testFailure=true"
   ```

   Watch logs to see:
   - Job activation
   - Failure detection
   - Exponential backoff delays
   - Retry attempts
   - Final failure after max attempts

4. **Verify in Redis (optional):**
   ```bash
   redis-cli
   KEYS bull:health-insights:*
   ```

## 🏗️ Implementation Architecture

### Component Flow

```
┌─────────────────┐
│  @Cron Decorator│  1. Triggers at scheduled time
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Service Layer  │  2. Queues jobs to BullMQ with config
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Redis Queue    │  3. Stores job data persistently
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Processor     │  4. Executes job business logic
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Event Handlers  │  5. Logs lifecycle (active/completed/failed)
└────────┬────────┘
         │
         ▼ (on failure)
┌─────────────────┐
│  Retry Logic    │  6. Retries with exponential backoff
└─────────────────┘
```

### Project Structure

```
src/
├── queue/
│   ├── queue.module.ts          # BullMQ setup & Redis connection
│   ├── queue.config.ts          # Centralized job configuration
│   └── base-queue.processor.ts  # Reusable event handlers
├── health-insights/             # Daily cron job example
│   ├── health-insights.service.ts    # @Cron job scheduler
│   ├── health-insights.processor.ts  # Job processor
│   └── health-insights.module.ts
├── health-reports/              # Monthly cron job example
│   ├── health-reports.service.ts
│   ├── health-reports.processor.ts
│   └── health-reports.module.ts
├── app.controller.ts            # Manual trigger endpoints
└── main.ts
```

## ⚙️ Configuration Details

### Scheduled Jobs

| Job Type            | Schedule                 | Retries    | Backoff                               | Timeout    |
| ------------------- | ------------------------ | ---------- | ------------------------------------- | ---------- |
| **Daily Insights**  | Every day 8:00 AM UTC    | 3 attempts | Exponential (1min → 2min → 4min)      | 5 minutes  |
| **Monthly Reports** | 1st of month 9:00 AM UTC | 5 attempts | Exponential (1h → 2h → 4h → 8h → 16h) | 10 minutes |

### Key Configuration Options

- **attempts**: Maximum retry attempts before marking as failed
- **backoff.type**: `'exponential'` doubles delay each retry, `'fixed'` uses constant delay
- **backoff.delay**: Base delay in milliseconds
- **timeout**: Job fails if execution exceeds this time
- **jobId**: Unique identifier for idempotency (prevents duplicates)
- **priority**: Lower numbers = higher priority (1-5)
- **removeOnComplete**: Auto-remove successful jobs
- **removeOnFail**: Keep failed jobs for debugging

## 📊 Understanding Job Lifecycle Logs

### Success Flow

```
🔄 [ACTIVE] Job health-insights-user-001-2026-01-21 started processing (Attempt 1/3)
✅ [COMPLETED] Job finished successfully after 1 attempt(s) - Result: {"userId":"user-001","status":"success"}
```

### Failure & Retry Flow

```
🔄 [ACTIVE] Job started (Attempt 1/3)
❌ [FAILED] Job failed after 0 attempt(s) - Error: Connection timeout
⏳ [RETRY] Job will retry in 1 minute (Attempt 1/3)

🔄 [ACTIVE] Job started (Attempt 2/3)
❌ [FAILED] Job failed after 1 attempt(s) - Error: Connection timeout
⏳ [RETRY] Job will retry in 2 minute(s) (Attempt 2/3)

🔄 [ACTIVE] Job started (Attempt 3/3)
✅ [COMPLETED] Job finished successfully after 3 attempt(s)
```

### Max Attempts Exhausted

```
🔄 [ACTIVE] Job started (Attempt 3/3)
❌ [FAILED] Job failed after 2 attempt(s) - Error: Service unavailable
🚫 [MAX_ATTEMPTS] Job exhausted all 3 retry attempts
```

## 🎯 Key Implementation Patterns

### 1. **Idempotent Job IDs**

Prevents duplicate processing using date-based identifiers:

```typescript
jobId: `health-insights-${userId}-${today}`; // One job per user per day
```

If the same cron runs twice (bug/restart), BullMQ won't create duplicates.

### 2. **Separation of Concerns**

- **Service**: Schedules and queues jobs
- **Processor**: Executes business logic
- **Base Processor**: Handles logging consistently

### 3. **Centralized Configuration**

All retry policies in one file (`queue.config.ts`) for easy maintenance.

### 4. **Exponential Backoff**

Automatically increases delay between retries to avoid overwhelming failing services:

- Attempt 1: 1 minute
- Attempt 2: 2 minutes (2¹ × base)
- Attempt 3: 4 minutes (2² × base)

### 5. **Graceful Shutdown**

Ensures clean application termination by handling shutdown signals (SIGTERM/SIGINT) and implementing lifecycle hooks. In-progress jobs complete before shutdown, Redis connections close properly, and no data is lost during process termination.

## 🛠️ Tech Stack

- **NestJS** - Progressive Node.js framework with decorators
- **@nestjs/schedule** - Cron job scheduling (`@Cron` decorator)
- **@nestjs/bull** - NestJS integration for Bull/BullMQ
- **BullMQ** - Premium message queue built on Redis
- **Redis** - In-memory data store for job persistence
- **TypeScript** - Type-safe development

## 📖 Why Queue-Based Cron Jobs?

Traditional cron jobs have limitations. Queue-based cron jobs provide:

| Feature                  | Traditional Cron   | Queue-Based Cron             |
| ------------------------ | ------------------ | ---------------------------- |
| **Retry on Failure**     | ❌ No              | ✅ Automatic with backoff    |
| **Job Persistence**      | ❌ Lost on restart | ✅ Survives restarts         |
| **Logging & Monitoring** | ⚠️ Manual          | ✅ Built-in lifecycle events |
| **Duplicate Prevention** | ❌ Manual          | ✅ Idempotent job IDs        |
| **Scalability**          | ❌ Single process  | ✅ Multiple workers          |
| **Timeout Protection**   | ❌ Manual          | ✅ Automatic                 |

## 🤝 Contributing

This is a demonstration project showcasing BullMQ integration with NestJS. Use it as a reference for implementing similar systems in your projects.

## 📝 License

MIT

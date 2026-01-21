import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { Logger } from "@nestjs/common";

async function bootstrap() {
  const logger = new Logger("Bootstrap");
  const app = await NestFactory.create(AppModule);

  const port = process.env.PORT || 3000;
  await app.listen(port);

  logger.log(`
╔════════════════════════════════════════════════════════════╗
║     Health Insights Cron Jobs Application Started          ║
╚════════════════════════════════════════════════════════════╝

🚀 Application is running on: http://localhost:${port}
📅 Daily Health Insights: Runs every day at 8:00 AM UTC
📊 Monthly Health Reports: Runs on 1st of every month at 9:00 AM UTC

📡 Redis connection: localhost:6379
🔄 BullMQ retry policy: 3 attempts with exponential backoff

Waiting for scheduled jobs...
  `);
}

bootstrap();

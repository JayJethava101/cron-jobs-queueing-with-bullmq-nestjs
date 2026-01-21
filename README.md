# Health Insights Cron Jobs

A Nest.js application with BullMQ for handling health-related cron jobs with retry capabilities.

## Features

- **Daily Health Insights**: Sends personalized health insights notifications based on Google Fit data
- **Monthly Health Report**: Generates and sends comprehensive monthly health report cards
- **BullMQ Integration**: Reliable job processing with retry mechanisms
- **Redis-based Queue**: Persistent job storage and distribution

## Prerequisites

- Node.js (v18+)
- Redis server running on localhost:6379

## Installation

```bash
npm install
```

## Running the Application

```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

## Cron Schedules

- **Daily Health Insights**: Every day at 8:00 AM
- **Monthly Health Report**: First day of every month at 9:00 AM

## Queue Configuration

Both jobs are configured with retry mechanisms:

- Max 3 retry attempts
- Exponential backoff strategy
- Failed jobs are logged for monitoring

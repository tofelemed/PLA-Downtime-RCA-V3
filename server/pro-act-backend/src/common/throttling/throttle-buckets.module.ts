import { Module } from '@nestjs/common';
import { ThrottleBucketCleanupJob } from './throttle-bucket-cleanup.job';

/** Retention of the shared rate-limit buckets; the cron only fires where the scheduler runs (worker/all). */
@Module({ providers: [ThrottleBucketCleanupJob] })
export class ThrottleBucketsModule {}

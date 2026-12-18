import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// PROPOSED (FRG-20261207-001). Same default as the d8b4c08 branch:
// no incremental cache; durable app data lives in Upstash Redis (src/lib/redis.ts).
export default defineCloudflareConfig();

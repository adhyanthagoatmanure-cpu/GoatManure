type Bucket = { count: number; resetAt: number };

export function createRateLimiter(options: { windowMs: number; max: number }) {
  const buckets = new Map<string, Bucket>();

  return {
    hit(key: string, now = Date.now()) {
      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        if (!bucket && buckets.size >= 10_000) {
          for (const [bucketKey, entry] of buckets) {
            if (entry.resetAt <= now) buckets.delete(bucketKey);
          }
          if (buckets.size >= 10_000) {
            const oldest = [...buckets.entries()].reduce((current, entry) =>
              entry[1].resetAt < current[1].resetAt ? entry : current,
            );
            buckets.delete(oldest[0]);
          }
        }
        bucket = { count: 0, resetAt: now + options.windowMs };
      }
      bucket.count += 1;
      buckets.set(key, bucket);

      return {
        allowed: bucket.count <= options.max,
        remaining: Math.max(0, options.max - bucket.count),
        resetAt: bucket.resetAt,
      };
    },
  };
}

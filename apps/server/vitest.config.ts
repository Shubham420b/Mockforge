import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./src/test/global-setup.ts'],
    // Integration suites share one test database; parallel files would wipe
    // each other's rows mid-test.
    fileParallelism: false,
  },
});

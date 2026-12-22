import { defineConfig } from 'vitest/config';

export default defineConfig({
  envDir: false,
  test: {
    include: ['test/**/*.test.ts'],
    // Integration files launch their own Node, Git and pytest process groups. Bound file
    // fan-out independently of the four-way concurrency exercised inside a single test.
    maxWorkers: 3,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'lcov'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});

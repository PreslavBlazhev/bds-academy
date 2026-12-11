import { defineConfig } from "vitest/config";
import path from "node:path";

// Тестовете използват ОТДЕЛНА SQLite база в .test-data/ (никога основната data/academy.db).
const testDb = path.resolve(__dirname, ".test-data/test.db").replace(/\\/g, "/");

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/{unit,integration,security}/**/*.test.{ts,tsx}"],
    globalSetup: ["tests/global-setup.ts"],
    setupFiles: ["tests/setup.ts"],
    environment: "node",
    // sanitize-html зарежда ESM пакет с require(); Node 21 не поддържа това без трансформиране.
    deps: { optimizer: { ssr: { enabled: true, include: ["sanitize-html"] } } },
    pool: "forks",
    // Един процес: всички файлове споделят една SQLite тестова база.
    maxWorkers: 1,
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: `file:${testDb}`,
      APP_URL: "http://localhost:3000",
      APP_SECRET: "test-secret-test-secret-test-secret-0123456789",
      APP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      STORAGE_DIR: "./.test-data/storage",
      EMAIL_TRANSPORT: "capture",
    },
  },
});

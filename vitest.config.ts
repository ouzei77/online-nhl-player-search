import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Kept apart from vite.config.ts: the tests call the Worker's code directly and don't need the Cloudflare build.
export default defineConfig({
	plugins: [tsconfigPaths()],
	test: { include: ["test/**/*.test.{ts,tsx}"] },
});

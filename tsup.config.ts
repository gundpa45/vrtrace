import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    sqlite: "src/storage/sqlite.ts",
    postgres: "src/storage/postgres.ts",
  },
  format: ["esm"],
  dts: true,
  clean: true,
  target: "node22",
  removeNodeProtocol: false,
  external: ["pg"],
});
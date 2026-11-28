import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  { ignores: [".next/**", "node_modules/**", "prototype/**", "drizzle/**", "game-dist/**", "next-env.d.ts", "scripts/**"] },
];

export default config;

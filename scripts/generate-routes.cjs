// Mesmos filtros e gerador do Expo Router 6 (SDK 54), sem iniciar o Metro.
const fs = require("node:fs");
const path = require("node:path");
const { EXPO_ROUTER_CTX_IGNORE } = require("expo-router/_ctx-shared");
const requireContext = require("expo-router/build/testing-library/require-context-ponyfill").default;
const { getTypedRoutesDeclarationFile } = require("expo-router/build/typed-routes/generate");

const ctx = requireContext(path.resolve("app"), true, EXPO_ROUTER_CTX_IGNORE);
const declaration = getTypedRoutesDeclarationFile(ctx);
if (!declaration?.includes("/import/nubank")) {
  throw new Error("Geração de rotas incompleta. Confira app/import/nubank.tsx e o Expo Router.");
}
fs.mkdirSync(".expo/types", { recursive: true });
fs.writeFileSync(".expo/types/router.d.ts", declaration);

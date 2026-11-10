import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Só o Gestor fala com o Pipedrive. lib/pipedrive.ts só pode ser importado
  // pelo Gestor (lib/orchestrator.ts) e pela fila de aprovações dele
  // (lib/approvals.ts). Tudo o resto entrega ao Gestor.
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["lib/orchestrator.ts", "lib/approvals.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/lib/pipedrive",
              message: "Só o Gestor fala com o Pipedrive. Usa gestorProposeCrmWrite ou gestorSearchOrganizations de @/lib/orchestrator.",
            },
            {
              name: "@/lib/approvals",
              importNames: ["proposeCrmWrite"],
              message: "As propostas para o Pipedrive entram pelo Gestor: usa gestorProposeCrmWrite de @/lib/orchestrator.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

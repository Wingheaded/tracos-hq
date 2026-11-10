import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Traços HQ — Equipa & Agentes IA",
    short_name: "Traços HQ",
    description: "Espaço de trabalho interno da Traços Interiores: 5 especialistas de segmento, orquestrador Pipedrive e gerador de orçamentos.",
    start_url: "/",
    display: "standalone",
    background_color: "#e8e2d5",
    theme_color: "#d6bfb2",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}


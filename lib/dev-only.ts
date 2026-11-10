export function productionNotFound(): Response | null {
  if (process.env.NODE_ENV !== "production") return null;
  return Response.json({ error: "Não encontrado." }, { status: 404 });
}

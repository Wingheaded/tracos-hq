# Onde adicionar Catálogos e Tabelas de Preços na Traços HQ

Os 5 especialistas de segmento e o `@Orchestrator` usam **duas fontes separadas**:
1. **Conhecimento de produto e coleções (JSON):** para saberem recomendar a marca e a coleção certa para cada espaço.
2. **Tabela de Preços Auditada (SQL `price_items`):** para darem preços exatos e gerarem folhas de orçamento (`TI-2026-NNN`) sem que a IA invente valores.

---

## 1. Mapa de Pastas por Segmento e Comercial

| Segmento | Agente | Comercial | Ficheiro JSON lido pelo Agente | Pasta para guardar PDFs de Catálogo | Pasta para guardar Tabelas de Preços (Excel/CSV/TSV) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Iluminação** | `@Daniel` | João | `kit/catalog/daniel-lighting.json` | `kit/catalog/sources/iluminacao/` | `kit/prices/iluminacao/` |
| **Acústica** | `@Tomás` | Joana | `kit/catalog/tomas-acoustics.json` | `kit/catalog/sources/acustica/` | `kit/prices/acustica/` |
| **Exterior** | `@Maya` | Paulo | `kit/catalog/maya-outdoor.json` | `kit/catalog/sources/exterior/` | `kit/prices/exterior/` |
| **Escritórios** | `@André` | Célia | `kit/catalog/andre-corporate.json` | `kit/catalog/sources/escritorios/` | `kit/prices/escritorios/` |
| **Biofilia** | `@Inês` | Nelson | `kit/catalog/ines-biophilia.json` | `kit/catalog/sources/biofilia/` | `kit/prices/biofilia/` |

---

## 2. Como adicionar novos preços

Tens duas formas:
1. **Diretamente na aplicação (sem código):** Abre `http://localhost:3000/admin`, clica no separador **Catálogos & Orçamentos** e preenche o formulário **Adicionar novo preço de tabela** no fundo da página. O preço fica imediatamente disponível para o especialista e para o `@Orchestrator`.
2. **Em lote (ficheiro Excel / CSV / TSV):** Coloca o ficheiro na pasta `kit/prices/<segmento>/` e pede ao agente (Claude / Codex / Gemini) para importar as linhas validadas para a tabela `price_items`.


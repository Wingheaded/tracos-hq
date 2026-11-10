import { Suspense } from "react";
import { QuoteDetail } from "./quote-detail";

export default function QuoteDetailPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-ink">A carregar orçamento…</p>}>
      <QuoteDetail />
    </Suspense>
  );
}

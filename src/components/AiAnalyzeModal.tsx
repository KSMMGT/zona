import { useState } from 'react';
import { Sparkles, Send, X, RefreshCw } from 'lucide-react';

interface AiAnalyzeModalProps {
  open: boolean;
  onClose: () => void;
  moduleTitle: string;
  contextSummary: string;
}

const QUICK_PROMPTS = [
  'Analisis tren performa utama dan identifikasi flok atau TS yang perlu prioritas evaluasi.',
  'Temukan anomali IP, FCR, atau potensi risiko operasional dari ringkasan data saat ini.',
  'Susun 5 langkah taktis jangka pendek untuk meningkatkan rata-rata IP dan konversi prospek.',
];

export function AiAnalyzeModal({ open, onClose, moduleTitle, contextSummary }: AiAnalyzeModalProps) {
  const [question, setQuestion] = useState(QUICK_PROMPTS[0]);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const runAnalysis = async (promptText: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleTitle,
          question: promptText,
          contextSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menjalankan analisis.');
      }
      setAnalysis(data.analysis || 'Tidak ada hasil analisis.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server analisis.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl border-l border-slate-200">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Analisis Operasional Mendalam</h2>
              <p className="text-xs text-slate-500">Konteks aktif: {moduleTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup panel analisis"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pertanyaan Cepat
            </div>
            <div className="flex flex-col gap-1.5">
              {QUICK_PROMPTS.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setQuestion(q);
                    runAnalysis(q);
                  }}
                  disabled={loading}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) runAnalysis(question.trim());
            }}
            className="space-y-2.5"
          >
            <label className="block text-xs font-semibold text-slate-700">Pertanyaan Analisis</label>
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tulis pertanyaan spesifik mengenai data modul ini..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Menganalisis data real-time...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Jalankan Analisis
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {analysis && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                Hasil Rekomendasi & Temuan
              </div>
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{analysis}</div>
            </div>
          )}

          <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <summary className="cursor-pointer text-xs font-semibold text-slate-500">
              Lihat ringkasan data Google Sheets yang dikirim
            </summary>
            <pre className="mt-2.5 max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-600">
              {contextSummary}
            </pre>
          </details>
        </div>
      </div>
    </div>
  );
}

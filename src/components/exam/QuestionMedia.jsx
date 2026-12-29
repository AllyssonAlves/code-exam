import { useState } from 'react';
import { Maximize2, X } from 'lucide-react';

export function QuestionMedia({ imageUrl, imageCaption, altText = 'Diagrama da questão' }) {
  const [zoomed, setZoomed] = useState(false);

  if (!imageUrl) return null;

  return (
    <>
      <figure className="my-4 overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
        <div className="group relative flex justify-center overflow-hidden rounded-lg bg-white p-2 dark:bg-zinc-900">
          <img
            src={imageUrl}
            alt={imageCaption || altText}
            onClick={() => setZoomed(true)}
            className="max-h-72 w-auto cursor-zoom-in rounded object-contain transition group-hover:opacity-95"
          />
          <button
            type="button"
            onClick={() => setZoomed(true)}
            title="Ampliar imagem"
            className="absolute right-2 top-2 rounded-lg border border-zinc-200/80 bg-white/90 p-1.5 text-zinc-700 opacity-80 shadow-xs transition hover:opacity-100 dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-200"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
        {imageCaption && (
          <figcaption className="mt-2 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
            {imageCaption}
          </figcaption>
        )}
      </figure>

      {zoomed && (
        <div
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-auto rounded-2xl border border-zinc-800 bg-white p-4 shadow-2xl dark:bg-zinc-900"
          >
            <button
              type="button"
              onClick={() => setZoomed(false)}
              className="absolute right-3 top-3 rounded-lg bg-zinc-900/80 p-1.5 text-white hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={imageUrl}
              alt={imageCaption || altText}
              className="max-h-[80vh] w-auto rounded-lg object-contain"
            />
            {imageCaption && (
              <p className="mt-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {imageCaption}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

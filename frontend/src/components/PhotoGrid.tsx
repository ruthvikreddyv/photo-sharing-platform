import { useState, useRef, useEffect } from "react";
import { ChevronLeft, ChevronRight, X, Maximize2 } from "lucide-react";
import { resolvePhotoUrl } from "../api/client";

export interface GridPhoto {
  id: string;
  storageLocation?: string;
  url?: string;
  filename: string;
  selected?: boolean;
}

export function PhotoGrid({
  photos,
  onToggle,
  emptyLabel = "No frames yet.",
}: {
  photos: GridPhoto[];
  onToggle?: (photo: GridPhoto) => void;
  emptyLabel?: string;
}) {
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = index === null ? null : photos[index];
  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
    if (!active && dialog.current?.open) dialog.current.close();
  }, [active]);
  function step(delta: number) {
    setIndex((current) =>
      current === null
        ? null
        : (current + delta + photos.length) % photos.length,
    );
  }
  if (photos.length === 0) {
    return (
      <div
        style={{
          border: "1px dashed var(--border-strong)",
          borderRadius: "var(--radius)",
          padding: "40px 20px",
          textAlign: "center",
          color: "var(--text-faint)",
        }}
      >
        {emptyLabel}
      </div>
    );
  }

  return (
    <>
      <div className="photo-grid">
        {photos.map((photo, i) => (
          <figure key={photo.id}>
            <button
              className={
                "photo-tile" + (onToggle && photo.selected ? " selected" : "")
              }
              aria-label={(onToggle ? "Select " : "View ") + photo.filename}
              aria-pressed={onToggle ? Boolean(photo.selected) : undefined}
              onClick={() => (onToggle ? onToggle(photo) : setIndex(i))}
            >
              <img
                loading="lazy"
                src={resolvePhotoUrl(photo.url || photo.storageLocation || "")}
                alt={photo.filename}
              />
              {!onToggle && <Maximize2 size={16} />}
            </button>
            <figcaption>
              {onToggle && <button onClick={() => setIndex(i)}>Preview</button>}{" "}
              {photo.filename}
            </figcaption>
          </figure>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label="Photo viewer"
        onClose={() => setIndex(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {active && (
          <>
            <header>
              <span>{active.filename}</span>
              <button
                className="round"
                onClick={() => dialog.current?.close()}
                aria-label="Close viewer"
              >
                <X size={17} />
              </button>
            </header>
            <img
              src={resolvePhotoUrl(active.url || active.storageLocation || "")}
              alt={active.filename}
            />
            <footer>
              <button
                className="round"
                aria-label="Previous photo"
                onClick={() => step(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {(index ?? 0) + 1} / {photos.length}
              </span>
              <button
                className="round"
                aria-label="Next photo"
                onClick={() => step(1)}
              >
                <ChevronRight size={16} />
              </button>
            </footer>
          </>
        )}
      </dialog>
    </>
  );
}

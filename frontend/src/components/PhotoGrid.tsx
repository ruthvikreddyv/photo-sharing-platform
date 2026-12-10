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
  const [activeId, setActiveId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const index = photos.findIndex((photo) => photo.id === activeId);
  const active = photos[index];
  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
    if (!active && activeId !== null) {
      dialog.current?.close();
      setActiveId(null);
    }
  }, [active, activeId]);
  function step(delta: number) {
    if (index < 0 || photos.length < 2) return;
    setActiveId(photos[(index + delta + photos.length) % photos.length].id);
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
        {photos.map((photo) => (
          <figure key={photo.id}>
            <button
              className={
                "photo-tile" + (onToggle && photo.selected ? " selected" : "")
              }
              aria-label={(onToggle ? "Select " : "View ") + photo.filename}
              aria-pressed={onToggle ? Boolean(photo.selected) : undefined}
              onClick={() => (onToggle ? onToggle(photo) : setActiveId(photo.id))}
            >
              <img
                loading="lazy"
                src={resolvePhotoUrl(photo.url || photo.storageLocation || "")}
                alt={photo.filename}
              />
              {!onToggle && <Maximize2 size={16} />}
            </button>
            <figcaption>
              {onToggle && <button onClick={() => setActiveId(photo.id)}>Preview</button>}{" "}
              {photo.filename}
            </figcaption>
          </figure>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label="Photo viewer"
        onClose={() => setActiveId(null)}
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
                disabled={photos.length < 2}
                onClick={() => step(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {index + 1} / {photos.length}
              </span>
              <button
                className="round"
                aria-label="Next photo"
                disabled={photos.length < 2}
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

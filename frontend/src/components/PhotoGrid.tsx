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
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(36);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const frames = photos.filter(photo => photo.filename.toLowerCase().includes(query.trim().toLowerCase()));
  const dialog = useRef<HTMLDialogElement>(null);
  const active = index === null ? null : frames[index];
  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
    if (!active && dialog.current?.open) dialog.current.close();
  }, [active]);
  function step(delta: number) {
    setIndex((current) =>
      current === null
        ? null
        : (current + delta + frames.length) % frames.length,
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
      <div className="frame-tools">
        <input type="search" aria-label="Find a photo by filename" placeholder="Find a filename…" value={query}
          onChange={e => {setQuery(e.target.value); setLimit(36);}} />
        <span role="status">{Math.min(limit, frames.length)} of {frames.length} frames</span>
        {query && <button className="btn" onClick={()=>setQuery("")}>Clear search</button>}
      </div>
      {!frames.length && <p>No filenames match your search.</p>}
      <div className="photo-grid">
        {frames.slice(0, limit).map((photo, i) => (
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
      {frames.length > limit && <button className="btn more-frames" onClick={()=>setLimit(n=>n+36)}>Show {Math.min(frames.length-limit,36)} more</button>}
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label="Photo viewer"
        onClose={() => setIndex(null)}
        onKeyDown={(e) => {
          if (e.key === "Home") {e.preventDefault(); setIndex(0);}
          if (e.key === "End") {e.preventDefault(); setIndex(frames.length-1);}
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        {active && (
          <>
            <header>
              <span aria-live="polite">{active.filename}</span>
              <button
                className="round"
                onClick={() => dialog.current?.close()}
                aria-label="Close viewer"
              >
                <X size={17} />
              </button>
            </header>
            <img
              key={active.id}
              onTouchStart={e => {
                const t=e.touches[0];
                touch.current=e.touches.length===1 ? {x:t.clientX,y:t.clientY} : null;
              }}
              onTouchCancel={()=>{touch.current=null;}}
              onTouchEnd={e=>{
                const start=touch.current;
                touch.current=null;
                if(!start || e.touches.length) return;
                const dx=e.changedTouches[0].clientX-start.x;
                const dy=e.changedTouches[0].clientY-start.y;
                if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5) step(dx<0?1:-1);
              }}
              src={resolvePhotoUrl(active.url || active.storageLocation || "")}
              alt={active.filename}
            />
            {onToggle && <button className="btn review-frame" aria-pressed={!!active.selected} onClick={()=>onToggle(active)}>
              {active.selected ? "✓ Selected · Remove from picks" : "Select this frame"}
            </button>}
            <footer>
              <button
                className="round"
                disabled={frames.length<2} aria-label="Previous photo"
                onClick={() => step(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                {(index ?? 0) + 1} / {frames.length}
              </span>
              <button
                className="round"
                disabled={frames.length<2} aria-label="Next photo"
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

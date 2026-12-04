import { FormEvent, PointerEvent, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Images,
  ScanLine,
  Layers3,
  LogIn,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Brand } from "../components/Brand";

const prints = [
  {
    file: "alpine",
    name: "Alpine afterglow",
    alt: "A snow-covered peak under a violet night sky",
  },
  {
    file: "dunes",
    name: "Desert stillness",
    alt: "Red sandstone buttes in a sunlit desert valley",
  },
  {
    file: "forest",
    name: "Forest light",
    alt: "Daylight filtering through a deep green forest",
  },
];

function PrintStack() {
  const [active, setActive] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const start = useRef<number | null>(null);
  function move(amount: number) {
    setActive((current) => (current + amount + prints.length) % prints.length);
  }
  function tilt(e: PointerEvent<HTMLDivElement>) {
    if (
      e.pointerType !== "mouse" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const box = e.currentTarget.getBoundingClientRect();
    stage.current?.style.setProperty(
      "--ry",
      ((e.clientX - box.left) / box.width) * 13 - 6.5 + "deg",
    );
    stage.current?.style.setProperty(
      "--rx",
      5 - ((e.clientY - box.top) / box.height) * 10 + "deg",
    );
  }
  return (
    <section className="showcase" aria-label="Landscape print preview">
      <div
        className="stage"
        onPointerMove={tilt}
        onPointerLeave={() => {
          stage.current?.style.removeProperty("--rx");
          stage.current?.style.removeProperty("--ry");
        }}
        onPointerDown={(e) => {
          start.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (
            start.current !== null &&
            Math.abs(e.clientX - start.current) > 45
          )
            move(e.clientX < start.current ? 1 : -1);
          start.current = null;
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
      >
        <div className="stack" ref={stage}>
          {prints.map((p, i) => (
            <figure
              key={p.file}
              className={
                "print depth-" + ((i - active + prints.length) % prints.length)
              }
              aria-hidden={i !== active}
            >
              <div className="print-image">
                <img
                  draggable="false"
                  src={"/frames/" + p.file + ".webp"}
                  alt={p.alt}
                />
              </div>
              <figcaption>
                <span>{p.name}</span>
                <small>FRAME / 0{i + 1}</small>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
      <div className="transport">
        <span className="counter" aria-live="polite">
          0{active + 1} <b>/</b> 03
        </span>
        <div className="dots">
          {prints.map((p, i) => (
            <button
              key={p.file}
              className={active === i ? "active" : ""}
              aria-label={"Show " + p.name}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            />
          ))}
        </div>
        <button
          className="round"
          aria-label="Previous print"
          onClick={() => move(-1)}
        >
          <ChevronLeft size={15} />
        </button>
        <button
          className="round"
          aria-label="Next print"
          onClick={() => move(1)}
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </section>
  );
}

export function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  if (user)
    return (
      <Navigate to={user.role === "ADMIN" ? "/admin" : "/member"} replace />
    );
  function openGallery(e: FormEvent) {
    e.preventDefault();
    const value = code.trim();
    const slug = value.match(/(?:^|\/gallery\/)([\w-]+)\/?(?:[?#].*)?$/)?.[1];
    if (!slug) {
      setError("Enter a gallery code or a link containing /gallery/.");
      input.current?.focus();
      return;
    }
    navigate("/gallery/" + slug);
  }
  return (
    <div className="studio">
      <header className="top">
        <div className="wrap top-inner">
          <Brand />
          <Link className="nav-login" to="/login">
            <LogIn size={15} /> Team sign in
          </Link>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="live-dot" /> EVENT PHOTOGRAPHY
            </div>
            <h1>
              Every frame,
              <br />
              <em>in focus.</em>
            </h1>
            <p>
              One workspace to collect event photos, curate your favorites, and
              share a private gallery.
            </p>
            <div className="hero-actions">
              <a
                href="#gallery-entry"
                className="btn btn-primary"
                onClick={() => input.current?.focus({ preventScroll: true })}
              >
                Open a gallery <ArrowRight size={17} />
              </a>
              <Link to="/register" className="text-action">
                Create workspace <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <PrintStack />
        </section>
        <div className="entries">
          <section className="entry" id="gallery-entry">
            <div className="entry-head">
              <span className="tile">
                <ScanLine />
              </span>
              <span className="eyebrow">GUEST ACCESS</span>
            </div>
            <h2>Find your gallery</h2>
            <p>Paste the gallery link or code your photographer shared.</p>
            <form className="gallery-entry-form" onSubmit={openGallery}>
              <input
                ref={input}
                aria-label="Gallery link or code"
                placeholder="Gallery link or code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setError("");
                }}
                required
              />
              <button aria-label="Open gallery" type="submit">
                <ArrowRight size={19} />
              </button>
            </form>
            {error && <p role="alert">{error}</p>}
          </section>
          <section className="entry">
            <div className="entry-head">
              <span className="tile mint">
                <Layers3 />
              </span>
              <span className="eyebrow">TEAM ACCESS</span>
            </div>
            <h2>Enter your workspace</h2>
            <p>Upload photos, select the highlights, and publish your edit.</p>
            <Link className="workspace-link" to="/login">
              Team sign in <ArrowUpRight size={16} />
            </Link>
          </section>
        </div>
      </main>
      <footer className="wrap studio-footer">
        <span>
          <Images size={15} /> Contact Sheet
        </span>
        <span>Event photo sharing</span>
      </footer>
    </div>
  );
}

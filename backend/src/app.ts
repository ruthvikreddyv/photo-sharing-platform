import "express-async-errors";
import express from "express";
import cors from "cors";
import path from "path";
import { canReadLocalPhoto } from "./lib/auth";
import { UPLOAD_ROOT } from "./lib/storage";
import { authRouter } from "./routes/auth.routes";
import { eventsRouter } from "./routes/events.routes";
import { photosRouter } from "./routes/photos.routes";
import { galleryRouter, publicGalleryRouter } from "./routes/gallery.routes";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff");
    res.set("X-Frame-Options", "DENY");
    res.set("Referrer-Policy", "no-referrer");
    next();
  });
  const allowedOrigins = (process.env.CORS_ORIGIN || (process.env.VERCEL ? "" : "http://localhost:5173"))
    .split(",").map((origin) => origin.trim()).filter(Boolean);
  app.use(cors({ origin: allowedOrigins }));
  app.use(express.json({ limit: "256kb" }));

  app.get("/files/:eventId/:file", (req, res, next) => {
    const { eventId, file } = req.params;
    const access = req.query.access;
    res.set("Cache-Control", "private, no-store");
    if (
      !/^[\w-]+$/.test(eventId) ||
      !/^[\w-]+\.(?:jpe?g|png|gif|webp)$/i.test(file) ||
      typeof access !== "string" ||
      !canReadLocalPhoto(access, `${eventId}/${file}`)
    ) {
      return res.sendStatus(404);
    }
    res.sendFile(path.join(eventId, file), { root: UPLOAD_ROOT, cacheControl: false }, (err) => {
      if (err) next(err);
    });
  });

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (process.env.VERCEL && !process.env.DATABASE_URL) {
      return res.status(503).json({ error: "The gallery database is awaiting configuration." });
    }
    next();
  });
  app.use("/api/auth", authRouter);
  app.use("/api/events", eventsRouter);
  app.use("/api/public/gallery", publicGalleryRouter);
  app.use("/api", photosRouter);
  app.use("/api", galleryRouter);


  // Central error handler — catches multer errors (bad file type, too large)
  // and anything else that slipped past a route's own try/catch.
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.name === "MulterError" || err?.message === "Only image files are allowed") {
      return res.status(400).json({ error: err.message });
    }
    if (err?.status === 404) return res.status(404).json({ error: "Not found" });
    if (err?.status === 413) return res.status(413).json({ error: "Request too large" });
    if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON" });
    res.status(500).json({ error: "Something went wrong" });
  });

  return app;
}

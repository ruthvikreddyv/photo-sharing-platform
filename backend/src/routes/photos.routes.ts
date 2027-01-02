import { Router, type RequestHandler } from "express";
import multer from "multer";
import { prisma } from "../lib/prisma";
import { authenticate, requireRole } from "../middleware/auth";
import { assertEventAccess } from "../lib/access";
import { storage, type StoredFile } from "../lib/storage";
import { imageExtensions, matchesImageType } from "../lib/images";

export const photosRouter = Router();
photosRouter.use(authenticate);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 10, fields: 0, parts: 11 },
  fileFilter: (_req, file, cb) => {
    if (!imageExtensions.has(file.mimetype)) {
      return cb(new Error("Only image files are allowed"));
    }
    cb(null, true);
  },
});

// Authorize the event before buffering any uploaded files.
const authorizeUpload: RequestHandler = async (req, res, next) => {
  const { allowed, event } = await assertEventAccess(req.params.eventId, req.user!.userId, req.user!.role);
  if (!event) {
    res.status(404).json({ error: "Event not found" });
    return;
  }
  if (!allowed) {
    res.status(403).json({ error: "You do not have access to this event" });
    return;
  }
  next();
};

photosRouter.post(
  "/events/:eventId/photos",
  authorizeUpload,
  upload.array("photos", 10),
  async (req, res) => {
    const { eventId } = req.params;
    const files = req.files as Express.Multer.File[] | undefined;
    if (!files || files.length === 0) {
      return res.status(400).json({ error: "No photo files were provided" });
    }

    if (files.some((file) => !matchesImageType(file.buffer, file.mimetype))) {
      return res.status(400).json({ error: "Uploaded content does not match the image type" });
    }

    const saved: StoredFile[] = [];
    let photos;
    try {
      // Wait for every storage operation to settle before compensating for a failure.
      const uploads = await Promise.allSettled(files.map(async (file) => {
        const stored = await storage.save(eventId, file.originalname, file.buffer, file.mimetype);
        saved.push(stored);
        const url = await storage.resolveUrl(stored.key);
        return { file, stored, url };
      }));
      const staged = uploads.map((upload) => {
        if (upload.status === "rejected") throw upload.reason;
        return upload.value;
      });
      const created = await prisma.$transaction(staged.map(({ file, stored }) =>
        prisma.photo.create({
          data: {
            eventId,
            uploadedById: req.user!.userId,
            filename: file.originalname,
            storageKey: stored.key,
            storageLocation: stored.location,
            mimeType: file.mimetype,
            fileSize: file.size,
          },
        })
      ));
      photos = created.map((photo, i) => ({ ...photo, storageLocation: staged[i].url }));
    } catch {
      try {
        // A database reply can be lost after commit. Keep any objects already referenced.
        const referenced = new Set(saved.length ? (await prisma.photo.findMany({
          where: { eventId, storageKey: { in: saved.map(({ key }) => key) } },
          select: { storageKey: true },
        })).map(({ storageKey }) => storageKey) : []);
        const cleanup = await Promise.allSettled(saved
          .filter(({ key }) => !referenced.has(key))
          .map(({ key }) => storage.remove(key)));
        if (cleanup.some((item) => item.status === "rejected")) {
          console.error("Could not clean up all files from a failed photo batch");
        }
      } catch {
        console.error("Could not verify which files to clean up from a failed photo batch");
      }
      return res.status(500).json({ error: "Photo upload failed. Please try again." });
    }
    return res.status(201).json({ photos });
  }
);

// List photos for an event
photosRouter.get("/events/:eventId/photos", async (req, res) => {
  const { eventId } = req.params;
  const { allowed, event } = await assertEventAccess(eventId, req.user!.userId, req.user!.role);
  if (!event) return res.status(404).json({ error: "Event not found" });
  if (!allowed) return res.status(403).json({ error: "You do not have access to this event" });

  const isOwnerAdmin = req.user!.role === "ADMIN" && event.createdBy === req.user!.userId;
  const photos = await prisma.photo.findMany({
    where: isOwnerAdmin
      ? { eventId } // Admin sees everything the team uploaded
      : { eventId, uploadedById: req.user!.userId }, // Members only see their own uploads
    orderBy: { createdAt: "desc" },
  });
  res.json({ photos: await Promise.all(photos.map(async photo => ({
    ...photo, storageLocation: await storage.resolveUrl(photo.storageKey),
  }))) });
});

// Toggle a photo's "selected for gallery" flag (Admin/owner only)
photosRouter.patch("/photos/:photoId/select", requireRole("ADMIN"), async (req, res) => {
  const { photoId } = req.params;
  const { selected } = req.body as { selected?: boolean };
  if (typeof selected !== "boolean") {
    return res.status(400).json({ error: "'selected' must be a boolean" });
  }

  const photo = await prisma.photo.findUnique({ where: { id: photoId }, include: { event: true } });
  if (!photo) return res.status(404).json({ error: "Photo not found" });
  if (photo.event.createdBy !== req.user!.userId) {
    return res.status(403).json({ error: "You do not manage this event" });
  }

  const updated = await prisma.photo.update({ where: { id: photoId }, data: { selected } });
  res.json({ photo: updated });
});

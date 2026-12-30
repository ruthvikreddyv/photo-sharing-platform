import { Router, type RequestHandler } from "express";
import multer from "multer";
import { prisma } from "../lib/prisma";
import { authenticate, requireRole } from "../middleware/auth";
import { assertEventAccess } from "../lib/access";
import { storage } from "../lib/storage";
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

    try {
      const created = await Promise.all(
        files.map(async (file) => {
          const stored = await storage.save(eventId, file.originalname, file.buffer, file.mimetype);
          return prisma.photo.create({
            data: {
              eventId,
              uploadedById: req.user!.userId,
              filename: file.originalname,
              storageKey: stored.key,
              storageLocation: stored.location,
              mimeType: file.mimetype,
              fileSize: file.size,
            },
          });
        })
      );
      const photos = await Promise.all(created.map(async photo => ({
        ...photo, storageLocation: await storage.resolveUrl(photo.storageKey),
      })));
      res.status(201).json({ photos });
    } catch (err) {
      res.status(500).json({ error: "Photo upload failed. Please try again." });
    }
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

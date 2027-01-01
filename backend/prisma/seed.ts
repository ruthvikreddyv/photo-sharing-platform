import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { storage } from "../src/lib/storage";

const prisma = new PrismaClient();

async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL ||
    !process.env.DATABASE_URL?.startsWith("file:") ||
    process.env.PHOTO_STORAGE_URL ||
    (process.env.STORAGE_DRIVER && process.env.STORAGE_DRIVER !== "local")
  ) {
    throw new Error("Demo seeding requires a local SQLite database and local photo storage.");
  }

  console.log("Seeding demo data...");

  const passwordHash = await bcrypt.hash("Passw0rd!", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@demo.com" },
    update: {},
    create: { name: "Asha Admin", email: "admin@demo.com", passwordHash, role: "ADMIN" },
  });

  const member = await prisma.user.upsert({
    where: { email: "member@demo.com" },
    update: {},
    create: { name: "Rahul Member", email: "member@demo.com", passwordHash, role: "MEMBER" },
  });

  const event = await prisma.event.upsert({
    where: { id: "demo-event-seed" },
    update: {},
    create: { id: "demo-event-seed", name: "Arjun & Priya Wedding", createdBy: admin.id },
  });

  await prisma.eventMember.upsert({
    where: { eventId_userId: { eventId: event.id, userId: member.id } },
    update: {},
    create: { eventId: event.id, userId: member.id },
  });

  // Use bundled scenery images so the demo exercises the same signed file URLs as uploads.
  const fixtures = ["alpine", "dunes", "forest", "dunes", "forest", "alpine"];
  const selectedPhotoIds: string[] = [];
  for (const [index, fixture] of fixtures.entries()) {
    const number = index + 1;
    const id = `demo-photo-${number}`;
    const selected = index < 4;
    if (selected) selectedPhotoIds.push(id);
    const previous = await prisma.photo.findUnique({ where: { id } });
    const legacyKey = `${event.id}/demo-${number}.jpg`;
    if (previous && previous.storageKey !== legacyKey) continue;

    const content = await readFile(path.resolve(__dirname, "../../frontend/public/frames", fixture + ".webp"));
    const filename = `wedding-${number}.webp`;
    const mimeType = "image/webp";
    const stored = await storage.save(event.id, filename, content, mimeType);
    const photo = {
      filename,
      storageKey: stored.key,
      storageLocation: stored.location,
      mimeType,
      fileSize: content.byteLength,
    };
    await prisma.photo.upsert({
      where: { id },
      update: photo,
      create: { id, eventId: event.id, uploadedById: member.id, selected, ...photo },
    });
  }

  const pin = "482917";
  const pinHash = await bcrypt.hash(pin, 10);

  const gallery = await prisma.gallery.upsert({
    where: { eventId: event.id },
    update: {},
    create: { eventId: event.id, slug: "abc123", pinHash },
  });

  for (const photoId of selectedPhotoIds) {
    await prisma.galleryPhoto.upsert({
      where: { galleryId_photoId: { galleryId: gallery.id, photoId } },
      update: {},
      create: { galleryId: gallery.id, photoId },
    });
  }

  console.log("\nDemo data ready:");
  console.log("  Admin login:   admin@demo.com / Passw0rd!");
  console.log("  Member login:  member@demo.com / Passw0rd!");
  console.log(`  Gallery link:  /gallery/${gallery.slug}`);
  console.log(`  Gallery PIN:   ${pin}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

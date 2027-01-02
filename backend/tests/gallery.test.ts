import { describe, it, expect, beforeAll, vi } from "vitest";
import request from "supertest";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { storage, UPLOAD_ROOT } from "../src/lib/storage";
import { app, uniqueEmail } from "./setup";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nT0AAAAASUVORK5CYII=",
  "base64",
);

describe("Gallery publishing and PIN-protected access", () => {
  let adminToken: string;
  let eventId: string;
  let photoIds: string[];
  let privateUrl: string;
  let slug: string;
  let pin: string;

  beforeAll(async () => {
    const email = uniqueEmail("galleryadmin");
    const registerRes = await request(app)
      .post("/api/auth/register")
      .send({ name: "Gallery Admin", email, password: "Passw0rd!", role: "ADMIN" });
    adminToken = registerRes.body.token;

    const eventRes = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Gallery Test Event" });
    eventId = eventRes.body.event.id;

    const uploadRes = await request(app)
      .post(`/api/events/${eventId}/photos`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("photos", png, "photo1.png")
      .attach("photos", png, "photo2.png");

    expect(uploadRes.status).toBe(201);
    photoIds = uploadRes.body.photos.map((p: { id: string }) => p.id);
    privateUrl = uploadRes.body.photos[1].storageLocation;
  });

  it("rejects an upload with no files", async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/photos`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it("rejects content whose bytes don't match the declared image type", async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/photos`)
      .set("Authorization", `Bearer ${adminToken}`)
      .attach("photos", Buffer.from("plain text"), "example.png");
    expect(res.status).toBe(400);
  });

  it("requires a valid access token for local image URLs", async () => {
    const path = privateUrl.split("?")[0];
    expect((await request(app).get(path)).status).toBe(404);
    const authorized = await request(app).get(privateUrl);
    expect(authorized.status).toBe(200);
    expect(authorized.headers["cache-control"]).toBe("private, no-store");
  });

  it("publishes a gallery and returns a link slug + PIN", async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/gallery`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ photoIds: [photoIds[0]] }); // only publish one of the two photos

    expect(res.status).toBe(201);
    expect(res.body.pin).toMatch(/^\d{6}$/);
    slug = res.body.gallery.slug;
    pin = res.body.pin;
  });

  it("rejects the wrong PIN", async () => {
    const res = await request(app).post(`/api/public/gallery/${slug}/access`).send({ pin: pin === "000000" ? "000001" : "000000" });
    expect(res.status).toBe(401);
  });

  it("accepts the correct PIN and returns only the published photos", async () => {
    const res = await request(app).post(`/api/public/gallery/${slug}/access`).send({ pin });
    expect(res.status).toBe(200);
    expect(res.body.photos).toHaveLength(1); // the second, unselected photo must not appear
    expect(res.body.photos[0].id).toBe(photoIds[0]);
  });

  it("returns 404 for a gallery slug that doesn't exist", async () => {
    const res = await request(app)
      .post(`/api/public/gallery/not-a-real-slug/access`)
      .send({ pin: "123456" });
    expect(res.status).toBe(404);
  });

  it("never exposes unpublished photos through the public endpoint", async () => {
    const res = await request(app).post(`/api/public/gallery/${slug}/access`).send({ pin });
    const returnedIds = res.body.photos.map((p: { id: string }) => p.id);
    expect(returnedIds).not.toContain(photoIds[1]); // the photo that was left out of publishing
  });
  it("rolls back selected flags if gallery membership cannot be written", async () => {
    await prisma.$executeRawUnsafe(`
      CREATE TEMP TRIGGER fail_gallery_insert BEFORE INSERT ON GalleryPhoto
      BEGIN SELECT RAISE(ABORT, 'test gallery failure'); END
    `);
    try {
      const response = await request(app)
        .post(`/api/events/${eventId}/gallery`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ photoIds: [photoIds[1]] });
      expect(response.status).toBe(500);
    } finally {
      await prisma.$executeRawUnsafe("DROP TRIGGER fail_gallery_insert");
    }
    const selected = await prisma.photo.findMany({ where: { eventId, selected: true } });
    expect(selected.map(({ id }) => id)).toEqual([photoIds[0]]);
    const access = await request(app).post(`/api/public/gallery/${slug}/access`).send({ pin });
    expect(access.status).toBe(200);
    expect(access.body.photos.map(({ id }: { id: string }) => id)).toEqual([photoIds[0]]);
  });

  it("cleans up the whole batch if one uploaded photo cannot receive a URL", async () => {
    const before = fs.readdirSync(path.join(UPLOAD_ROOT, eventId)).sort();
    const sign = vi.spyOn(storage, "resolveUrl").mockRejectedValueOnce(new Error("test signing failure"));
    try {
      const response = await request(app)
        .post(`/api/events/${eventId}/photos`)
        .set("Authorization", `Bearer ${adminToken}`)
        .attach("photos", png, "failed.png")
        .attach("photos", png, "sibling.png");
      expect(response.status).toBe(500);
    } finally {
      sign.mockRestore();
    }
    expect(await prisma.photo.count({ where: { eventId } })).toBe(2);
    expect(fs.readdirSync(path.join(UPLOAD_ROOT, eventId)).sort()).toEqual(before);
  });

});

/** Test data for the content screens (5.3). */

export const asset = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  fileKey: `${String(id).padStart(32, "0")}.jpg`,
  url: `/media/${String(id).padStart(32, "0")}.jpg`,
  contentType: "image/jpeg",
  bytes: 120_000,
  width: 1600,
  height: 900,
  altText: `Stage photo ${id}`,
  caption: null,
  credit: null,
  stock: false,
  placeholder: false,
  originalName: `photo-${id}.jpg`,
  createdOn: "2026-12-17T10:00:00Z",
  version: 0,
  ...extra,
});

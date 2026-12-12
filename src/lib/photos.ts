import { getClient, getCoupleId } from "./sync";

export interface Photo {
  path: string;
  thumb: string;
  date: string;
  album: string;
}

/** Fecha en que se tomó la foto, leída del EXIF ("2026:05:02 18:30:00"). */
export function exifDate(header: string): string | null {
  const match = /((?:19|20)\d{2}):(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01]) \d{2}:\d{2}:\d{2}/.exec(header);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

export async function readExifDate(file: Blob): Promise<string | null> {
  return exifDate(new TextDecoder("latin1").decode(await file.slice(0, 131_072).arrayBuffer()));
}

/**
 * Abre la foto en un <img> y la mantiene disponible mientras se usa.
 * Con onload y no decode(): Chrome en Android puede rechazar decode() en fotos muy grandes.
 */
async function withImage<T>(file: Blob, use: (image: HTMLImageElement) => Promise<T>): Promise<T> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("el teléfono no pudo abrir esa imagen"));
      image.src = url;
    });
    return await use(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));

/** Reduce la foto. Safari no codifica WebP: en ese caso usa JPEG. */
async function resize(image: HTMLImageElement, max: number): Promise<Blob> {
  const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  let blob = await encode(canvas, "image/webp");
  if (blob?.type !== "image/webp") blob = await encode(canvas, "image/jpeg");
  if (!blob) throw new Error("No se pudo procesar la imagen");
  return blob;
}

export async function uploadPhoto(file: File, album: string, fallbackDate: string): Promise<{ id: string; photo: Photo }> {
  const couple = getCoupleId();
  if (!couple) throw new Error("Inicia sesión para subir fotos");
  // Se lee entero primero: así falla claro si la foto solo está en la nube.
  const bytes = await file.arrayBuffer().catch(() => {
    throw new Error("no se pudo leer el archivo; si está en la nube, descárgalo primero");
  });
  const local = new Blob([bytes], { type: file.type || "image/jpeg" });
  const id = crypto.randomUUID();
  const photo: Photo = {
    path: `${couple}/${id}`,
    thumb: `${couple}/${id}_t`,
    date: (await readExifDate(local)) ?? fallbackDate,
    album,
  };
  const [full, thumb] = await withImage(local, async (image) => [await resize(image, 1600), await resize(image, 420)] as const);
  const bucket = (await getClient()).storage.from("photos");
  for (const [path, blob] of [[photo.path, full], [photo.thumb, thumb]] as const) {
    const { error } = await bucket.upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
    if (error) throw error;
  }
  return { id, photo };
}

/** Las fotos se guardan en el dispositivo tras verlas, así abren sin conexión. */
export async function photoBlob(path: string): Promise<Blob> {
  const cache = "caches" in window ? await caches.open("fotos") : null;
  const hit = await cache?.match(`/fotos/${path}`);
  if (hit) return hit.blob();
  const { data, error } = await (await getClient()).storage.from("photos").download(path);
  if (error) throw error;
  await cache?.put(`/fotos/${path}`, new Response(data, { headers: { "content-type": data.type } }));
  return data;
}

const urls = new Map<string, Promise<string>>();
export function photoUrl(path: string): Promise<string> {
  let url = urls.get(path);
  if (!url) {
    url = photoBlob(path).then((blob) => URL.createObjectURL(blob));
    url.catch(() => urls.delete(path));
    urls.set(path, url);
  }
  return url;
}

export async function deletePhotoFiles(photo: Photo) {
  const { error } = await (await getClient()).storage.from("photos").remove([photo.path, photo.thumb]);
  if (error) throw error;
  if ("caches" in window) {
    const cache = await caches.open("fotos");
    await Promise.all([photo.path, photo.thumb].map((path) => cache.delete(`/fotos/${path}`)));
  }
}

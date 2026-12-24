import type { SupabaseClient } from "@supabase/supabase-js";

const PERSONAL_MEDIA_BUCKET = "personal-media";

export type MediaFolder = "journal" | "vision" | "avatar";

/**
 * Uploads an image to the user's private folder in Supabase Storage:
 * <userId>/<folder>/<timestamp>-<sanitizedFileName>
 */
export async function uploadPrivateMedia(
  supabase: SupabaseClient,
  userId: string,
  folder: MediaFolder,
  file: File
): Promise<{ path: string | null; error: string | null }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectPath = `${userId}/${folder}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage
    .from(PERSONAL_MEDIA_BUCKET)
    .upload(objectPath, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    return { path: null, error: error.message };
  }

  return { path: objectPath, error: null };
}

/**
 * Generates a short-lived signed URL for viewing a private image.
 */
export async function getSignedMediaUrl(
  supabase: SupabaseClient,
  objectPath: string,
  expiresInSeconds = 3600
): Promise<{ url: string | null; error: string | null }> {
  const { data, error } = await supabase.storage
    .from(PERSONAL_MEDIA_BUCKET)
    .createSignedUrl(objectPath, expiresInSeconds);

  if (error) {
    return { url: null, error: error.message };
  }

  return { url: data.signedUrl, error: null };
}

export async function deletePrivateMedia(
  supabase: SupabaseClient,
  objectPath: string
): Promise<{ error: string | null }> {
  const { error } = await supabase.storage
    .from(PERSONAL_MEDIA_BUCKET)
    .remove([objectPath]);

  return { error: error ? error.message : null };
}

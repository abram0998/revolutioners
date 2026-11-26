import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const db = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;

// Run a Supabase request and throw on failure.
export async function q(request) {
  const { data, error } = await request;
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
}

export async function upload(userId, file, types) {
  if (!file || !file.size) return null;
  if (!types.includes(file.type)) throw new Error('That file type is not allowed.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Files must be 20 MB or smaller.');
  const ext = file.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  await q(db.storage.from('media').upload(path, file, { contentType: file.type }));
  return db.storage.from('media').getPublicUrl(path).data.publicUrl;
}

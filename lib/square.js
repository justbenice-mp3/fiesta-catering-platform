import { Client, Environment } from 'square';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function resolveSquareEnv() {
  try {
    const { data } = await supabaseAdmin
      .from('app_settings').select('value').eq('key', 'square_environment').single();
    if (data?.value === 'production' || data?.value === 'sandbox') return data.value;
  } catch {}
  return process.env.SQUARE_ENVIRONMENT === 'production' ? 'production' : 'sandbox';
}

export async function getSquareClient() {
  const isProd = (await resolveSquareEnv()) === 'production';
  return new Client({
    accessToken: isProd ? process.env.SQUARE_ACCESS_TOKEN : process.env.SQUARE_ACCESS_TOKEN_SAND,
    environment: isProd ? Environment.Production : Environment.Sandbox,
  });
}

export async function getSquareLocationId() {
  const isProd = (await resolveSquareEnv()) === 'production';
  return isProd ? process.env.SQUARE_LOCATION_ID : process.env.SQUARE_LOCATION_ID_SAND;
}

// The Square SDK throws an ApiError (with the real detail on err.errors) for any non-2xx
// response instead of returning { errors }, so a plain try/catch around a whole handler
// only ever sees the generic "Response status code was not ok: 400." — squareCall wraps a
// single Square API call so the actual category/code/detail/field reaches the log and the client.
export function squareErrorDetail(err) {
  const errors = err?.errors || err?.result?.errors;
  if (errors?.length) {
    return errors.map(e => [e.category, e.code, e.field, e.detail].filter(Boolean).join(': ')).join(' | ');
  }
  return err?.message || 'Square request failed';
}

export async function squareCall(step, fn) {
  try {
    return await fn();
  } catch (err) {
    const detail = squareErrorDetail(err);
    console.error(`[square] ${step} failed:`, detail);
    const wrapped = new Error(detail);
    wrapped.failed_step = step;
    wrapped.square_errors = err?.errors || err?.result?.errors || null;
    throw wrapped;
  }
}

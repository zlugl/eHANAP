import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

/**
 * One-time, idempotent CLI seed script for the initial Municipal PESO Head account.
 * Reads credentials strictly from server-side environment variables — never hardcoded.
 *
 * Usage:
 *   npx tsx server/scripts/seedPesoHead.ts
 */
async function main() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const email = (process.env.PESO_HEAD_EMAIL || '').trim().toLowerCase();
  const fullName = (process.env.PESO_HEAD_NAME || '').trim().toUpperCase();
  const password = (process.env.PESO_HEAD_PASSWORD || '').trim();

  if (!url || !serviceKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.');
    process.exit(1);
  }
  if (!email || !fullName) {
    console.error('Missing PESO_HEAD_EMAIL or PESO_HEAD_NAME in environment.');
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) {
    console.error('Failed to list auth users:', listErr.message);
    process.exit(1);
  }

  let userId = listData.users.find((u) => (u.email || '').toLowerCase() === email)?.id;

  if (!userId) {
    if (password) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: { role: 'peso_head', sub_role: 'super_admin' },
        user_metadata: { full_name: fullName, name: fullName },
      });
      if (createErr || !created.user) {
        console.error('Failed to create peso_head user:', createErr?.message);
        process.exit(1);
      }
      userId = created.user.id;
      console.log('Created new peso_head auth user:', userId);
    } else {
      const origin = (process.env.PUBLIC_APP_ORIGIN || 'https://ehanap-gamma.vercel.app').replace(/\/+$/, '');
      const { data: invited, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${origin}/peso-portal/set-password`,
      });
      if (inviteErr || !invited.user) {
        console.error('Failed to invite peso_head user:', inviteErr?.message);
        process.exit(1);
      }
      userId = invited.user.id;
      console.log('Sent invite email to peso_head user:', userId);
    }
  }

  const { error: updateErr } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { role: 'peso_head', sub_role: 'super_admin' },
    user_metadata: { full_name: fullName, name: fullName },
    ban_duration: 'none',
  });
  if (updateErr) {
    console.error('Failed to set app_metadata:', updateErr.message);
    process.exit(1);
  }

  const { error: upsertErr } = await admin.from('peso_staff_profiles').upsert(
    {
      user_id: userId,
      full_name: fullName,
      email,
      role: 'peso_head',
      sub_role: 'super_admin',
      is_active: true,
      deactivated_at: null,
    },
    { onConflict: 'user_id' }
  );

  if (upsertErr) {
    console.error('Failed to upsert peso_staff_profiles:', upsertErr.message);
    process.exit(1);
  }

  console.log(`Synced PESO Head (${fullName} <${email}>) successfully.`);
}

main();

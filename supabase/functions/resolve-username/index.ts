// Supabase Edge Function: permite iniciar sesión con @usuario + contraseña
// sin exponer correos de otros usuarios al frontend.
// El service_role se usa SOLO en el servidor (nunca en el cliente).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método no permitido' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const username = String(body?.username ?? '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/[^a-z0-9_.]/g, '');
    const password = String(body?.password ?? '');

    if (username.length < 3 || password.length === 0) {
      return new Response(JSON.stringify({ error: 'Correo/usuario o contraseña incorrectos.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Consulta privilegiada (servidor): username -> email mediante vista restringida a service_role
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin
      .from('user_emails')
      .select('email')
      .eq('username', username)
      .maybeSingle();

    if (error || !data?.email) {
      return new Response(JSON.stringify({ error: 'Correo/usuario o contraseña incorrectos.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Validación de contraseña mediante Supabase Auth estándar (anon key)
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: session, error: signInError } = await authClient.auth.signInWithPassword({
      email: data.email,
      password,
    });

    if (signInError || !session.session) {
      return new Response(JSON.stringify({ error: 'Correo/usuario o contraseña incorrectos.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        access_token: session.session.access_token,
        refresh_token: session.session.refresh_token,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch {
    return new Response(JSON.stringify({ error: 'No se pudo iniciar sesión.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

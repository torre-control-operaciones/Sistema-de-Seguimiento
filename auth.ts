import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Perfil, Rol } from './types';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

function urlValida(valor?: string): boolean {
  if (!valor) return false;
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export const supabaseConfigurado = urlValida(SUPABASE_URL) && Boolean(ANON);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigurado) return null;
  if (!client) {
    client = createClient(SUPABASE_URL as string, ANON as string, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }
  return client;
}

/* Usuarios SOLO de demostración. Sustituir por Supabase Auth cuando haya entorno. */
export const DEMO_USERS: Record<string, { p: string; n: string; r: Rol }> = {
  coordinador: { p: '1234', n: 'Carlos Ruiz', r: 'coordinador' },
  supervisor: { p: '1234', n: 'Diana Vega', r: 'supervisor' },
  gerencia: { p: '1234', n: 'Ana Patel', r: 'gerencia' }
};

export interface AuthUser extends Perfil {
  username: string;
}

const DEMO_KEY = 'sp_user';

export function guardarDemoUsuario(username: string) {
  if (typeof window !== 'undefined') sessionStorage.setItem(DEMO_KEY, username);
}

export function leerDemoUsuario(): string | null {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(DEMO_KEY);
}

export function borrarDemoUsuario() {
  if (typeof window !== 'undefined') sessionStorage.removeItem(DEMO_KEY);
}

function demoUser(username: string): AuthUser | null {
  const d = DEMO_USERS[username];
  if (!d) return null;
  return {
    id: 'demo-' + username,
    username,
    nombre: d.n,
    rol: d.r,
    region: 'Todas',
    activo: true
  };
}

export async function signIn(username: string, password: string): Promise<AuthUser> {
  const sb = getSupabase();
  if (!sb) {
    const d = DEMO_USERS[username.trim().toLowerCase()];
    if (!d || d.p !== password) throw new Error('Usuario o contraseña incorrectos. Revisa los datos e inténtalo de nuevo.');
    guardarDemoUsuario(username.trim().toLowerCase());
    return demoUser(username.trim().toLowerCase()) as AuthUser;
  }

  const { data, error } = await sb.auth.signInWithPassword({
    email: username.trim(),
    password
  });
  if (error) throw new Error('No se pudo iniciar sesión. Revisa tu correo y contraseña.');
  if (!data.user) throw new Error('No se pudo iniciar sesión.');

  const { data: perfil } = await sb
    .from('perfiles')
    .select('id,nombre,rol,region,activo')
    .eq('id', data.user.id)
    .maybeSingle();

  if (perfil && perfil.activo === false) {
    await sb.auth.signOut();
    throw new Error('Tu usuario está inactivo. Solicita acceso al supervisor.');
  }

  return {
    id: data.user.id,
    username: data.user.email || username,
    nombre: (perfil?.nombre as string) || (data.user.email?.split('@')[0] || 'Usuario'),
    rol: (perfil?.rol as Rol) || 'gerencia',
    region: (perfil?.region as string) || 'Todas',
    activo: perfil?.activo !== false
  };
}

export async function signOut(): Promise<void> {
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
  borrarDemoUsuario();
}

export async function currentUser(): Promise<AuthUser | null> {
  const sb = getSupabase();
  if (!sb) {
    const u = leerDemoUsuario();
    return u ? demoUser(u) : null;
  }
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: perfil } = await sb
    .from('perfiles')
    .select('id,nombre,rol,region,activo')
    .eq('id', data.user.id)
    .maybeSingle();
  if (perfil && perfil.activo === false) return null;
  return {
    id: data.user.id,
    username: data.user.email || '',
    nombre: (perfil?.nombre as string) || data.user.email?.split('@')[0] || 'Usuario',
    rol: (perfil?.rol as Rol) || 'gerencia',
    region: (perfil?.region as string) || 'Todas',
    activo: perfil?.activo !== false
  };
}

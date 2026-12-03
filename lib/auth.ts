import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Perfil, Permisos, Rol } from './types';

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

/** Permisos por defecto cuando la tabla perfiles todavía no tiene las columnas. */
export function permisosDeRol(rol: Rol): Permisos {
  switch (rol) {
    case 'desarrollador':
      return { puede_editar: true, puede_respaldar: true, puede_administrar: true };
    case 'coordinador':
      return { puede_editar: true, puede_respaldar: false, puede_administrar: false };
    case 'supervisor':
      return { puede_editar: true, puede_respaldar: false, puede_administrar: false };
    case 'jefe':
    case 'gerencia':
    default:
      return { puede_editar: false, puede_respaldar: false, puede_administrar: false };
  }
}

/* Usuarios SOLO de demostración. Sustituir por Supabase Auth cuando haya entorno. */
export const DEMO_USERS: Record<string, { p: string; n: string; r: Rol }> = {
  jose: { p: '1234', n: 'Jose Cedillo', r: 'coordinador' },
  yair: { p: '1234', n: 'Yair Cortes', r: 'coordinador' },
  gilberto: { p: '1234', n: 'Gilberto Monreal', r: 'jefe' },
  melany: { p: '1234', n: 'Melany Ortega', r: 'desarrollador' },
  coordinador: { p: '1234', n: 'Carlos Ruiz', r: 'coordinador' },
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

function booleano(valor: unknown): boolean | undefined {
  if (valor === undefined || valor === null || valor === '') return undefined;
  return valor === true || String(valor).toLowerCase() === 'true';
}

function listaRegiones(valor: unknown): string[] {
  if (Array.isArray(valor)) {
    const lista = valor.map(String).map((x) => x.trim()).filter(Boolean);
    return lista.length ? lista : ['Todas'];
  }
  if (typeof valor === 'string' && valor.trim()) {
    const lista = valor.replace(/[{}\"]/g, '').split(',').map((x) => x.trim()).filter(Boolean);
    return lista.length ? lista : ['Todas'];
  }
  return ['Todas'];
}

/** Convierte una fila de public.perfiles en el usuario de la sesión. */
function perfilDesde(fila: Record<string, unknown>, id: string, email: string): AuthUser {
  const rol = (String(fila.rol ?? 'coordinador')) as Rol;
  const def = permisosDeRol(rol);
  return {
    id,
    username: email,
    nombre: String(fila.nombre ?? '') || email.split('@')[0] || 'Usuario',
    email: String(fila.email ?? '') || email,
    rol,
    region: String(fila.region ?? 'Todas') || 'Todas',
    regiones: listaRegiones(fila.regiones),
    activo: fila.activo !== false && String(fila.activo ?? 'true').toLowerCase() !== 'false',
    puede_editar: booleano(fila.puede_editar) ?? def.puede_editar,
    puede_respaldar: booleano(fila.puede_respaldar) ?? def.puede_respaldar,
    puede_administrar: booleano(fila.puede_administrar) ?? def.puede_administrar
  };
}

function demoUser(username: string): AuthUser | null {
  const d = DEMO_USERS[username];
  if (!d) return null;
  return {
    id: 'demo-' + username,
    username,
    nombre: d.n,
    email: username + '@demo.local',
    rol: d.r,
    region: 'Todas',
    regiones: ['Todas'],
    activo: true,
    ...permisosDeRol(d.r)
  };
}

export async function signIn(username: string, password: string): Promise<AuthUser> {
  const sb = getSupabase();
  if (!sb) {
    const clave = username.trim().toLowerCase();
    const d = DEMO_USERS[clave];
    if (!d || d.p !== password) throw new Error('Usuario o contraseña incorrectos. Revisa los datos e inténtalo de nuevo.');
    guardarDemoUsuario(clave);
    return demoUser(clave) as AuthUser;
  }

  const { data, error } = await sb.auth.signInWithPassword({
    email: username.trim(),
    password
  });
  if (error) throw new Error('No se pudo iniciar sesión. Revisa tu correo y contraseña.');
  if (!data.user) throw new Error('No se pudo iniciar sesión.');

  const { data: perfil } = await sb
    .from('perfiles')
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();

  if (perfil && perfil.activo === false) {
    await sb.auth.signOut();
    throw new Error('Tu usuario está inactivo. Solicita acceso al coordinador.');
  }

  const email = data.user.email || username;
  if (!perfil) {
    return {
      id: data.user.id,
      username: email,
      nombre: email.split('@')[0] || 'Usuario',
      email,
      rol: 'jefe',
      region: 'Todas',
      regiones: ['Todas'],
      activo: true,
      ...permisosDeRol('jefe')
    };
  }
  return perfilDesde(perfil as Record<string, unknown>, data.user.id, email);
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
    .select('*')
    .eq('id', data.user.id)
    .maybeSingle();
  if (perfil && perfil.activo === false) return null;
  const email = data.user.email || '';
  if (!perfil) {
    return {
      id: data.user.id,
      username: email,
      nombre: email.split('@')[0] || 'Usuario',
      email,
      rol: 'jefe',
      region: 'Todas',
      regiones: ['Todas'],
      activo: true,
      ...permisosDeRol('jefe')
    };
  }
  return perfilDesde(perfil as Record<string, unknown>, data.user.id, email);
}

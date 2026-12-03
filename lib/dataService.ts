import { DEMO_USERS, getSupabase, supabaseConfigurado } from './auth';
import {
  demoIncidencias, demoOperadores, demoSeguimientos, demoUnidades
} from './demoData';
import type {
  Estadia, EstatusPrestamo, Incidencia, NuevoSeguimiento, Operador, Perfil,
  PrestamoMaterial, Rol, Scorecard90, Seguimiento, Semaforo, TipoIncidencia, Unidad
} from './types';
import {
  claveOperador, indexarOperadores, resolverOperadorIncidencia
} from './vinculacion';
import type { ResultadoVinculacion, VinculacionIncidencia } from './vinculacion';

/**
 * Capa de datos. Las pantallas SOLO usan esta interfaz.
 * La app trabaja con las 9 tablas/vistas acordadas:
 * cat_tipos_incidencia, imp_estadias, imp_incidencias, imp_unidades,
 * operadores, perfiles, prestamos_material, seguimientos y v_scorecard_90.
 * Modo demostración cuando no hay variables NEXT_PUBLIC_* de Supabase.
 */

export type Fila = Record<string, unknown>;
export interface TablaCSV { nombre: string; filas: Fila[] }
export interface ResultadoImportacion { insertados: number; ignorados: number }

/** Tablas que se pueden cargar directo desde la app con un CSV. */
export type TablaCarga = 'imp_incidencias' | 'imp_estadias' | 'imp_unidades';
export type TablaImportable = TablaCarga;

/** Columnas reales de las tablas de la app (se comparan sin acentos ni mayúsculas). */
const COLUMNAS_IMP: Record<TablaCarga, string[]> = {
  imp_incidencias: [
    'OPERADOR', 'NO. EMPLEADO', 'FECHA', 'HORA', 'INCIDENCIA', 'UNIDAD',
    'REMOLQUE 1', 'REMOLQUE 2', 'UBICACION', 'COORDENADAS', 'TIPO DE CONTACTO',
    'REPORTANTE', '¿OP CONTESTO?', 'COMENTARIOS', 'NO. DE SINIESTRO', 'AJUSTADOR',
    'RESPONSABILIDAD', 'CARGO A CUENTA DE'
  ],
  imp_estadias: [
    'Fecha', 'Unidad', 'Operador principal', 'Autorizadas', '% Autorizadas',
    'No Autorizadas', '% No Autorizadas', 'Total'
  ],
  imp_unidades: [
    'ID ECO', 'PROVEEDOR', 'MARCA', 'MODELO', 'N° DE SERIE', 'N° MOTOR',
    'PLACAS', 'POLIZA', 'VIGENCIA A.E', 'SERVIDOR DE GPS', 'ESTATUS'
  ]
};

/** Datos que se capturan desde el modal de incidencias de Bitácoras. */
export interface DatosNuevaIncidencia {
  id_operador: string;
  operador: string;
  no_empleado?: string;
  unidad: string;
  remolque_1?: string;
  remolque_2?: string;
  fecha: string;
  hora?: string;
  tipo: string;
  ubicacion?: string;
  coordenadas?: string;
  lat: number;
  lng: number;
  tipo_contacto?: string;
  contesto?: string;
  quien_detecta?: string;
  comentarios?: string;
  no_siniestro?: string;
  ajustador?: string;
  corredor?: string;
  region?: string;
  responsabilidad?: string;
  genera_costo?: string;
}

/** Datos del préstamo de material (8 campos operativos). */
export interface DatosPrestamo {
  operador: string;
  no_empleado: string;
  fecha_prestamo: string;
  condiciones_prestamo: string;
  fecha_entrega: string;
  condiciones_entrega: string;
  estatus: EstatusPrestamo;
  comentario: string;
}

export interface DatosPerfil {
  id?: string;
  nombre: string;
  email?: string;
  rol: Rol;
  region: string;
  regiones?: string[];
  activo: boolean;
  puede_editar: boolean;
  puede_respaldar: boolean;
  puede_administrar: boolean;
}

export interface DataService {
  getPerfiles(): Promise<Perfil[]>;
  getOperadores(): Promise<Operador[]>;
  getUnidades(): Promise<Unidad[]>;
  getIncidencias(desde?: string, hasta?: string): Promise<Incidencia[]>;
  getSeguimientos(idIncidencia?: string): Promise<Seguimiento[]>;
  getEstadias(): Promise<Estadia[]>;
  getTiposIncidencia(): Promise<TipoIncidencia[]>;
  getScorecard(idOperador: string): Promise<Scorecard90 | null>;
  crearOperador(datos: { id: string; nombre: string }): Promise<Operador>;
  actualizarOperador(id: string, datos: { telefono: string; contacto: string; parentesco: string }): Promise<void>;
  getPrestamos(idOperador: string): Promise<PrestamoMaterial[]>;
  crearPrestamo(datos: DatosPrestamo): Promise<void>;
  crearIncidencia(datos: DatosNuevaIncidencia): Promise<Incidencia>;
  guardarSeguimiento(s: NuevoSeguimiento): Promise<Seguimiento>;
  cerrarIncidencia(id: string, causa: string, accion: string, validacion: string): Promise<void>;
  actualizarSiniestroIncidencia(id: string, datos: { no_siniestro?: string; ajustador?: string }): Promise<void>;
  vincularIncidencias(actualizaciones: VinculacionIncidencia[]): Promise<ResultadoVinculacion>;
  guardarFotoUnidad(id: string, dataUrl: string): Promise<void>;
  guardarTipoIncidencia(tipo: TipoIncidencia, original?: string): Promise<void>;
  eliminarTipoIncidencia(codigo: string): Promise<void>;
  crearPerfil(datos: DatosPerfil & { id: string }): Promise<void>;
  actualizarPerfil(id: string, datos: Partial<DatosPerfil>): Promise<void>;
  eliminarPerfil(id: string): Promise<void>;
  exportarTablas(): Promise<TablaCSV[]>;
  importarCarga(tabla: TablaCarga, texto: string): Promise<ResultadoImportacion>;
  ultimoRespaldo(): Promise<string | null>;
  registrarRespaldo(): Promise<string>;
}

const LATENCIA_MS = 4000;
const RESPALDO_KEY = 'sp_ultimo_respaldo';

export const TIPOS_FORMULARIO = [
  'Percance', 'Robo consumado', 'Robo parcial', 'Robo Frustrado',
  'Cristalazo', 'Volcadura', 'Vandalismo'
];

async function medir<T>(accion: string, fn: () => Promise<T>): Promise<T> {
  const inicio = Date.now();
  try {
    return await fn();
  } finally {
    const ms = Date.now() - inicio;
    if (ms > LATENCIA_MS && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sp-latencia', { detail: { accion, ms } }));
    }
  }
}

function leerRespaldo(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(RESPALDO_KEY);
}

function escribirRespaldo(): string {
  const iso = new Date().toISOString();
  if (typeof window !== 'undefined') window.localStorage.setItem(RESPALDO_KEY, iso);
  return iso;
}

/** Evento que avisa a las pantallas cuando una captura cambió los datos. */
export const DATOS_CAMBIADOS = 'sp-datos-cambiados';

function notificarDatos(tabla: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DATOS_CAMBIADOS, { detail: { tabla } }));
  }
}

async function mutar<T>(accion: string, tabla: string, fn: () => Promise<T>): Promise<T> {
  const resultado = await medir(accion, fn);
  notificarDatos(tabla);
  return resultado;
}

/** Divide un CSV en filas crudas. Detecta coma, punto y coma o tabulador y respeta comillas. */
export function leerFilasCSV(texto: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '');
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let enComillas = false;

  const primeraLinea = limpio.split(/\r?\n/, 1)[0] || '';
  let comas = 0;
  let puntoYComa = 0;
  let tabs = 0;
  let dentroComillas = false;
  for (const ch of primeraLinea) {
    if (ch === '"') dentroComillas = !dentroComillas;
    else if (!dentroComillas) {
      if (ch === ',') comas += 1;
      else if (ch === ';') puntoYComa += 1;
      else if (ch === '\t') tabs += 1;
    }
  }
  const delim = puntoYComa > comas && puntoYComa >= tabs ? ';'
    : tabs > comas && tabs > puntoYComa ? '\t'
      : ',';

  for (let i = 0; i < limpio.length; i += 1) {
    const ch = limpio[i];
    if (enComillas) {
      if (ch === '"') {
        if (limpio[i + 1] === '"') { campo += '"'; i += 1; }
        else enComillas = false;
      } else campo += ch;
    } else if (ch === '"') {
      enComillas = true;
    } else if (ch === delim) {
      fila.push(campo); campo = '';
    } else if (ch === '\n') {
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else if (ch !== '\r') {
      campo += ch;
    }
  }
  if (campo.length > 0 || fila.length > 0) { fila.push(campo); filas.push(fila); }
  return filas;
}

/** Parser CSV propio: respeta comillas, comas internas y saltos de línea. */
export function parsearCSV(texto: string): Fila[] {
  const [cabecera, ...resto] = leerFilasCSV(texto);
  if (!cabecera) return [];
  const norm = (h: string) => h.trim().toLowerCase().replace(/\s+/g, '_');
  return resto
    .filter((r) => r.some((v) => String(v).trim() !== ''))
    .map((r) => {
      const out: Fila = {};
      cabecera.forEach((h, i) => { out[norm(h)] = r[i] ?? ''; });
      return out;
    });
}

/** Normaliza encabezados para comparar columnas reales sin acentos ni mayúsculas. */
function claveColumna(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
}

/** Encabezados anteriores que se siguen aceptando sin crear tablas nuevas. */
const ALIAS_COLUMNAS: Record<string, string> = {
  '¿contesto?': '¿OP CONTESTO?',
  'quien detecta': 'REPORTANTE',
  'genera costo': 'CARGO A CUENTA DE'
};

/** Convierte un CSV en filas con los nombres exactos de columnas de la tabla destino. */
function prepararFilasImportacion(tabla: TablaCarga, texto: string): Fila[] {
  const [cabecera, ...resto] = leerFilasCSV(texto);
  if (!cabecera) return [];
  const columnas = COLUMNAS_IMP[tabla];
  const destinos = cabecera.map((h) => {
    const clave = claveColumna(h);
    const directa = columnas.find((c) => claveColumna(c) === clave);
    if (directa) return directa;
    const alias = ALIAS_COLUMNAS[clave];
    return alias && columnas.includes(alias) ? alias : '';
  });
  return resto
    .filter((r) => r.some((v) => String(v).trim() !== ''))
    .map((r) => {
      const out: Fila = {};
      destinos.forEach((col, i) => {
        if (col) out[col] = r[i] ?? '';
      });
      return out;
    });
}

export function aCSV(filas: Fila[]): string {
  if (filas.length === 0) return '';
  const cols = Array.from(new Set(filas.flatMap((f) => Object.keys(f))));
  const val = (v: unknown) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.join(','), ...filas.map((f) => cols.map((c) => val(f[c])).join(','))].join('\n');
}

function numeroValido(v: unknown): number | null {
  const s = String(v ?? '').trim().replace('%', '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Toma el primer valor no vacío. Busca también sin distinguir mayúsculas. */
function campo(f: Fila, ...claves: string[]): string {
  for (const k of claves) {
    const v = f[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  const entradas = Object.entries(f);
  for (const k of claves) {
    const objetivo = k.toLowerCase();
    const hit = entradas.find(([kk]) => kk.toLowerCase() === objetivo);
    if (hit && hit[1] !== undefined && hit[1] !== null && String(hit[1]).trim() !== '') {
      return String(hit[1]).trim();
    }
  }
  return '';
}

function firma(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

/** FECHA puede venir como serial de Excel, dd/mm/aaaa o ISO; HORA como fracción o HH:MM. */
function fechaIncidencia(fecha: unknown, hora: unknown): string {
  const s = String(fecha ?? '').trim();
  const h = String(hora ?? '').trim();
  let d: Date | null = null;
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
  } else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const [dd, mm, yy] = s.split('/').map(Number);
    d = new Date(Date.UTC(yy, mm - 1, dd));
  } else {
    const t = new Date(s);
    if (!Number.isNaN(t.getTime())) d = t;
  }
  if (!d) d = new Date();
  if (/^\d+(\.\d+)?$/.test(h)) {
    const n = Number(h);
    if (n > 0 && n < 1) d = new Date(d.getTime() + n * 86400000);
    else if (n >= 1) {
      const hh = Math.floor(n / 100);
      const mm = n % 100;
      if (hh < 24 && mm < 60) d = new Date(d.getTime() + hh * 3600000 + mm * 60000);
    }
  } else if (/^\d{1,2}:\d{2}/.test(h)) {
    const [hh, mm, ss] = h.split(':').map(Number);
    d = new Date(d.getTime() + (hh || 0) * 3600000 + (mm || 0) * 60000 + (ss || 0) * 1000);
  }
  return d.toISOString();
}

function fechaTexto(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

function aIncidencia(f: Fila, indice = 0): Incidencia {
  const id = campo(f, 'id') || 'IMP-' + firma(JSON.stringify(f)) + '-' + indice;
  const operador = campo(f, 'OPERADOR', 'operador');
  const noEmpleado = campo(f, 'NO. EMPLEADO', 'no_empleado');
  const fechaTxt = campo(f, 'FECHA', 'fecha');
  const hora = campo(f, 'HORA', 'hora');
  const tipo = campo(f, 'INCIDENCIA', 'tipo') || 'No especificado';
  const unidad = campo(f, 'UNIDAD', 'unidad');
  const coordenadas = campo(f, 'COORDENADAS', 'coordenadas');
  const partes = coordenadas.match(/-?\d+(?:\.\d+)?/g) || [];
  const ubicacion = campo(f, 'UBICACION', 'ubicacion');
  const estatusTxt = campo(f, 'estatus').toLowerCase();
  const estatus = estatusTxt === 'cerrada' || estatusTxt === 'cancelada' ? estatusTxt : 'abierta';
  return {
    id,
    id_externo: campo(f, 'id_externo') || 'IMP-' + id,
    id_operador: campo(f, 'id_operador'),
    operador,
    no_empleado: noEmpleado,
    unidad,
    fecha: fechaIncidencia(fechaTxt, hora),
    hora,
    tipo,
    remolque_1: campo(f, 'REMOLQUE 1', 'remolque_1'),
    remolque_2: campo(f, 'REMOLQUE 2', 'remolque_2'),
    ubicacion,
    coordenadas,
    lat: numeroValido(partes[0]) ?? 0,
    lng: numeroValido(partes[1]) ?? 0,
    tipo_contacto: campo(f, 'TIPO DE CONTACTO', 'tipo_contacto'),
    contesto: campo(f, '¿OP CONTESTO?', '¿CONTESTO?', 'contesto'),
    quien_detecta: campo(f, 'REPORTANTE', 'QUIEN DETECTA', 'quien_detecta'),
    comentarios: campo(f, 'COMENTARIOS', 'comentarios'),
    no_siniestro: campo(f, 'NO. DE SINIESTRO', 'no_siniestro'),
    ajustador: campo(f, 'AJUSTADOR', 'ajustador'),
    responsabilidad: campo(f, 'RESPONSABILIDAD', 'responsabilidad'),
    genera_costo: campo(f, 'CARGO A CUENTA DE', 'GENERA COSTO', 'genera_costo'),
    corredor: ubicacion,
    region: campo(f, 'region') || 'Todas',
    estatus,
    causa_raiz: campo(f, 'causa_raiz'),
    accion_correctiva: campo(f, 'accion_correctiva'),
    validacion_supervisor: campo(f, 'validacion_supervisor'),
    creado_por: campo(f, 'creado_por')
  };
}

function aUnidad(f: Fila): Unidad {
  const estatusRaw = campo(f, 'ESTATUS', 'estatus');
  const est = estatusRaw.toLowerCase();
  const estatus = est.includes('inac') || est.includes('baja') ? 'Inactiva'
    : est.includes('taller') || est.includes('corral') ? 'En taller'
      : estatusRaw || 'Activa';
  return {
    id_eco: campo(f, 'ID ECO', 'id_eco'),
    proveedor: campo(f, 'PROVEEDOR', 'proveedor'),
    marca: campo(f, 'MARCA', 'marca'),
    modelo: campo(f, 'MODELO', 'modelo'),
    n_serie: campo(f, 'N° DE SERIE', 'n_serie'),
    n_motor: campo(f, 'N° MOTOR', 'n_motor'),
    placas: campo(f, 'PLACAS', 'placas'),
    poliza: campo(f, 'POLIZA', 'poliza'),
    vigencia: campo(f, 'VIGENCIA A.E', 'vigencia', 'ae'),
    ae: campo(f, 'VIGENCIA A.E', 'ae'),
    servidor_gps: campo(f, 'SERVIDOR DE GPS', 'servidor_gps'),
    estatus,
    foto: campo(f, 'foto')
  };
}

function aEstadia(f: Fila): Estadia {
  return {
    id: campo(f, 'id'),
    fecha: campo(f, 'Fecha', 'fecha'),
    unidad: campo(f, 'Unidad', 'unidad'),
    operador: campo(f, 'Operador principal', 'operador'),
    autorizadas: numeroValido(campo(f, 'Autorizadas', 'autorizadas')) ?? 0,
    pct_autorizadas: numeroValido(campo(f, '% Autorizadas', 'pct_autorizadas')) ?? 0,
    no_autorizadas: numeroValido(campo(f, 'No Autorizadas', 'no_autorizadas')) ?? 0,
    pct_no_autorizadas: numeroValido(campo(f, '% No Autorizadas', 'pct_no_autorizadas')) ?? 0,
    total: numeroValido(campo(f, 'Total', 'total')) ?? 0
  };
}

function aPrestamo(f: Fila): PrestamoMaterial {
  const est = campo(f, 'estatus');
  const estatus: EstatusPrestamo = est === 'Entregado' || est === 'Reposicion' ? est : 'Prestamo';
  return {
    id: campo(f, 'id') || firma(JSON.stringify(f)),
    operador: campo(f, 'operador'),
    no_empleado: campo(f, 'no_empleado', 'id_operador'),
    fecha_prestamo: campo(f, 'fecha_prestamo', 'entrega') || null,
    condiciones_prestamo: campo(f, 'condiciones_prestamo'),
    fecha_entrega: campo(f, 'fecha_entrega', 'compromiso') || null,
    condiciones_entrega: campo(f, 'condiciones_entrega', 'devolucion'),
    estatus,
    comentario: campo(f, 'comentario')
  };
}

function aScorecard(f: Fila): Scorecard90 {
  const n = (k: string) => Number(f[k]) || 0;
  return {
    id_operador: String(f.id_operador ?? ''),
    nombre: String(f.nombre ?? ''),
    total_90: n('total_90'),
    camara_tapada: n('camara_tapada'),
    paradas_no_aut: n('paradas_no_aut'),
    desvios: n('desvios'),
    percance: n('percance'),
    robo_consumado: n('robo_consumado'),
    robo_parcial: n('robo_parcial'),
    cristalazo: n('cristalazo'),
    volcadura: n('volcadura'),
    vandalismo: n('vandalismo')
  };
}

const PERMISOS_POR_ROL: Record<Rol, { e: boolean; r: boolean; a: boolean }> = {
  desarrollador: { e: true, r: true, a: true },
  coordinador: { e: true, r: false, a: false },
  gerencia: { e: false, r: false, a: false },
  jefe: { e: false, r: false, a: false },
  supervisor: { e: false, r: false, a: false }
};

function aOperador(f: Fila): Operador {
  return {
    id: campo(f, 'id'),
    nombre: campo(f, 'nombre'),
    unidad: campo(f, 'unidad', 'unidad_actual'),
    semaforo: 'verde',
    puntaje: 100,
    incidenciasMes: 0,
    ultimaIncidencia: '',
    abiertas: 0,
    material: campo(f, 'material'),
    telefono: campo(f, 'telefono'),
    contacto: campo(f, 'contacto'),
    parentesco: campo(f, 'parentesco'),
    base: campo(f, 'base')
  };
}

function aPerfil(f: Fila): Perfil {
  const rol = (campo(f, 'rol') || 'coordinador') as Rol;
  const def = PERMISOS_POR_ROL[rol] || PERMISOS_POR_ROL.coordinador;
  const bool = (k: string) => {
    const v = f[k];
    if (v === undefined || v === null || v === '') return undefined;
    return v === true || String(v).toLowerCase() === 'true';
  };
  const regiones = Array.isArray(f.regiones)
    ? (f.regiones as unknown[]).map(String)
    : campo(f, 'regiones') ? campo(f, 'regiones').replace(/[{}"]/g, '').split(',').map((x) => x.trim()).filter(Boolean) : undefined;
  return {
    id: campo(f, 'id'),
    nombre: campo(f, 'nombre'),
    email: campo(f, 'email') || undefined,
    rol,
    region: campo(f, 'region') || 'Todas',
    regiones: regiones && regiones.length ? regiones : ['Todas'],
    activo: f.activo === false ? false : String(f.activo ?? 'true').toLowerCase() !== 'false',
    puede_editar: bool('puede_editar') ?? def.e,
    puede_respaldar: bool('puede_respaldar') ?? def.r,
    puede_administrar: bool('puede_administrar') ?? def.a
  };
}

function demoPerfiles(): Perfil[] {
  return [
    { id: 'demo-jose', nombre: 'Jose Cedillo', email: 'jose@demo.local', rol: 'coordinador', region: 'Todas', regiones: ['Todas'], activo: true, puede_editar: true, puede_respaldar: false, puede_administrar: false },
    { id: 'demo-yair', nombre: 'Yair Cortes', email: 'yair@demo.local', rol: 'coordinador', region: 'Todas', regiones: ['Todas'], activo: true, puede_editar: true, puede_respaldar: false, puede_administrar: false },
    { id: 'demo-gilberto', nombre: 'Gilberto Monreal', email: 'gilberto@demo.local', rol: 'jefe', region: 'Todas', regiones: ['Todas'], activo: true, puede_editar: false, puede_respaldar: false, puede_administrar: false },
    { id: 'demo-melany', nombre: 'Melany Ortega', email: 'melany@demo.local', rol: 'desarrollador', region: 'Todas', regiones: ['Todas'], activo: true, puede_editar: true, puede_respaldar: true, puede_administrar: true }
  ];
}

let perfilesDemo: Perfil[] = demoPerfiles();
let tiposDemo: TipoIncidencia[] = TIPOS_FORMULARIO.map((t, i) => ({
  codigo: 'tipo_' + (i + 1), descripcion: t, critica: /robo|volcadura|percance/i.test(t)
}));

const demoPrestamos: PrestamoMaterial[] = demoOperadores.slice(0, 3).map((o, i) => ({
  id: 'PREST-' + (i + 1),
  operador: o.nombre,
  no_empleado: o.id,
  fecha_prestamo: '2026-10-15',
  condiciones_prestamo: 'Manivela en buen estado',
  fecha_entrega: '2026-11-20',
  condiciones_entrega: i === 2 ? '' : 'Devuelta completa',
  estatus: i === 2 ? 'Prestamo' : 'Entregado',
  comentario: ''
}));

function demoEstadias(): Estadia[] {
  return demoUnidades.slice(0, 12).map((u, i) => {
    const total = 8 + (i % 5);
    const autorizadas = Math.max(0, total - (i % 4));
    return {
      id: 'EST-' + (i + 1),
      fecha: '2026-11-' + String(10 + (i % 15)).padStart(2, '0'),
      unidad: u.id_eco,
      operador: demoOperadores[i % demoOperadores.length]?.nombre || '',
      autorizadas,
      pct_autorizadas: Math.round((autorizadas / total) * 100),
      no_autorizadas: total - autorizadas,
      pct_no_autorizadas: Math.round(((total - autorizadas) / total) * 100),
      total
    };
  });
}

class DemoDataService implements DataService {
  async getPerfiles() { return perfilesDemo.map((p) => ({ ...p })); }
  async getOperadores() { return demoOperadores; }
  async getUnidades() { return demoUnidades; }
  async getIncidencias(desde?: string, hasta?: string) {
    if (!desde && !hasta) return demoIncidencias;
    return demoIncidencias.filter((i) => {
      const f = i.fecha.slice(0, 10);
      return (!desde || f >= desde) && (!hasta || f <= hasta);
    });
  }
  async getSeguimientos(idIncidencia?: string) {
    return idIncidencia
      ? demoSeguimientos.filter((s) => s.id_incidencia === idIncidencia)
      : demoSeguimientos;
  }
  async getEstadias() { return demoEstadias(); }
  async getTiposIncidencia() { return tiposDemo.map((t) => ({ ...t })); }
  async getScorecard(idOperador: string) {
    const op = demoOperadores.find((o) => o.id === idOperador);
    if (!op) return null;
    const desde = Date.now() - 90 * 86400000;
    const rec = demoIncidencias.filter((i) => i.id_operador === idOperador && new Date(i.fecha).getTime() >= desde);
    const c = (t: string) => rec.filter((i) => i.tipo === t).length;
    return {
      id_operador: op.id, nombre: op.nombre, total_90: rec.length,
      camara_tapada: c('Cám. tapada'), paradas_no_aut: c('Parada no autorizada'),
      desvios: c('Desvío'), percance: c('Percance'), robo_consumado: c('Robo consumado'),
      robo_parcial: c('Robo parcial'), cristalazo: c('Cristalazo'),
      volcadura: c('Volcadura'), vandalismo: c('Vandalismo')
    };
  }
  async crearOperador(datos: { id: string; nombre: string }) {
    const op: Operador = {
      id: datos.id, nombre: datos.nombre, unidad: '', semaforo: 'verde', puntaje: 100,
      incidenciasMes: 0, ultimaIncidencia: '', abiertas: 0, material: 'Al corriente',
      telefono: '', contacto: '', parentesco: '', base: ''
    };
    demoOperadores.unshift(op);
    return op;
  }
  async actualizarOperador(id: string, datos: { telefono: string; contacto: string; parentesco: string }) {
    const op = demoOperadores.find((o) => o.id === id);
    if (!op) throw new Error('No se encontro el operador.');
    op.telefono = datos.telefono;
    op.contacto = datos.contacto;
    op.parentesco = datos.parentesco;
  }
  async getPrestamos(idOperador: string) {
    return demoPrestamos.filter((p) => p.no_empleado === idOperador).map((p) => ({ ...p }));
  }
  async crearPrestamo(datos: DatosPrestamo) {
    demoPrestamos.unshift({ id: 'PREST-LOCAL-' + (demoPrestamos.length + 1), ...datos });
  }
  async crearIncidencia(datos: DatosNuevaIncidencia) {
    const n = demoIncidencias.length + 1;
    const inc: Incidencia = {
      id: 'INC-LOCAL-' + n, id_externo: 'LOCAL-' + n, corredor: '', region: 'Todas',
      ...datos, estatus: 'abierta', causa_raiz: '', accion_correctiva: '', validacion_supervisor: ''
    };
    demoIncidencias.unshift(inc);
    return inc;
  }
  async guardarSeguimiento(s: NuevoSeguimiento) {
    const guardado: Seguimiento = {
      ...s, id: 'SEG-' + String(demoSeguimientos.length + 1).padStart(4, '0'),
      creado_por: 'demo', creado_en: new Date().toISOString()
    };
    demoSeguimientos.unshift(guardado);
    return guardado;
  }
  async cerrarIncidencia(id: string, causa: string, accion: string, validacion: string) {
    const inc = demoIncidencias.find((x) => x.id === id);
    if (!inc) return;
    inc.causa_raiz = causa;
    inc.accion_correctiva = accion;
    inc.validacion_supervisor = validacion;
    inc.estatus = 'cerrada';
    demoSeguimientos.unshift({
      id: 'SEG-CIERRE-' + id, id_incidencia: id, fecha_hora: new Date().toISOString(),
      coordinador: 'Demo', canal: 'Cierre', contesto: true, version_operador: '',
      paso_protocolo: 'Cierre de incidencia', cumple: true, validacion: 'coincide',
      siguiente_paso: accion, responsable: 'Demo', fecha_limite: new Date().toISOString(),
      creado_por: 'demo', creado_en: new Date().toISOString(), tipo: 'cierre',
      causa_raiz: causa, accion_correctiva: accion, validacion_supervisor: validacion
    });
  }
  async actualizarSiniestroIncidencia(id: string, datos: { no_siniestro?: string; ajustador?: string }) {
    const inc = demoIncidencias.find((x) => x.id === id);
    if (!inc) return;
    if (datos.no_siniestro !== undefined) inc.no_siniestro = datos.no_siniestro;
    if (datos.ajustador !== undefined) inc.ajustador = datos.ajustador;
  }
  async vincularIncidencias(actualizaciones: VinculacionIncidencia[]) {
    const resultado: ResultadoVinculacion = { vinculadas: 0, errores: 0, primerError: '', primerCodigo: '' };
    actualizaciones.forEach(({ id, id_operador }) => {
      const inc = demoIncidencias.find((x) => x.id === id);
      if (!inc) return;
      inc.id_operador = id_operador;
      resultado.vinculadas += 1;
    });
    return resultado;
  }
  async guardarFotoUnidad(id: string, dataUrl: string) {
    const u = demoUnidades.find((x) => x.id_eco === id);
    if (u) u.foto = dataUrl;
  }
  async guardarTipoIncidencia(tipo: TipoIncidencia, original?: string) {
    const i = tiposDemo.findIndex((t) => t.codigo === (original || tipo.codigo));
    if (i >= 0) tiposDemo[i] = { ...tipo };
    else tiposDemo.push({ ...tipo });
  }
  async eliminarTipoIncidencia(codigo: string) {
    tiposDemo = tiposDemo.filter((t) => t.codigo !== codigo);
  }
  async crearPerfil(datos: DatosPerfil & { id: string }) {
    perfilesDemo.push({ ...datos, id: datos.id });
  }
  async actualizarPerfil(id: string, datos: Partial<DatosPerfil>) {
    perfilesDemo = perfilesDemo.map((p) => p.id === id ? { ...p, ...datos, id } : p);
  }
  async eliminarPerfil(id: string) {
    perfilesDemo = perfilesDemo.filter((p) => p.id !== id);
  }
  async exportarTablas(): Promise<TablaCSV[]> {
    return [
      { nombre: 'perfiles', filas: perfilesDemo.map((p) => ({ ...p })) },
      { nombre: 'operadores', filas: demoOperadores.map((x) => ({ ...x })) },
      { nombre: 'imp_incidencias', filas: demoIncidencias.map((x) => ({ ...x })) },
      { nombre: 'imp_unidades', filas: demoUnidades.map((x) => ({ ...x })) },
      { nombre: 'imp_estadias', filas: demoEstadias().map((x) => ({ ...x })) },
      { nombre: 'prestamos_material', filas: demoPrestamos.map((x) => ({ ...x })) },
      { nombre: 'seguimientos', filas: demoSeguimientos.map((x) => ({ ...x })) },
      { nombre: 'cat_tipos_incidencia', filas: tiposDemo.map((x) => ({ ...x })) },
      { nombre: 'v_scorecard_90', filas: demoOperadores.map((o) => ({ id_operador: o.id, nombre: o.nombre, total_90: o.incidenciasMes })) }
    ];
  }
  async importarCarga(tabla: TablaCarga, texto: string) {
    const filas = prepararFilasImportacion(tabla, texto);
    return { insertados: filas.length, ignorados: 0 };
  }
  async ultimoRespaldo() { return leerRespaldo(); }
  async registrarRespaldo() { return escribirRespaldo(); }
}

class SupabaseDataService implements DataService {
  private sb() {
    const c = getSupabase();
    if (!c) throw new Error('Supabase no está configurado.');
    return c;
  }

  private async paginar(tabla: string, select = '*', tam = 500): Promise<Fila[]> {
    const out: Fila[] = [];
    let desde = 0;
    while (true) {
      const { data, error } = await this.sb().from(tabla).select(select).range(desde, desde + tam - 1);
      if (error) throw error;
      const lote = (data || []) as unknown as Fila[];
      out.push(...lote);
      if (lote.length < tam) break;
      desde += tam;
    }
    return out;
  }

  async getPerfiles() {
    return (await this.paginar('perfiles')).map(aPerfil);
  }
  async getOperadores() {
    const ops = (await this.paginar('operadores')).map(aOperador);
    const incs = await this.getIncidencias().catch(() => [] as Incidencia[]);
    const prestamos = await this.paginar('prestamos_material').catch(() => [] as Fila[]);
    const indice = indexarOperadores(ops);
    const porOperador = new Map<string, Incidencia[]>();
    incs.forEach((i) => {
      const op = resolverOperadorIncidencia(i, indice);
      if (!op) return;
      const lista = porOperador.get(op.id);
      if (lista) lista.push(i); else porOperador.set(op.id, [i]);
    });

    const materialPor = new Map<string, string>();
    prestamos.forEach((p) => {
      const clave = claveOperador(campo(p, 'no_empleado', 'id_operador'));
      if (!clave) return;
      const est = campo(p, 'estatus').toLowerCase();
      const actual = materialPor.get(clave);
      if (est === 'reposicion') materialPor.set(clave, '1 vencido');
      else if (!actual) materialPor.set(clave, est === 'prestamo' ? 'Prestado' : 'Al corriente');
    });

    const ahora = new Date();
    return ops.map((o) => {
      const lista = porOperador.get(o.id) || [];
      const delMes = lista.filter((i) => {
        const d = new Date(i.fecha);
        return d.getFullYear() === ahora.getFullYear() && d.getMonth() === ahora.getMonth();
      });
      const abiertas = lista.filter((i) => i.estatus === 'abierta').length;
      const ultima = lista.reduce((max, i) => {
        const t = new Date(i.fecha).getTime();
        return Number.isFinite(t) && t > max ? t : max;
      }, 0);
      const incidenciasMes = delMes.length;
      const puntaje = Math.max(0, 100 - incidenciasMes * 10 - abiertas * 5);
      const semaforo: Semaforo = puntaje < 60 ? 'rojo' : puntaje < 85 ? 'amarillo' : 'verde';
      return {
        ...o,
        unidad: o.unidad || lista[0]?.unidad || '',
        incidenciasMes,
        abiertas,
        puntaje,
        semaforo,
        ultimaIncidencia: ultima ? new Date(ultima).toISOString() : '',
        material: materialPor.get(claveOperador(o.id)) || o.material || 'Al corriente'
      };
    });
  }
  async getUnidades() {
    const filas = await this.paginar('imp_unidades');
    const unidades = filas.map(aUnidad);
    await Promise.all(unidades.map(async (u) => {
      if (u.foto && !/^https?:|^data:/.test(u.foto)) {
        try {
          const { data } = await this.sb().storage.from('fotos-unidades').createSignedUrl(u.foto, 3600);
          if (data?.signedUrl) u.foto = data.signedUrl;
        } catch { /* sin foto visible */ }
      }
    }));
    return unidades;
  }
  async getIncidencias(desde?: string, hasta?: string) {
    const filas = await this.paginar('imp_incidencias');
    const incidencias = filas.map(aIncidencia).sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
    );
    if (!desde && !hasta) return incidencias;
    return incidencias.filter((i) => {
      const f = i.fecha.slice(0, 10);
      return (!desde || f >= desde) && (!hasta || f <= hasta);
    });
  }
  async getSeguimientos(idIncidencia?: string) {
    let q = this.sb().from('seguimientos').select('*');
    if (idIncidencia) q = q.eq('id_incidencia', idIncidencia);
    const { data, error } = await q.order('fecha_hora', { ascending: false }).range(0, 999);
    if (error) throw error;
    return (data || []) as unknown as Seguimiento[];
  }
  async getEstadias() {
    return (await this.paginar('imp_estadias')).map(aEstadia);
  }
  async getTiposIncidencia() {
    const { data, error } = await this.sb()
      .from('cat_tipos_incidencia')
      .select('codigo,descripcion,critica')
      .order('descripcion');
    if (error) return [];
    return (data || []).map((t) => ({
      codigo: String(t.codigo ?? ''),
      descripcion: String(t.descripcion ?? ''),
      critica: t.critica === true
    })) as TipoIncidencia[];
  }
  async getScorecard(idOperador: string) {
    const { data, error } = await this.sb()
      .from('v_scorecard_90')
      .select('*')
      .eq('id_operador', idOperador)
      .maybeSingle();
    if (error || !data) return null;
    return aScorecard(data as Fila);
  }
  async crearOperador(datos: { id: string; nombre: string }) {
    const { error } = await this.sb()
      .from('operadores')
      .insert({
        id: datos.id, nombre: datos.nombre, unidad: '', semaforo: 'verde', puntaje: 100,
        incidencias_mes: 0, abiertas: 0, material: 'Al corriente'
      } as never);
    if (error) throw error;
    return {
      id: datos.id, nombre: datos.nombre, unidad: '', semaforo: 'verde', puntaje: 100,
      incidenciasMes: 0, ultimaIncidencia: '', abiertas: 0, material: 'Al corriente',
      telefono: '', contacto: '', parentesco: '', base: ''
    } satisfies Operador;
  }
  async actualizarOperador(id: string, datos: { telefono: string; contacto: string; parentesco: string }) {
    const { error } = await this.sb()
      .from('operadores')
      .update({
        telefono: datos.telefono, contacto: datos.contacto, parentesco: datos.parentesco
      } as never)
      .eq('id', id);
    if (error) throw error;
  }
  async getPrestamos(idOperador: string) {
    const { data, error } = await this.sb()
      .from('prestamos_material')
      .select('*')
      .eq('no_empleado', idOperador)
      .order('fecha_prestamo', { ascending: false });
    if (error) throw error;
    return (data || []).map((f) => aPrestamo(f as Fila));
  }
  async crearPrestamo(datos: DatosPrestamo) {
    const { error } = await this.sb().from('prestamos_material').insert({
      operador: datos.operador,
      no_empleado: datos.no_empleado,
      fecha_prestamo: datos.fecha_prestamo || null,
      condiciones_prestamo: datos.condiciones_prestamo,
      fecha_entrega: datos.fecha_entrega || null,
      condiciones_entrega: datos.condiciones_entrega,
      estatus: datos.estatus,
      comentario: datos.comentario
    } as never);
    if (error) throw error;
  }
  async crearIncidencia(datos: DatosNuevaIncidencia) {
    const fecha = new Date(datos.fecha);
    const dos = (n: number) => String(n).padStart(2, '0');
    const fechaTxt = Number.isNaN(fecha.getTime())
      ? fechaTexto(datos.fecha)
      : `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
    const horaTxt = datos.hora || (Number.isNaN(fecha.getTime())
      ? ''
      : `${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`);
    const coordenadas = datos.coordenadas
      || (datos.lat || datos.lng ? `${datos.lat}, ${datos.lng}` : '');
    const { data, error } = await this.sb().from('imp_incidencias').insert({
      'OPERADOR': (datos.operador || '').toUpperCase(),
      'NO. EMPLEADO': datos.no_empleado || datos.id_operador,
      'FECHA': fechaTxt,
      'HORA': horaTxt,
      'INCIDENCIA': datos.tipo,
      'UNIDAD': datos.unidad,
      'REMOLQUE 1': datos.remolque_1 || '',
      'REMOLQUE 2': datos.remolque_2 || '',
      'UBICACION': datos.ubicacion || datos.corredor || '',
      'COORDENADAS': coordenadas,
      'TIPO DE CONTACTO': datos.tipo_contacto || '',
      'REPORTANTE': datos.quien_detecta || '',
      '¿OP CONTESTO?': datos.contesto || '',
      'COMENTARIOS': datos.comentarios || '',
      'NO. DE SINIESTRO': datos.no_siniestro || '',
      'AJUSTADOR': datos.ajustador || '',
      'RESPONSABILIDAD': datos.responsabilidad || '',
      'CARGO A CUENTA DE': datos.genera_costo || '',
      estatus: 'abierta',
      causa_raiz: '',
      accion_correctiva: '',
      validacion_supervisor: ''
    } as never).select('*').single();
    if (error || !data) throw error || new Error('No se pudo guardar la incidencia.');
    return aIncidencia(data as Fila);
  }
  async guardarSeguimiento(s: NuevoSeguimiento) {
    const { data, error } = await this.sb()
      .from('seguimientos')
      .insert({ ...s, tipo: s.tipo || 'seguimiento' } as never)
      .select()
      .single();
    if (error) throw error;
    return data as unknown as Seguimiento;
  }
  async cerrarIncidencia(id: string, causa: string, accion: string, validacion: string) {
    const sb = this.sb();
    const { data: authData } = await sb.auth.getUser();
    const actor = authData.user?.id || null;
    let coordinador = authData.user?.email || 'Coordinador';
    if (actor) {
      const { data: perfil } = await sb.from('perfiles').select('nombre').eq('id', actor).maybeSingle();
      if (perfil?.nombre) coordinador = String(perfil.nombre);
    }
    const { error } = await sb
      .from('imp_incidencias')
      .update({
        estatus: 'cerrada',
        causa_raiz: causa,
        accion_correctiva: accion,
        validacion_supervisor: validacion,
        actualizado_en: new Date().toISOString(),
        actualizado_por: actor
      } as never)
      .eq('id', id);
    if (error) throw error;
    const { error: errSeg } = await sb.from('seguimientos').insert({
      id_incidencia: id,
      fecha_hora: new Date().toISOString(),
      coordinador,
      canal: 'Cierre',
      contesto: true,
      version_operador: '',
      paso_protocolo: 'Cierre de incidencia',
      cumple: true,
      validacion: 'coincide',
      siguiente_paso: accion,
      responsable: coordinador,
      fecha_limite: new Date().toISOString(),
      tipo: 'cierre',
      causa_raiz: causa,
      accion_correctiva: accion,
      validacion_supervisor: validacion
    } as never);
    if (errSeg) {
      throw new Error('La incidencia se cerró, pero no se pudo guardar el seguimiento de cierre: '
        + errSeg.message + '. Ejecuta supabase/pasos/paso_08b_seguimientos_ajustes.sql.');
    }
  }
  async actualizarSiniestroIncidencia(id: string, datos: { no_siniestro?: string; ajustador?: string }) {
    const { data: authData } = await this.sb().auth.getUser();
    const payload: Record<string, unknown> = {
      actualizado_en: new Date().toISOString(),
      actualizado_por: authData.user?.id || null
    };
    if (datos.no_siniestro !== undefined) payload['NO. DE SINIESTRO'] = datos.no_siniestro;
    if (datos.ajustador !== undefined) payload['AJUSTADOR'] = datos.ajustador;
    const { error } = await this.sb().from('imp_incidencias').update(payload as never).eq('id', id);
    if (error) throw error;
  }
  async vincularIncidencias(actualizaciones: VinculacionIncidencia[]) {
    const resultado: ResultadoVinculacion = { vinculadas: 0, errores: 0, primerError: '', primerCodigo: '' };
    if (actualizaciones.length === 0) return resultado;
    const porOperador = new Map<string, string[]>();
    actualizaciones.forEach(({ id, id_operador }) => {
      const ids = porOperador.get(id_operador);
      if (ids) ids.push(id); else porOperador.set(id_operador, [id]);
    });
    for (const [idOperador, ids] of porOperador) {
      for (let i = 0; i < ids.length; i += 100) {
        const lote = ids.slice(i, i + 100);
        const { error } = await this.sb()
          .from('imp_incidencias')
          .update({ 'NO. EMPLEADO': idOperador } as never)
          .in('id', lote);
        if (error) {
          resultado.errores += lote.length;
          if (!resultado.primerError) {
            resultado.primerError = error.message;
            resultado.primerCodigo = (error as { code?: string }).code || '';
          }
        } else {
          resultado.vinculadas += lote.length;
        }
      }
    }
    return resultado;
  }
  async guardarFotoUnidad(id: string, dataUrl: string) {
    const sb = this.sb();
    const blob = await (await fetch(dataUrl)).blob();
    const ext = blob.type.includes('png') ? 'png' : 'jpg';
    const path = id + '.' + ext;
    const { error } = await sb.storage
      .from('fotos-unidades')
      .upload(path, blob, { upsert: true, contentType: blob.type });
    if (error) throw error;
    const { error: errFila } = await sb.from('imp_unidades').update({ foto: path } as never).eq('ID ECO', id);
    if (errFila) throw errFila;
  }
  async guardarTipoIncidencia(tipo: TipoIncidencia, original?: string) {
    const sb = this.sb();
    if (original && original !== tipo.codigo) {
      const { error } = await sb.from('cat_tipos_incidencia').update(tipo as never).eq('codigo', original);
      if (error) throw error;
      return;
    }
    const { error } = await sb.from('cat_tipos_incidencia').upsert(tipo as never, { onConflict: 'codigo' });
    if (error) throw error;
  }
  async eliminarTipoIncidencia(codigo: string) {
    const { error } = await this.sb().from('cat_tipos_incidencia').delete().eq('codigo', codigo);
    if (error) throw error;
  }
  async crearPerfil(datos: DatosPerfil & { id: string }) {
    const { error } = await this.sb().from('perfiles').insert(datos as never);
    if (error) throw error;
  }
  async actualizarPerfil(id: string, datos: Partial<DatosPerfil>) {
    const { error } = await this.sb().from('perfiles').update(datos as never).eq('id', id);
    if (error) throw error;
  }
  async eliminarPerfil(id: string) {
    const { error } = await this.sb().from('perfiles').delete().eq('id', id);
    if (error) throw error;
  }
  async exportarTablas(): Promise<TablaCSV[]> {
    const nombres = [
      'perfiles', 'operadores', 'imp_incidencias', 'imp_unidades', 'imp_estadias',
      'prestamos_material', 'seguimientos', 'cat_tipos_incidencia', 'v_scorecard_90'
    ];
    const salida: TablaCSV[] = [];
    for (const nombre of nombres) {
      const filas = await this.paginar(nombre);
      salida.push({ nombre, filas });
    }
    return salida;
  }
  async importarCarga(tabla: TablaCarga, texto: string) {
    let filas = prepararFilasImportacion(tabla, texto);
    if (tabla === 'imp_unidades') {
      filas = filas
        .map((f) => ({ ...f, 'ID ECO': String(f['ID ECO'] ?? '').trim() }))
        .filter((f) => f['ID ECO'] !== '');
    }
    if (filas.length === 0) return { insertados: 0, ignorados: 0 };
    const sb = this.sb();
    if (tabla === 'imp_unidades') {
      for (let i = 0; i < filas.length; i += 200) {
        const { error } = await sb.from(tabla)
          .upsert(filas.slice(i, i + 200) as never, { onConflict: 'ID ECO' });
        if (error) throw error;
      }
    } else {
      const { error } = await sb.from(tabla).insert(filas as never);
      if (error) throw error;
    }
    return { insertados: filas.length, ignorados: 0 };
  }
  async ultimoRespaldo() { return leerRespaldo(); }
  async registrarRespaldo() { return escribirRespaldo(); }
}

const impl: DataService = supabaseConfigurado ? new SupabaseDataService() : new DemoDataService();

/** Todas las operaciones pasan por medir() para avisar de latencia del plan gratuito. */
export const dataService: DataService = {
  getPerfiles: () => medir('Perfiles', () => impl.getPerfiles()),
  getOperadores: () => medir('Operadores', () => impl.getOperadores()),
  getUnidades: () => medir('Unidades', () => impl.getUnidades()),
  getIncidencias: (desde, hasta) => medir('Incidencias', () => impl.getIncidencias(desde, hasta)),
  getSeguimientos: (idIncidencia) => medir('Seguimientos', () => impl.getSeguimientos(idIncidencia)),
  getEstadias: () => medir('Estadías', () => impl.getEstadias()),
  getTiposIncidencia: () => medir('Tipos', () => impl.getTiposIncidencia()),
  getScorecard: (idOperador) => medir('Scorecard', () => impl.getScorecard(idOperador)),
  crearOperador: (datos) => mutar('Nuevo operador', 'operadores', () => impl.crearOperador(datos)),
  actualizarOperador: (id, datos) => mutar('Editar operador', 'operadores', () => impl.actualizarOperador(id, datos)),
  getPrestamos: (idOperador) => medir('Prestamos', () => impl.getPrestamos(idOperador)),
  crearPrestamo: (datos) => mutar('Prestamo material', 'prestamos_material', () => impl.crearPrestamo(datos)),
  crearIncidencia: (datos) => mutar('Nueva incidencia', 'imp_incidencias', () => impl.crearIncidencia(datos)),
  guardarSeguimiento: (s) => mutar('Guardar seguimiento', 'seguimientos', () => impl.guardarSeguimiento(s)),
  cerrarIncidencia: (id, causa, accion, validacion) => mutar('Cerrar incidencia', 'seguimientos', () => impl.cerrarIncidencia(id, causa, accion, validacion)),
  actualizarSiniestroIncidencia: (id, datos) => mutar('Actualizar siniestro', 'imp_incidencias', () => impl.actualizarSiniestroIncidencia(id, datos)),
  vincularIncidencias: (actualizaciones) => mutar('Vincular incidencias', 'imp_incidencias', () => impl.vincularIncidencias(actualizaciones)),
  guardarFotoUnidad: (id, dataUrl) => medir('Guardar foto', () => impl.guardarFotoUnidad(id, dataUrl)),
  guardarTipoIncidencia: (tipo, original) => mutar('Guardar tipo', 'cat_tipos_incidencia', () => impl.guardarTipoIncidencia(tipo, original)),
  eliminarTipoIncidencia: (codigo) => mutar('Eliminar tipo', 'cat_tipos_incidencia', () => impl.eliminarTipoIncidencia(codigo)),
  crearPerfil: (datos) => mutar('Nuevo perfil', 'perfiles', () => impl.crearPerfil(datos)),
  actualizarPerfil: (id, datos) => mutar('Editar perfil', 'perfiles', () => impl.actualizarPerfil(id, datos)),
  eliminarPerfil: (id) => mutar('Eliminar perfil', 'perfiles', () => impl.eliminarPerfil(id)),
  exportarTablas: () => medir('Respaldo', () => impl.exportarTablas()),
  importarCarga: (tabla, texto) => medir('Cargar CSV', () => impl.importarCarga(tabla, texto)),
  ultimoRespaldo: () => medir('Último respaldo', () => impl.ultimoRespaldo()),
  registrarRespaldo: () => medir('Registrar respaldo', () => impl.registrarRespaldo())
};

export const modoDemo = !supabaseConfigurado;

import { DEMO_USERS, getSupabase, supabaseConfigurado } from './auth';
import {
  demoCamaras, demoIncidencias, demoOperadores, demoParametrosProveedor,
  demoSeguimientos, demoUnidades, demoVelocidades
} from './demoData';
import type {
  Camara, EventoVelocidad, Incidencia, Material, NuevoSeguimiento, Operador,
  ParametroProveedor, PrestamoMaterial, Seguimiento, Unidad
} from './types';
import type { ResultadoVinculacion, VinculacionIncidencia } from './vinculacion';

/**
 * Capa de datos. Las pantallas SOLO usan esta interfaz.
 * Modo demostración cuando no hay variables NEXT_PUBLIC_* de Supabase.
 */

export type Fila = Record<string, unknown>;
export type TablaImportable = 'incidencias' | 'eventos_velocidad' | 'alertas_proveedor';
export interface TablaCSV { nombre: string; filas: Fila[] }
export interface ResultadoImportacion { insertados: number; ignorados: number }

/** Tablas que se pueden cargar directo desde los dashboards con un CSV. */
export type TablaCarga = 'imp_camaras' | 'imp_incidencias' | 'imp_estadias' | 'eventos_velocidad';

/** Columnas reales de las tablas de importación (se comparan sin acentos ni mayúsculas). */
const COLUMNAS_IMP: Record<Exclude<TablaCarga, 'eventos_velocidad'>, string[]> = {
  imp_incidencias: [
    'OPERADOR', 'NO. EMPLEADO', 'FECHA', 'HORA', 'INCIDENCIA', 'UNIDAD',
    'REMOLQUE 1', 'REMOLQUE 2', 'UBICACION', 'COORDENADAS', 'TIPO DE CONTACTO',
    'REPORTANTE', '¿OP CONTESTO?', 'COMENTARIOS', 'NO. DE SINIESTRO', 'AJUSTADOR',
    'RESPONSABILIDAD', 'CARGO A CUENTA DE'
  ],
  imp_camaras: [
    ' Unidad', 'Unidad', 'Conductor principal',
    'Visibilidad S40 (27 sep – 3 oct)', 'Visibilidad S41 (4 oct – 10 oct)',
    'Visibilidad S42 (11 oct – 17 oct)', 'Visibilidad S43 (18 oct – 24 oct)',
    'Visibilidad S44  (25 oct – 31 oct)', 'Visibilidad S45  (1 nov – 7 nov)',
    'Visibilidad S46 (8 nov – 14 nov)', 'Visibilidad S47 (15 nov – 21 nov)',
    '% Visibilidad', 'visibilidad_s40', 'visibilidad_s41', 'visibilidad_s42',
    'visibilidad_s43', 'visibilidad_s44', 'visibilidad_s45', 'visibilidad_s46',
    'visibilidad_s47'
  ],
  imp_estadias: [
    'Fecha', 'Unidad', 'Operador principal', 'Autorizadas', '% Autorizadas',
    'No Autorizadas', '% No Autorizadas', 'Total'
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
}

export interface DataService {
  getOperadores(): Promise<Operador[]>;
  getUnidades(): Promise<Unidad[]>;
  getIncidencias(desde?: string, hasta?: string): Promise<Incidencia[]>;
  getSeguimientos(idIncidencia?: string): Promise<Seguimiento[]>;
  getCamaras(): Promise<Camara[]>;
  getVelocidades(desde?: string, hasta?: string): Promise<EventoVelocidad[]>;
  getParametrosProveedor(mes?: string, region?: string, conAnterior?: boolean): Promise<ParametroProveedor[]>;
  crearOperador(datos: { id: string; nombre: string }): Promise<Operador>;
  actualizarOperador(id: string, datos: { telefono: string; contacto: string; parentesco: string }): Promise<void>;
  getMateriales(): Promise<Material[]>;
  getPrestamos(idOperador: string): Promise<PrestamoMaterial[]>;
  crearPrestamo(datos: {
    id_operador: string; id_material: string; entrega: string;
    compromiso: string; estatus: string;
  }): Promise<void>;
  crearIncidencia(datos: DatosNuevaIncidencia): Promise<Incidencia>;
  guardarSeguimiento(s: NuevoSeguimiento): Promise<Seguimiento>;
  cerrarIncidencia(id: string, causa: string, accion: string, validacion: string): Promise<void>;
  actualizarSiniestroIncidencia(id: string, datos: { no_siniestro?: string; ajustador?: string }): Promise<void>;
  vincularIncidencias(actualizaciones: VinculacionIncidencia[]): Promise<ResultadoVinculacion>;
  guardarFotoUnidad(id: string, dataUrl: string): Promise<void>;
  exportarTablas(): Promise<TablaCSV[]>;
  importarCSV(tabla: TablaImportable, texto: string): Promise<ResultadoImportacion>;
  importarCarga(tabla: TablaCarga, texto: string): Promise<ResultadoImportacion>;
  ultimoRespaldo(): Promise<string | null>;
  registrarRespaldo(): Promise<string>;
}

const LATENCIA_MS = 4000;
const RESPALDO_KEY = 'sp_ultimo_respaldo';

/** Semanas de visibilidad admitidas. El % se calcula aquí, no se exige en el CSV. */
export const SEMANAS_CAMARA = Array.from({ length: 7 }, (_, i) => 'visibilidad_s' + (40 + i));

export const ESTADOS_CAMARA = {
  positivo: 'Destapada',
  parcial: 'Parcial',
  negativo: 'Obstruida',
  revisar: 'Necesita Revisión',
  taller: 'En Taller / Corralón'
} as const;

function estadoVisibilidad(v: unknown): string {
  const s = String(v ?? '').trim().toLowerCase();
  if (!s) return '';
  if (s.startsWith('dest') || s.startsWith('cub')) return ESTADOS_CAMARA.positivo;
  if (s.startsWith('par')) return ESTADOS_CAMARA.parcial;
  if (s.startsWith('obs')) return ESTADOS_CAMARA.negativo;
  if (s.includes('revisi')) return ESTADOS_CAMARA.revisar;
  if (s.includes('taller') || s.includes('corral')) return ESTADOS_CAMARA.taller;
  return '';
}

function aCamara(f: Fila): Camara {
  const semanas = SEMANAS_CAMARA.map((c) => estadoVisibilidad(f[c]));
  // Regla: Destapada suma, Obstruida resta. Parcial, taller, revisión, "sin dato"
  // y vacíos no se contabilizan. El resultado puede ser negativo.
  const destapadas = semanas.filter((s) => s === ESTADOS_CAMARA.positivo).length;
  const obstruidas = semanas.filter((s) => s === ESTADOS_CAMARA.negativo).length;
  const evaluadas = destapadas + obstruidas;
  const calculado = evaluadas
    ? Math.max(-100, Math.min(100, Math.round((100 * (destapadas - obstruidas)) / evaluadas)))
    : Number(f.porcentaje) || 0;
  return {
    id: String(f.id ?? ''),
    id_eco: String(f.id_eco ?? ''),
    operador: String(f.operador ?? ''),
    semanas,
    porcentaje: calculado
  };
}

async function medir<T>(accion: string, fn: () => Promise<T>): Promise<T> {
  const inicio = Date.now();
  try {
    return await fn();
  } finally {
    const ms = Date.now() - inicio;
    if (ms > LATENCIA_MS && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sp-latencia', {
        detail: { accion, ms }
      }));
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

/** Evento que avisa a los dashboards cuando una captura cambió los datos. */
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

/** Convierte un CSV en filas con los nombres exactos de columnas de la tabla destino. */
function prepararFilasImportacion(tabla: Exclude<TablaCarga, 'eventos_velocidad'>, texto: string): Fila[] {
  const [cabecera, ...resto] = leerFilasCSV(texto);
  if (!cabecera) return [];
  const columnas = COLUMNAS_IMP[tabla];
  const destinos = cabecera.map((h) => {
    const clave = claveColumna(h);
    return columnas.find((c) => claveColumna(c) === clave) || '';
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

function fechaValida(v: unknown): string | null {
  const s = String(v || '').trim();
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function numeroValido(v: unknown): number | null {
  const s = String(v || '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Toma el primer encabezado con valor. Acepta claves ya normalizadas por parsearCSV. */
function tomar(f: Fila, ...claves: string[]): string {
  for (const k of claves) {
    const v = f[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

function firma(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return Math.abs(h).toString(36);
}

/** FECHA puede venir como serial de Excel, dd/mm/aaaa o ISO; HORA como fraccion o HH:MM. */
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

function prepararFila(tabla: TablaImportable, f: Fila): Fila {
  const idExterno = String(f.id_externo || '').trim();
  if (tabla === 'incidencias') {
    const operador = tomar(f, 'operador');
    const noEmpleado = tomar(f, 'no._empleado', 'no_empleado');
    const fechaTxt = tomar(f, 'fecha');
    const hora = tomar(f, 'hora');
    const tipo = tomar(f, 'tipo', 'incidencia') || 'No especificado';
    const unidad = tomar(f, 'unidad');
    const noSiniestro = tomar(f, 'no._de_siniestro', 'no_de_siniestro', 'no_siniestro');
    const comentarios = tomar(f, 'comentarios');
    const coordenadas = tomar(f, 'coordenadas');
    const partes = coordenadas.match(/-?\d+(?:\.\d+)?/g) || [];
    const ext = idExterno || 'INC-' + firma([operador, fechaTxt, hora, tipo, unidad, noSiniestro].join('|'));
    return {
      id_externo: ext,
      id_operador: tomar(f, 'id_operador') || null,
      operador,
      no_empleado: noEmpleado,
      unidad,
      fecha: fechaIncidencia(fechaTxt, hora),
      hora,
      tipo,
      remolque_1: tomar(f, 'remolque_1'),
      remolque_2: tomar(f, 'remolque_2'),
      ubicacion: tomar(f, 'ubicacion'),
      coordenadas,
      lat: numeroValido(partes[0]),
      lng: numeroValido(partes[1]),
      tipo_contacto: tomar(f, 'tipo_de_contacto'),
      contesto: tomar(f, '¿contesto?', 'contesto'),
      quien_detecta: tomar(f, 'quien_detecta'),
      comentarios,
      no_siniestro: noSiniestro,
      ajustador: tomar(f, 'ajustador'),
      responsabilidad: tomar(f, 'responsabilidad'),
      genera_costo: tomar(f, 'genera_costo', 'cargo_a_cuenta_de'),
      corredor: tomar(f, 'corredor'),
      region: tomar(f, 'region') || 'Todas',
      estatus: 'abierta',
      causa_raiz: '',
      accion_correctiva: '',
      validacion_supervisor: ''
    };
  }
  if (tabla === 'eventos_velocidad') {
    const operador = String(f.operador || '').trim();
    const unidad = String(f.unidad || '').trim();
    const fecha = fechaValida(f.fecha) || new Date().toISOString();
    const tipo = String(f.tipo || 'No especificado').trim();
    const velocidad = numeroValido(f.velocidad_max ?? f.velocidad);
    return {
      id_externo: idExterno || 'VEL-' + firma([operador, fecha, tipo, unidad, velocidad].join('|')),
      id_operador: String(f.id_operador || '').trim() || null,
      operador,
      unidad,
      fecha,
      tipo,
      velocidad_max: velocidad,
      lat: numeroValido(f.lat),
      lng: numeroValido(f.lng),
      region: String(f.region || 'Todas').trim()
    };
  }
  return {
    id_externo: idExterno,
    id_incidencia: String(f.id_incidencia || '').trim() || null,
    fecha: fechaValida(f.fecha) || new Date().toISOString(),
    tipo: String(f.tipo || '').trim(),
    descripcion: String(f.descripcion || '').trim(),
    precision_txt: String(f.precision_txt ?? f.precision ?? '').trim()
  };
}

/* Datos de demostración adicionales para respaldo/importación. */
const demoAlertas: Fila[] = [];
const demoCatalogos: TablaCSV[] = [
  { nombre: 'cat_tipos_incidencia', filas: ['Percance', 'Robo consumado', 'Robo parcial', 'Cristalazo', 'Volcadura', 'Vandalismo', 'Siniestro con costo', 'Cám. tapada', 'Parada no autorizada', 'Desvío'].map((descripcion) => ({ codigo: descripcion, descripcion })) },
  { nombre: 'cat_corredores', filas: ['Puebla–Orizaba', 'Bajío', 'Acceso Edomex', 'Norte', 'Pacífico', 'Sur'].map((descripcion) => ({ codigo: descripcion, descripcion })) },
  { nombre: 'cat_parametros', filas: demoParametrosProveedor.map((p) => ({ ...p })) }
];

const demoMateriales: Material[] = [
  { id: 'MAN-01', descripcion: 'Manivela', estatus: 'Disponible' },
  { id: 'REF-01', descripcion: 'Refacción', estatus: 'Disponible' },
  { id: 'EXT-01', descripcion: 'Extintor', estatus: 'Disponible' }
];

const demoPrestamos: PrestamoMaterial[] = demoOperadores.slice(0, 3).map((o, i) => ({
  id: 'PREST-' + (i + 1),
  id_operador: o.id,
  id_material: 'MAN-01',
  entrega: '2026-10-15',
  compromiso: '2026-11-20',
  devolucion: i === 2 ? null : '2026-11-20',
  estatus: i === 2 ? 'Vencido' : 'Devuelto'
}));

function factorRegion(region: string): number {
  return ({ Centro: 1, Bajío: 0.96, Norte: 1.03, Pacífico: 0.92, Sur: 0.98 } as Record<string, number>)[region] || 1;
}

function parametrosDemo(mes: string, region: string, conAnterior = false): ParametroProveedor[] {
  const offset = (mes.slice(5, 7).charCodeAt(0) || 0) % 3;
  return demoParametrosProveedor.map((p, i) => ({
    ...p,
    region,
    resultado: Math.min(100, Math.round(p.resultado * factorRegion(region) + offset - (i % 3))),
    resultado_anterior: conAnterior
      ? Math.min(100, Math.round(p.resultado * factorRegion(region) - 2 - (i % 4)))
      : undefined
  }));
}

class DemoDataService implements DataService {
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
  async getCamaras() { return demoCamaras; }
  async getVelocidades(desde?: string, hasta?: string) {
    if (!desde && !hasta) return demoVelocidades;
    return demoVelocidades.filter((v) => {
      const f = v.fecha.slice(0, 10);
      return (!desde || f >= desde) && (!hasta || f <= hasta);
    });
  }
  async getParametrosProveedor(mes?: string, region = 'Todas', conAnterior = false) {
    return parametrosDemo(mes || new Date().toISOString().slice(0, 7) + '-01', region, conAnterior);
  }
  async crearOperador(datos: { id: string; nombre: string }) {
    const op: Operador = {
      id: datos.id,
      nombre: datos.nombre,
      unidad: '',
      semaforo: 'verde',
      puntaje: 100,
      incidenciasMes: 0,
      ultimaIncidencia: '',
      abiertas: 0,
      material: 'Al corriente',
      telefono: '',
      contacto: '',
      parentesco: '',
      base: ''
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
  async getMateriales() { return demoMateriales.map((m) => ({ ...m })); }
  async getPrestamos(idOperador: string) {
    return demoPrestamos.filter((p) => p.id_operador === idOperador).map((p) => ({ ...p }));
  }
  async crearPrestamo(datos: {
    id_operador: string; id_material: string; entrega: string;
    compromiso: string; estatus: string;
  }) {
    demoPrestamos.unshift({
      id: 'PREST-LOCAL-' + (demoPrestamos.length + 1),
      id_operador: datos.id_operador,
      id_material: datos.id_material,
      entrega: datos.entrega,
      compromiso: datos.compromiso,
      devolucion: null,
      estatus: datos.estatus
    });
  }

  async crearIncidencia(datos: DatosNuevaIncidencia) {
    const n = demoIncidencias.length + 1;
    const inc: Incidencia = {
      id: 'INC-LOCAL-' + n,
      id_externo: 'LOCAL-' + n,
      corredor: '',
      region: 'Todas',
      ...datos,
      estatus: 'abierta',
      causa_raiz: '',
      accion_correctiva: '',
      validacion_supervisor: ''
    };
    demoIncidencias.unshift(inc);
    return inc;
  }
  async guardarSeguimiento(s: NuevoSeguimiento) {
    const guardado: Seguimiento = {
      ...s,
      id: 'SEG-' + String(demoSeguimientos.length + 1).padStart(4, '0'),
      creado_por: 'demo',
      creado_en: new Date().toISOString()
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
  async exportarTablas(): Promise<TablaCSV[]> {
    return [
      { nombre: 'perfiles', filas: Object.entries(DEMO_USERS).map(([username, d]) => ({ username, nombre: d.n, rol: d.r, region: 'Todas', activo: true })) },
      { nombre: 'operadores', filas: demoOperadores.map((x) => ({ ...x })) },
      { nombre: 'unidades', filas: demoUnidades.map((x) => ({ ...x })) },
      { nombre: 'camaras', filas: demoCamaras.map((x) => ({ ...x })) },
      { nombre: 'eventos_velocidad', filas: demoVelocidades.map((x) => ({ ...x })) },
      { nombre: 'incidencias', filas: demoIncidencias.map((x) => ({ ...x })) },
      { nombre: 'seguimientos', filas: demoSeguimientos.map((x) => ({ ...x })) },
      { nombre: 'alertas_proveedor', filas: demoAlertas.map((x) => ({ ...x })) },
      { nombre: 'material', filas: demoMateriales.map((m) => ({ ...m })) },
      { nombre: 'prestamos_material', filas: demoPrestamos.map((p) => ({ ...p })) },
      ...demoCatalogos.map((t) => ({ nombre: t.nombre, filas: t.filas.map((f) => ({ ...f })) })),
      { nombre: 'evaluacion_proveedor', filas: parametrosDemo(new Date().toISOString().slice(0, 7) + '-01', 'Todas').map((p) => ({ mes: p.region ? new Date().toISOString().slice(0, 7) + '-01' : '', parametro_codigo: p.codigo, resultado: p.resultado })) },
      { nombre: 'auditoria', filas: [{ tabla: 'incidencias', accion: 'INSERT', registro_id: demoIncidencias[0]?.id || '', creado_en: new Date().toISOString() }] }
    ];
  }
  async importarCSV(tabla: TablaImportable, texto: string) {
    const filas = parsearCSV(texto).map((f) => prepararFila(tabla, f));
    const existentes = new Set<string>();
    if (tabla === 'incidencias') demoIncidencias.forEach((i) => existentes.add(i.id_externo));
    if (tabla === 'eventos_velocidad') demoVelocidades.forEach((v) => existentes.add(v.id));
    demoAlertas.forEach((a) => existentes.add(String(a.id_externo)));

    const vistos = new Set<string>();
    let ignorados = 0;
    const validas: Fila[] = [];
    filas.forEach((f) => {
      const ext = String(f.id_externo || '');
      if (!ext || vistos.has(ext) || existentes.has(ext)) { ignorados += 1; return; }
      vistos.add(ext);
      validas.push(f);
    });

    if (tabla === 'incidencias') {
      validas.forEach((f) => demoIncidencias.push({
        id: 'INC-' + f.id_externo,
        id_externo: String(f.id_externo),
        id_operador: String(f.id_operador || ''),
        operador: String(f.operador || ''),
        unidad: String(f.unidad || ''),
        fecha: String(f.fecha),
        tipo: String(f.tipo),
        corredor: String(f.corredor || ''),
        region: String(f.region || 'Todas'),
        lat: Number(f.lat || 0),
        lng: Number(f.lng || 0),
        estatus: 'abierta',
        causa_raiz: '',
        accion_correctiva: '',
        validacion_supervisor: '',
        no_empleado: String(f.no_empleado || ''),
        hora: String(f.hora || ''),
        remolque_1: String(f.remolque_1 || ''),
        remolque_2: String(f.remolque_2 || ''),
        ubicacion: String(f.ubicacion || ''),
        coordenadas: String(f.coordenadas || ''),
        tipo_contacto: String(f.tipo_contacto || ''),
        contesto: String(f.contesto || ''),
        quien_detecta: String(f.quien_detecta || ''),
        comentarios: String(f.comentarios || ''),
        no_siniestro: String(f.no_siniestro || ''),
        ajustador: String(f.ajustador || ''),
        responsabilidad: String(f.responsabilidad || ''),
        genera_costo: String(f.genera_costo || '')
      }));
    } else if (tabla === 'eventos_velocidad') {
      validas.forEach((f) => demoVelocidades.push({
        id: String(f.id_externo),
        id_operador: String(f.id_operador || ''),
        operador: String(f.operador || ''),
        unidad: String(f.unidad || ''),
        fecha: String(f.fecha),
        tipo: String(f.tipo),
        velocidad_max: Number(f.velocidad_max || 0),
        lat: Number(f.lat || 0),
        lng: Number(f.lng || 0),
        region: String(f.region || 'Todas')
      }));
    } else {
      validas.forEach((f) => demoAlertas.push(f));
    }
    return { insertados: validas.length, ignorados };
  }
  async importarCarga(tabla: TablaCarga, texto: string) {
    if (tabla === 'eventos_velocidad') {
      const filas = parsearCSV(texto).map((f) => prepararFila('eventos_velocidad', f));
      const validas = filas.filter((f) => String(f.id_externo || '') !== '');
      return { insertados: validas.length, ignorados: filas.length - validas.length };
    }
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

  async getOperadores() { return (await this.paginar('operadores')) as unknown as Operador[]; }
  async getUnidades() { return (await this.paginar('unidades')) as unknown as Unidad[]; }
  async getIncidencias(desde?: string, hasta?: string) {
    const salida: Incidencia[] = [];
    const tam = 1000;
    let offset = 0;
    while (true) {
      let q = this.sb().from('incidencias').select('*');
      if (desde) q = q.gte('fecha', desde);
      if (hasta) q = q.lte('fecha', hasta);
      const { data, error } = await q
        .order('fecha', { ascending: false })
        .order('id', { ascending: true })
        .range(offset, offset + tam - 1);
      if (error) throw error;
      const lote = (data || []) as unknown as Incidencia[];
      salida.push(...lote);
      if (lote.length < tam) break;
      offset += tam;
      if (offset >= 20000) break;
    }
    return salida;
  }
  async getSeguimientos(idIncidencia?: string) {
    let q = this.sb().from('seguimientos').select('*');
    if (idIncidencia) q = q.eq('id_incidencia', idIncidencia);
    const { data, error } = await q.order('fecha_hora', { ascending: false }).range(0, 499);
    if (error) throw error;
    return (data || []) as unknown as Seguimiento[];
  }
  async getCamaras() { return (await this.paginar('camaras')).map(aCamara); }
  async getVelocidades(desde?: string, hasta?: string) {
    let q = this.sb().from('eventos_velocidad').select('*');
    if (desde) q = q.gte('fecha', desde);
    if (hasta) q = q.lte('fecha', hasta);
    const { data, error } = await q.order('fecha', { ascending: false }).range(0, 499);
    if (error) throw error;
    return (data || []) as unknown as EventoVelocidad[];
  }
  async getParametrosProveedor(mes?: string, region = 'Todas', conAnterior = false) {
    const { data, error } = await this.sb().from('cat_parametros').select('*').order('codigo');
    if (error) throw error;
    const params = (data || []) as Omit<ParametroProveedor, 'resultado'>[];
    const mesActual = mes || new Date().toISOString().slice(0, 7) + '-01';
    const cargo = (m: string) => this.sb()
      .from('evaluacion_proveedor')
      .select('parametro_codigo,resultado')
      .eq('mes', m)
      .eq('region', region);
    const [actual, anterior] = await Promise.all([
      cargo(mesActual),
      conAnterior ? cargo(new Date(new Date(mesActual).getTime() - 30 * 86400000).toISOString().slice(0, 7) + '-01') : Promise.resolve({ data: [] })
    ]);
    const mapa = new Map((actual.data || []).map((e) => [e.parametro_codigo, Number(e.resultado)]));
    const mapaAnt = new Map((anterior.data || []).map((e) => [e.parametro_codigo, Number(e.resultado)]));
    return params.map((p) => ({
      ...p,
      region,
      resultado: mapa.get(p.codigo) || 0,
      resultado_anterior: conAnterior ? (mapaAnt.get(p.codigo) || 0) : undefined
    }));
  }
  async crearOperador(datos: { id: string; nombre: string }) {
    // Sin .select(): si la política de SELECT fallara, el insert ya se habría
    // guardado y la app mostraría un error falso. La lista se recarga después.
    const { error } = await this.sb()
      .from('operadores')
      .insert({
        id: datos.id,
        nombre: datos.nombre,
        unidad: '',
        semaforo: 'verde',
        puntaje: 100,
        incidencias_mes: 0,
        abiertas: 0,
        material: 'Al corriente'
      } as never);
    if (error) throw error;
    return {
      id: datos.id,
      nombre: datos.nombre,
      unidad: '',
      semaforo: 'verde',
      puntaje: 100,
      incidenciasMes: 0,
      ultimaIncidencia: '',
      abiertas: 0,
      material: 'Al corriente',
      telefono: '',
      contacto: '',
      parentesco: '',
      base: ''
    } satisfies Operador;
  }

  async actualizarOperador(id: string, datos: { telefono: string; contacto: string; parentesco: string }) {
    const { error } = await this.sb()
      .from('operadores')
      .update({
        telefono: datos.telefono,
        contacto: datos.contacto,
        parentesco: datos.parentesco
      } as never)
      .eq('id', id);
    if (error) throw error;
  }
  async getMateriales() {
    return (await this.paginar('material')) as unknown as Material[];
  }
  async getPrestamos(idOperador: string) {
    const { data, error } = await this.sb()
      .from('prestamos_material')
      .select('*')
      .eq('id_operador', idOperador)
      .order('entrega', { ascending: false });
    if (error) throw error;
    return (data || []) as unknown as PrestamoMaterial[];
  }
  async crearPrestamo(datos: {
    id_operador: string; id_material: string; entrega: string;
    compromiso: string; estatus: string;
  }) {
    const { error } = await this.sb().from('prestamos_material').insert(datos as never);
    if (error) throw error;
  }

  async crearIncidencia(datos: DatosNuevaIncidencia) {
    const idExterno = 'INC-' + firma([
      datos.id_operador, datos.fecha, datos.hora || '', datos.tipo,
      datos.unidad, datos.no_siniestro || '', Date.now()
    ].join('|'));
    // Sin .select(): el insert no depende de la política de lectura y no
    // puede reportar un error falso si el registro ya se guardó.
    const { error } = await this.sb()
      .from('incidencias')
      .insert({
        ...datos,
        id_externo: idExterno,
        corredor: datos.corredor || '',
        region: datos.region || 'Todas',
        estatus: 'abierta',
        causa_raiz: '',
        accion_correctiva: '',
        validacion_supervisor: ''
      } as never);
    if (error) throw error;
    return {
      id: idExterno,
      id_externo: idExterno,
      id_operador: datos.id_operador,
      operador: datos.operador,
      unidad: datos.unidad,
      fecha: datos.fecha,
      tipo: datos.tipo,
      corredor: datos.corredor || '',
      region: datos.region || 'Todas',
      lat: datos.lat,
      lng: datos.lng,
      estatus: 'abierta',
      causa_raiz: '',
      accion_correctiva: '',
      validacion_supervisor: '',
      no_empleado: datos.no_empleado,
      hora: datos.hora,
      remolque_1: datos.remolque_1,
      remolque_2: datos.remolque_2,
      ubicacion: datos.ubicacion,
      coordenadas: datos.coordenadas,
      tipo_contacto: datos.tipo_contacto,
      contesto: datos.contesto,
      quien_detecta: datos.quien_detecta,
      comentarios: datos.comentarios,
      no_siniestro: datos.no_siniestro,
      ajustador: datos.ajustador
    } satisfies Incidencia;
  }

  async guardarSeguimiento(s: NuevoSeguimiento) {
    const { data, error } = await this.sb()
      .from('seguimientos')
      .insert(s as never)
      .select()
      .single();
    if (error) throw error;
    return data as unknown as Seguimiento;
  }
  async cerrarIncidencia(id: string, causa: string, accion: string, validacion: string) {
    const { data: authData } = await this.sb().auth.getUser();
    const { error } = await this.sb()
      .from('incidencias')
      .update({
        estatus: 'cerrada',
        causa_raiz: causa,
        accion_correctiva: accion,
        validacion_supervisor: validacion,
        actualizado_en: new Date().toISOString(),
        actualizado_por: authData.user?.id || null
      })
      .eq('id', id);
    if (error) throw error;
  }
  async actualizarSiniestroIncidencia(id: string, datos: { no_siniestro?: string; ajustador?: string }) {
    const { data: authData } = await this.sb().auth.getUser();
    const payload: Record<string, unknown> = {
      actualizado_en: new Date().toISOString(),
      actualizado_por: authData.user?.id || null
    };
    if (datos.no_siniestro !== undefined) payload.no_siniestro = datos.no_siniestro;
    if (datos.ajustador !== undefined) payload.ajustador = datos.ajustador;
    const { error } = await this.sb().from('incidencias').update(payload).eq('id', id);
    if (error) throw error;
  }
  async vincularIncidencias(actualizaciones: VinculacionIncidencia[]) {
    const resultado: ResultadoVinculacion = { vinculadas: 0, errores: 0, primerError: '', primerCodigo: '' };
    if (actualizaciones.length === 0) return resultado;

    const porOperador = new Map<string, string[]>();
    actualizaciones.forEach(({ id, id_operador }) => {
      const ids = porOperador.get(id_operador);
      if (ids) ids.push(id);
      else porOperador.set(id_operador, [id]);
    });

    const { data: authData } = await this.sb().auth.getUser();
    const actualizadoPor = authData.user?.id || null;

    for (const [idOperador, ids] of porOperador) {
      // Lotes de 100 para no exceder el largo de la URL de Supabase.
      for (let i = 0; i < ids.length; i += 100) {
        const lote = ids.slice(i, i + 100);
        const { error } = await this.sb()
          .from('incidencias')
          .update({
            id_operador: idOperador,
            actualizado_en: new Date().toISOString(),
            actualizado_por: actualizadoPor
          })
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
    await sb.from('unidades').update({ foto: path }).eq('id_eco', id);
  }
  async exportarTablas(): Promise<TablaCSV[]> {
    const nombres = [
      'perfiles', 'operadores', 'unidades', 'camaras', 'eventos_velocidad',
      'incidencias', 'seguimientos', 'alertas_proveedor', 'material',
      'prestamos_material', 'cat_tipos_incidencia', 'cat_corredores',
      'cat_parametros', 'evaluacion_proveedor', 'auditoria'
    ];
    const salida: TablaCSV[] = [];
    for (const nombre of nombres) {
      const filas = await this.paginar(nombre);
      salida.push({ nombre, filas });
    }
    return salida;
  }
  async importarCSV(tabla: TablaImportable, texto: string) {
    const filas = parsearCSV(texto).map((f) => prepararFila(tabla, f));
    const vistos = new Set<string>();
    const validas: Fila[] = [];
    let ignorados = 0;
    filas.forEach((f) => {
      const ext = String(f.id_externo || '');
      if (!ext || vistos.has(ext)) { ignorados += 1; return; }
      vistos.add(ext);
      validas.push(f);
    });
    if (validas.length > 0) {
      const { error } = await this.sb()
        .from(tabla)
        .upsert(validas as never, { onConflict: 'id_externo', ignoreDuplicates: true });
      if (error) throw error;
    }
    return { insertados: validas.length, ignorados };
  }
  async importarCarga(tabla: TablaCarga, texto: string) {
    if (tabla === 'eventos_velocidad') {
      const filas = parsearCSV(texto).map((f) => prepararFila('eventos_velocidad', f));
      const vistos = new Set<string>();
      const validas: Fila[] = [];
      let ignorados = 0;
      filas.forEach((f) => {
        const ext = String(f.id_externo || '');
        if (!ext || vistos.has(ext)) { ignorados += 1; return; }
        vistos.add(ext);
        validas.push(f);
      });
      if (validas.length > 0) {
        const { error } = await this.sb().from('eventos_velocidad')
          .upsert(validas as never, { onConflict: 'id_externo', ignoreDuplicates: true });
        if (error) throw error;
      }
      return { insertados: validas.length, ignorados };
    }
    const filas = prepararFilasImportacion(tabla, texto);
    if (filas.length > 0) {
      const { error } = await this.sb().from(tabla).insert(filas as never);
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
  getOperadores: (...a) => medir('Operadores', () => impl.getOperadores(...a)),
  getUnidades: (...a) => medir('Unidades', () => impl.getUnidades(...a)),
  getIncidencias: (desde, hasta) => medir('Incidencias', () => impl.getIncidencias(desde, hasta)),
  getSeguimientos: (idIncidencia) => medir('Seguimientos', () => impl.getSeguimientos(idIncidencia)),
  getCamaras: (...a) => medir('Cámaras', () => impl.getCamaras(...a)),
  getVelocidades: (desde, hasta) => medir('Velocidades', () => impl.getVelocidades(desde, hasta)),
  getParametrosProveedor: (mes, region, conAnterior) => medir('Proveedor', () => impl.getParametrosProveedor(mes, region, conAnterior)),
  crearOperador: (datos) => mutar('Nuevo operador', 'operadores', () => impl.crearOperador(datos)),
  actualizarOperador: (id, datos) => mutar('Editar operador', 'operadores', () => impl.actualizarOperador(id, datos)),
  getMateriales: () => medir('Materiales', () => impl.getMateriales()),
  getPrestamos: (idOperador) => medir('Prestamos', () => impl.getPrestamos(idOperador)),
  crearPrestamo: (datos) => mutar('Prestamo material', 'prestamos_material', () => impl.crearPrestamo(datos)),
  crearIncidencia: (datos) => mutar('Nueva incidencia', 'incidencias', () => impl.crearIncidencia(datos)),
  guardarSeguimiento: (s) => medir('Guardar seguimiento', () => impl.guardarSeguimiento(s)),
  cerrarIncidencia: (id, causa, accion, validacion) => medir('Cerrar incidencia', () => impl.cerrarIncidencia(id, causa, accion, validacion)),
  actualizarSiniestroIncidencia: (id, datos) => mutar('Actualizar siniestro', 'incidencias', () => impl.actualizarSiniestroIncidencia(id, datos)),
  vincularIncidencias: (actualizaciones) => mutar('Vincular incidencias', 'incidencias', () => impl.vincularIncidencias(actualizaciones)),
  guardarFotoUnidad: (id, dataUrl) => medir('Guardar foto', () => impl.guardarFotoUnidad(id, dataUrl)),
  exportarTablas: (...a) => medir('Respaldo', () => impl.exportarTablas(...a)),
  importarCSV: (tabla, texto) => medir('Importar CSV', () => impl.importarCSV(tabla, texto)),
  importarCarga: (tabla, texto) => medir('Cargar CSV', () => impl.importarCarga(tabla, texto)),
  ultimoRespaldo: (...a) => medir('Último respaldo', () => impl.ultimoRespaldo(...a)),
  registrarRespaldo: (...a) => medir('Registrar respaldo', () => impl.registrarRespaldo(...a))
};

export const modoDemo = !supabaseConfigurado;

export type Rol = 'coordinador' | 'gerencia';
export type Semaforo = 'verde' | 'amarillo' | 'rojo';
export type EstatusIncidencia = 'abierta' | 'cerrada' | 'cancelada';

export interface Perfil {
  id: string;
  nombre: string;
  rol: Rol;
  region: string;
  activo: boolean;
}

export interface Operador {
  id: string;
  nombre: string;
  unidad: string;
  semaforo: Semaforo;
  puntaje: number;
  incidenciasMes: number;
  ultimaIncidencia: string;
  abiertas: number;
  material: string;
  telefono: string;
  contacto: string;
  parentesco: string;
  base: string;
}

export interface Unidad {
  id_eco: string;
  proveedor: string;
  marca: string;
  modelo: string;
  n_serie: string;
  n_motor: string;
  placas: string;
  poliza: string;
  vigencia: string;
  ae: string;
  servidor_gps: string;
  estatus: string;
  foto: string;
}

export interface Incidencia {
  id: string;
  id_externo: string;
  id_operador: string;
  operador: string;
  unidad: string;
  fecha: string;
  tipo: string;
  corredor: string;
  region: string;
  lat: number;
  lng: number;
  estatus: EstatusIncidencia;
  causa_raiz: string;
  accion_correctiva: string;
  validacion_supervisor: string;
  no_empleado?: string;
  hora?: string;
  remolque_1?: string;
  remolque_2?: string;
  ubicacion?: string;
  coordenadas?: string;
  tipo_contacto?: string;
  contesto?: string;
  quien_detecta?: string;
  comentarios?: string;
  no_siniestro?: string;
  ajustador?: string;
  responsabilidad?: string;
  genera_costo?: string;
  creado_por?: string;
}

export interface Seguimiento {
  id: string;
  id_incidencia: string;
  fecha_hora: string;
  coordinador: string;
  canal: string;
  contesto: boolean;
  version_operador: string;
  paso_protocolo: string;
  cumple: boolean;
  validacion: 'coincide' | 'no_coincide' | 'no_verificable';
  siguiente_paso: string;
  responsable: string;
  fecha_limite: string;
  creado_por: string;
  creado_en: string;
}

export type NuevoSeguimiento = Omit<Seguimiento, 'id' | 'creado_por' | 'creado_en'>;

export interface Camara {
  id: string;
  id_eco: string;
  operador: string;
  semanas: string[];
  porcentaje: number;
}

export interface EventoVelocidad {
  id: string;
  id_operador: string;
  operador: string;
  unidad: string;
  region: string;
  fecha: string;
  tipo: string;
  velocidad_max: number;
  lat: number;
  lng: number;
}

export interface ParametroProveedor {
  codigo: string;
  descripcion: string;
  formula: string;
  fuente: string;
  meta: number;
  peso: number;
  resultado: number;
  region?: string;
  resultado_anterior?: number;
}

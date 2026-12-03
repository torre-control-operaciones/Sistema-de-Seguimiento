'use client';

import { useEffect, useMemo, useState } from 'react';
import DashboardFilters, { type FiltrosDash } from './DashboardFilters';
import BotonCargaCSV from './BotonCargaCSV';
import FiltrosIncidenciasUI, { type FiltrosIncidencias } from './FiltrosIncidencias';
import { BarList, GeoBubbles, MonthlyCompare, PieChart, WeekHourHeat } from './charts';
import MapaCalor, { type PuntoMapa } from './MapaCalor';
import { coordDeUbicacion } from '@/lib/geo';
import { DATOS_CAMBIADOS, dataService, ESTADOS_CAMARA, SEMANAS_CAMARA } from '@/lib/dataService';
import type { Camara, EventoVelocidad, Incidencia, ParametroProveedor } from '@/lib/types';

function enPeriodo(fecha: string, periodo: FiltrosDash['periodo']) {
  const dias = periodo === '30' ? 30 : periodo === '90' ? 90 : 365;
  return new Date(fecha).getTime() >= Date.now() - dias * 86400000;
}

const PALABRAS_CRITICAS = ['robo', 'volcadura', 'percance'];
const OPERADORES_IGNORADOS = new Set(['', '-', '—', 'nd', 'n/d', 'n/a', 'estacionado', 'sin operador', 'sin dato']);

// Etiquetas exactas que se muestran en Dashboard · Incidencias.
const TIPOS_INCIDENCIA = [
  'Percance', 'Robo consumado', 'Robo parcial', 'Robo Frustrado',
  'Cristalazo', 'Volcadura', 'Vandalismo'
];

// Tipos que se muestran en Dashboard · Incidencias (coincidencia exacta, sin acentos).
const TIPOS_VISIBLES = new Set([
  'percance',
  'robo consumado',
  'robo parcial',
  'robo frustrado',
  'cristalazo',
  'volcadura',
  'vandalismo'
]);

function normalizaTipo(tipo: string) {
  const t = (tipo || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
  // El CSV real trae "Robo" sin especificar: se contabiliza como "Robo parcial".
  return t === 'robo' ? 'robo parcial' : t;
}

function tipoCanonico(tipo: string) {
  const t = normalizaTipo(tipo);
  return TIPOS_INCIDENCIA.find((x) => normalizaTipo(x) === t) || (tipo || '').trim() || 'Incidencia';
}

function tipoParaMostrar(tipo: string) {
  return tipoCanonico(tipo);
}

function tipoVisible(tipo: string) {
  return TIPOS_VISIBLES.has(normalizaTipo(tipo));
}

function esCritica(tipo: string) {
  const t = (tipo || '').toLowerCase();
  return PALABRAS_CRITICAS.some((p) => t.includes(p));
}

function operadorValido(nombre: string) {
  return !OPERADORES_IGNORADOS.has((nombre || '').trim().toLowerCase());
}

function corredorDe(i: Incidencia) {
  return (i.corredor || i.ubicacion || '').trim();
}

function enFiltroIncidencia(fecha: string, f: FiltrosIncidencias) {
  const t = new Date(fecha).getTime();
  if (Number.isNaN(t)) return false;
  if (f.periodo === 'personalizado') {
    if (f.desde && t < new Date(f.desde + 'T00:00:00').getTime()) return false;
    if (f.hasta && t > new Date(f.hasta + 'T23:59:59').getTime()) return false;
    return true;
  }
  const dias = f.periodo === '30' ? 30 : f.periodo === '90' ? 90 : 365;
  return t >= Date.now() - dias * 86400000;
}

export function DashboardIncidencias() {
  const [datos, setDatos] = useState<Incidencia[]>([]);
  const [f, setF] = useState<FiltrosIncidencias>({
    periodo: '365', corredor: 'Todos', tipo: 'Todas', desde: '', hasta: ''
  });

  useEffect(() => {
    let vivo = true;
    const cargar = () => {
      dataService.getIncidencias().then((d) => { if (vivo) setDatos([...d]); });
    };
    cargar();
    window.addEventListener(DATOS_CAMBIADOS, cargar);
    return () => {
      vivo = false;
      window.removeEventListener(DATOS_CAMBIADOS, cargar);
    };
  }, []);

  const corredoresFiltro = useMemo(() => {
    const m = new Map<string, string>();
    datos.filter((i) => tipoVisible(i.tipo)).forEach((i) => {
      const c = corredorDe(i);
      if (c && !m.has(c.toLowerCase())) m.set(c.toLowerCase(), c);
    });
    return Array.from(m.values()).sort((a, b) => a.localeCompare(b));
  }, [datos]);

  // base = historial filtrado por corredor y tipo; rows = además por periodo/fechas.
  const base = useMemo(() => datos.filter((i) =>
    tipoVisible(i.tipo)
    && (f.corredor === 'Todos' || corredorDe(i) === f.corredor)
    && (f.tipo === 'Todas' || tipoCanonico(i.tipo) === f.tipo)
  ), [datos, f.corredor, f.tipo]);
  const rows = useMemo(() => base.filter((i) => enFiltroIncidencia(i.fecha, f)), [base, f]);

  const abiertas = rows.filter((i) => i.estatus === 'abierta').length;
  const criticas = rows.filter((i) => esCritica(i.tipo)).length;

  // Tarjeta "Incidencias por tipo": mismas 7 etiquetas, con "Robo" dentro de "Robo parcial".
  const porTipo = TIPOS_INCIDENCIA.map((label) => ({
    label,
    value: rows.filter((i) => tipoCanonico(i.tipo) === label).length
  }));

  // Comparativo anual: 2025 = 30 jun 2025–29 jun 2026; 2026 = 30 jun 2026–29 jun 2027.
  const meses = useMemo(() => {
    const inicioA = Date.UTC(2025, 5, 30);
    const finA = Date.UTC(2026, 5, 30);
    const inicioB = Date.UTC(2026, 5, 30);
    const finB = Date.UTC(2027, 5, 30);
    const enRango = (fecha: string, desde: number, hasta: number) => {
      const t = new Date(fecha).getTime();
      return t >= desde && t < hasta;
    };
    return Array.from({ length: 12 }, (_, k) => {
      const inicioMesA = Date.UTC(2025, 6 + k, 1);
      const finMesA = Date.UTC(2025, 7 + k, 1);
      const inicioMesB = Date.UTC(2026, 6 + k, 1);
      const finMesB = Date.UTC(2026, 7 + k, 1);
      return {
        mes: new Date(inicioMesA).toLocaleString('es-MX', { month: 'short', timeZone: 'UTC' }),
        a: datos.filter((i) => enRango(i.fecha, inicioMesA, finMesA) && enRango(i.fecha, inicioA, finA)).length,
        b: datos.filter((i) => enRango(i.fecha, inicioMesB, finMesB) && enRango(i.fecha, inicioB, finB)).length
      };
    });
  }, [datos]);

  const barrasCorredores = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((i) => {
      if (!esCritica(i.tipo)) return;
      const clave = corredorDe(i);
      if (!clave) return;
      m.set(clave, (m.get(clave) ?? 0) + 1);
    });
    return Array.from(m, ([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
      .slice(0, 10);
  }, [rows]);

  // Top 10 por total histórico (sin duplicar por mayúsculas/espacios).
  const top = useMemo(() => {
    const m = new Map<string, { label: string; value: number }>();
    base.forEach((i) => {
      const nombre = (i.operador || '').trim();
      if (!operadorValido(nombre)) return;
      const clave = nombre.toLowerCase();
      const actual = m.get(clave);
      if (actual) actual.value += 1;
      else m.set(clave, { label: nombre, value: 1 });
    });
    return Array.from(m.values())
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
      .slice(0, 10);
  }, [base]);

  // Puntos del mapa: coordenada real si existe; si no, la deducida de UBICACION.
  const puntos = useMemo<PuntoMapa[]>(() => {
    const lista: PuntoMapa[] = [];
    rows.forEach((i) => {
      const lat = Number(i.lat);
      const lng = Number(i.lng);
      const base = {
        tipo: tipoParaMostrar(i.tipo),
        ubicacion: i.ubicacion || '',
        fecha: i.fecha ? i.fecha.slice(0, 10) : '',
        hora: i.hora || '',
        operador: i.operador || ''
      };
      if (Number.isFinite(lat) && Number.isFinite(lng)
        && lat >= 14 && lat <= 33 && lng >= -118 && lng <= -86) {
        lista.push({ ...base, lat, lng, aprox: false });
        return;
      }
      const c = coordDeUbicacion(i.ubicacion || '');
      if (c) lista.push({ ...base, lat: c[0], lng: c[1], aprox: true });
    });
    return lista;
  }, [rows]);

  return (
    <>
      <BotonCargaCSV tabla="imp_incidencias" etiqueta="Subir CSV de incidencias" />
      <FiltrosIncidenciasUI
        value={f}
        onChange={setF}
        corredores={corredoresFiltro}
        tipos={TIPOS_INCIDENCIA}
      />
      <div className="kpis">
        <div className="kpi"><small>Incidencias en periodo</small><b>{rows.length}</b></div>
        <div className="kpi warn"><small>Abiertas</small><b>{abiertas}</b></div>
        <div className="kpi danger"><small>Críticas</small><b>{criticas}</b></div>
      </div>

      <div className="dash-two">
        <div className="card"><h3>Incidencias por tipo</h3><BarList items={porTipo} /></div>
        <div className="card"><h3>Comparativo anual por mes</h3>
          <MonthlyCompare data={meses} />
          <small style={{ color: 'var(--muted)' }}>Azul 2025 · dorado 2026</small>
        </div>
      </div>

      <div className="dash-map-grid" style={{ marginTop: 12 }}>
        <div className="card"><h3>Mapa de calor geográfico</h3>
          <MapaCalor puntos={puntos} /></div>
        <div className="card"><h3>Incidencias críticas por corredor</h3>
          <BarList items={barrasCorredores} tono="red" /></div>
      </div>

      <div className="dash-two" style={{ marginTop: 12 }}>
        <div className="card"><h3>Día de la semana por bloque horario</h3>
          <WeekHourHeat datos={rows.map((i) => ({ fecha: i.fecha, hora: i.hora }))} /></div>
        <div className="card"><h3>10 operadores con más incidencias</h3>
          <BarList items={top} tono="gold" /></div>
      </div>
    </>
  );
}

export function DashboardCamaras() {
  const [datos, setDatos] = useState<Camara[]>([]);
  const [f, setF] = useState<FiltrosDash>({ periodo: '365', region: 'Todas', comparativo: false });

  useEffect(() => {
    let vivo = true;
    dataService.getCamaras().then((d) => { if (vivo) setDatos(d); });
    return () => { vivo = false; };
  }, []);

  const visibles = datos;
  const dist = Array.from(new Set(visibles.map((c) => c.porcentaje)))
    .sort((a, b) => a - b)
    .map((n) => ({ label: n + '%', value: visibles.filter((c) => c.porcentaje === n).length }));
  const todasLasSemanas = SEMANAS_CAMARA.map((c) => c.replace('visibilidad_s', 'S'));
  const cantidad = f.periodo === '30' ? 3 : f.periodo === '90' ? 6 : todasLasSemanas.length;
  const semanasVisibles = todasLasSemanas.slice(todasLasSemanas.length - cantidad);
  const indiceInicio = todasLasSemanas.length - semanasVisibles.length;
  const conteo = semanasVisibles.map((s, k) => {
    const estados = visibles.map((c) => c.semanas[indiceInicio + k]);
    const destapada = estados.filter((e) => e === ESTADOS_CAMARA.positivo).length;
    const parcial = estados.filter((e) => e === ESTADOS_CAMARA.parcial).length;
    const obstruida = estados.filter((e) => e === ESTADOS_CAMARA.negativo).length;
    return { mes: s, destapada, parcial, obstruida, otros: estados.length - destapada - parcial - obstruida };
  });
  const cien = visibles.filter((c) => c.porcentaje === 100);
  const conObstruccion = visibles.filter((c) =>
    c.semanas.slice(indiceInicio).some((s) => s === ESTADOS_CAMARA.negativo)
  ).length;
  const reincidentes = visibles.map((c) => ({
    label: c.id_eco + ' · ' + c.operador,
    value: c.semanas.slice(indiceInicio).filter((s) => s === ESTADOS_CAMARA.negativo).length
  })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value).slice(0, 10);

  return (
    <>
      <BotonCargaCSV tabla="imp_camaras" etiqueta="Subir CSV de cámaras" />
      <DashboardFilters value={f} onChange={setF} ocultarRegion />
      <div className="kpis">
        <div className="kpi"><small>Unidades con cámara</small><b>{visibles.length}</b></div>
        <div className="kpi"><small>Con 100% de visibilidad</small><b>{cien.length}</b></div>
        <div className="kpi warn"><small>Con semanas obstruidas</small><b>{conObstruccion}</b></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 12 }}>
        <div className="card"><h3>Unidades por nivel de % de visibilidad</h3>
          <PieChart items={dist} titulo="Unidades por nivel de % de visibilidad" /></div>
        <div className="card"><h3>Estatus de visibilidad por semana</h3>
          <div style={{ display: 'grid', gap: 8 }}>
            {conteo.map((s) => {
              const total = Math.max(1, s.destapada + s.parcial + s.obstruida + s.otros);
              return (
                <div key={s.mes}>
                  <small style={{ color: 'var(--muted)' }}>{s.mes}</small>
                  <div style={{ display: 'flex', height: 14, borderRadius: 'var(--r-sm)', overflow: 'hidden', background: 'var(--soft)' }}>
                    <span style={{ width: (s.destapada / total) * 100 + '%', background: 'var(--ok)' }} title={'Destapada ' + s.destapada} />
                    <span style={{ width: (s.parcial / total) * 100 + '%', background: 'var(--gold)' }} title={'Parcial ' + s.parcial} />
                    <span style={{ width: (s.obstruida / total) * 100 + '%', background: 'var(--red)' }} title={'Obstruida ' + s.obstruida} />
                    <span style={{ width: (s.otros / total) * 100 + '%', background: '#C3C9DE' }} title={'Sin cálculo ' + s.otros} />
                  </div>
                </div>
              );
            })}
          </div>
          <small style={{ color: 'var(--muted)' }}>Verde destapada · dorado parcial · rojo obstruida · gris sin cálculo (revisión / taller / sin dato)</small>
        </div>
        <div className="card"><h3>Operadores con 100% de visibilidad</h3><BarList items={cien.map((c) => ({ label: c.operador, value: c.porcentaje }))} /></div>
        <div className="card"><h3>Operadores que más reinciden</h3><BarList items={reincidentes} tono="red" />
          <small style={{ color: 'var(--muted)' }}>Top 10 · número de semanas obstruidas</small></div>
      </div>
    </>
  );
}

export function DashboardVelocidad() {
  const [datos, setDatos] = useState<EventoVelocidad[]>([]);
  const [f, setF] = useState<FiltrosDash>({ periodo: '365', region: 'Todas', comparativo: false });
  useEffect(() => {
    let vivo = true;
    dataService.getVelocidades().then((d) => { if (vivo) setDatos(d); });
    return () => { vivo = false; };
  }, []);
  const rows = datos.filter((v) =>
    enPeriodo(v.fecha, f.periodo) && (f.region === 'Todas' || v.region === f.region)
  );
  const reinciden = Array.from(new Set(rows.map((v) => v.operador))).map((o) => ({
    label: o as string, value: rows.filter((v) => v.operador === o).length
  })).sort((a, b) => b.value - a.value).slice(0, 10);
  const maximas = [...rows].sort((a, b) => b.velocidad_max - a.velocidad_max).slice(0, 10).map((v) => ({
    label: v.operador + ' · ' + v.unidad, value: v.velocidad_max
  }));
  const tipos = Array.from(new Set(rows.map((v) => v.tipo))).map((t) => ({
    label: t as string, value: rows.filter((v) => v.tipo === t).length
  }));

  return (
    <>
      <BotonCargaCSV tabla="eventos_velocidad" etiqueta="Subir CSV de velocidades" />
      <DashboardFilters value={f} onChange={setF} />
      <div className="kpis">
        <div className="kpi"><small>Eventos reportados</small><b>{rows.length}</b></div>
        <div className="kpi danger"><small>Velocidad máxima</small><b>{Math.max(0, ...rows.map((r) => r.velocidad_max))}</b></div>
        <div className="kpi warn"><small>Operadores con eventos</small><b>{reinciden.length}</b></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 12 }}>
        <div className="card"><h3>10 operadores que más reinciden</h3><BarList items={reinciden} tono="red" /></div>
        <div className="card"><h3>10 velocidades máximas reportadas</h3><BarList items={maximas} tono="gold" /></div>
        <div className="card"><h3>Total de veces por tipo de velocidad</h3><BarList items={tipos} /></div>
        <div className="card"><h3>Mapa de calor geográfico</h3>
          <GeoBubbles puntos={rows.map((v) => ({ lat: v.lat, lng: v.lng, label: v.tipo + ' · ' + v.operador, valor: v.velocidad_max }))} /></div>
        <div className="card"><h3>Día por bloque horario</h3><WeekHourHeat datos={rows.map((v) => ({ fecha: v.fecha }))} /></div>
      </div>
    </>
  );
}

export function DashboardEstadias() {
  return (
    <>
      <BotonCargaCSV tabla="imp_estadias" etiqueta="Subir CSV de estadías" />
      <DashboardFilters value={{ periodo: '30', region: 'Todas', comparativo: false }} onChange={() => undefined} />
      <div className="empty" style={{ textAlign: 'left' }}>
        <b>Dashboard Estadías · en proceso de implementación</b>
        <p style={{ marginTop: 10 }}>Espacios reservados. Faltan estos datos del proveedor:</p>
        <ul style={{ margin: '10px 0 0 18px', lineHeight: 1.8 }}>
          <li>Hora de llegada y salida de patios y clientes.</li>
          <li>Tiempo de espera en descarga y en caseta.</li>
          <li>Estadía por corredor, cliente y operador.</li>
          <li>Motivo de la estadía (tráfico, descarga, taller, clima).</li>
          <li>Registro de entradas/salidas con ID de externo único.</li>
        </ul>
      </div>
      <div className="kpis" style={{ marginTop: 14 }}>
        <div className="kpi"><small>Espacio 1</small><b>—</b></div>
        <div className="kpi"><small>Espacio 2</small><b>—</b></div>
        <div className="kpi"><small>Espacio 3</small><b>—</b></div>
      </div>
    </>
  );
}

export function DashboardProveedor() {
  const [params, setParams] = useState<ParametroProveedor[]>([]);
  const [f, setF] = useState<FiltrosDash>({ periodo: '30', region: 'Todas', comparativo: true });

  useEffect(() => {
    let vivo = true;
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (f.periodo === '90' ? 2 : f.periodo === '365' ? 11 : 0));
    dataService
      .getParametrosProveedor(d.toISOString().slice(0, 10) + '-01', f.region, f.comparativo)
      .then((datos) => { if (vivo) setParams(datos); });
    return () => { vivo = false; };
  }, [f.periodo, f.region, f.comparativo]);

  const puntos = (p: ParametroProveedor, valor = p.resultado) =>
    Math.round(Math.min(1, Math.max(0, valor / (p.meta || 1))) * p.peso * 10) / 10;
  const total = params.reduce((s, p) => s + puntos(p), 0);
  const anterior = params.reduce((s, p) => s + puntos(p, p.resultado_anterior || 0), 0);

  function actualizar(codigo: string, campo: 'meta' | 'peso', valor: number) {
    setParams((prev) => prev.map((p) => p.codigo === codigo ? { ...p, [campo]: valor } : p));
  }

  return (
    <>
      <DashboardFilters value={f} onChange={setF} />
      <div className="kpis">
        <div className={'kpi' + (total >= 80 ? '' : ' warn')}><small>Calificación del mes</small><b>{total.toFixed(1)}</b></div>
        <div className="kpi"><small>Meta</small><b>80</b></div>
        {f.comparativo && <div className="kpi"><small>Periodo anterior</small><b>{anterior.toFixed(1)}</b></div>}
        <div className="kpi"><small>Parámetros</small><b>{params.length}</b></div>
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr>
            <th>Parámetro</th><th>Fórmula</th><th>Fuente</th><th>Meta</th><th>Resultado</th>
            {f.comparativo && <th>Anterior</th>}<th>Peso</th><th>Puntos</th>
          </tr></thead>
          <tbody>{params.map((p) => (
            <tr key={p.codigo}>
              <td>{p.descripcion}</td><td>{p.formula}</td><td>{p.fuente}</td>
              <td><input type="number" className="field" style={{ width: 80, height: 32 }} value={p.meta}
                onChange={(e) => actualizar(p.codigo, 'meta', Number(e.target.value))} /></td>
              <td>{p.resultado}</td>
              {f.comparativo && <td>{p.resultado_anterior ?? '—'}</td>}
              <td><input type="number" className="field" style={{ width: 70, height: 32 }} value={p.peso}
                onChange={(e) => actualizar(p.codigo, 'peso', Number(e.target.value))} /></td>
              <td><b>{puntos(p)}</b></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <small style={{ display: 'block', marginTop: 8, color: 'var(--muted)' }}>
        Metas y pesos editables en demostración; en producción se guardan con usuario activo.
      </small>
    </>
  );
}

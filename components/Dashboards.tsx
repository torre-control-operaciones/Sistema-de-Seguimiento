'use client';

import { useEffect, useMemo, useState } from 'react';
import DashboardFilters, { type FiltrosDash } from './DashboardFilters';
import { BarList, GeoBubbles, MonthlyCompare, PieChart, WeekHourHeat } from './charts';
import { coordDeUbicacion } from '@/lib/geo';
import { dataService, ESTADOS_CAMARA, SEMANAS_CAMARA } from '@/lib/dataService';
import type { Camara, EventoVelocidad, Incidencia, ParametroProveedor } from '@/lib/types';

function enPeriodo(fecha: string, periodo: FiltrosDash['periodo']) {
  const dias = periodo === '30' ? 30 : periodo === '90' ? 90 : 365;
  return new Date(fecha).getTime() >= Date.now() - dias * 86400000;
}

const PALABRAS_CRITICAS = ['robo', 'volcadura', 'percance'];
const OPERADORES_IGNORADOS = new Set(['', '-', '—', 'nd', 'n/d', 'n/a', 'estacionado', 'sin operador', 'sin dato']);

function esCritica(tipo: string) {
  const t = (tipo || '').toLowerCase();
  return PALABRAS_CRITICAS.some((p) => t.includes(p));
}

function enRango(fecha: string, inicio: Date, fin: Date) {
  const t = new Date(fecha).getTime();
  return Number.isFinite(t) && t >= inicio.getTime() && t <= fin.getTime();
}

// Comparativo anual: "2025" = 30 jun 2025 - 29 jun 2026; "2026" = 30 jun 2026 - 29 jun 2027.
// Se usan componentes UTC porque la importación guarda fecha+hora tal como vienen en el archivo.
const PERIODO_2025 = { inicio: new Date(Date.UTC(2025, 5, 30)), fin: new Date(Date.UTC(2026, 5, 29, 23, 59, 59, 999)) };
const PERIODO_2026 = { inicio: new Date(Date.UTC(2026, 5, 30)), fin: new Date(Date.UTC(2027, 5, 29, 23, 59, 59, 999)) };

function operadorValido(nombre: string) {
  return !OPERADORES_IGNORADOS.has((nombre || '').trim().toLowerCase());
}

export function DashboardIncidencias() {
  const [datos, setDatos] = useState<Incidencia[]>([]);
  const [f, setF] = useState<FiltrosDash>({ periodo: '365', region: 'Todas', comparativo: true });

  useEffect(() => {
    let vivo = true;
    dataService.getIncidencias().then((d) => { if (vivo) setDatos(d); });
    return () => { vivo = false; };
  }, []);

  // base = todo el historial (respetando región); rows = además filtrado por periodo.
  const base = useMemo(
    () => datos.filter((i) => f.region === 'Todas' || i.region === f.region),
    [datos, f.region]
  );
  const rows = useMemo(() => base.filter((i) => enPeriodo(i.fecha, f.periodo)), [base, f.periodo]);

  const porTipo = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((i) => {
      const tipo = (i.tipo || '').trim() || 'Sin tipo';
      m.set(tipo, (m.get(tipo) ?? 0) + 1);
    });
    return Array.from(m, ([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
      .slice(0, 10);
  }, [rows]);

  const abiertas = rows.filter((i) => i.estatus === 'abierta').length;
  const criticas = rows.filter((i) => esCritica(i.tipo)).length;

  const corredores = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((i) => {
      if (!esCritica(i.tipo)) return;
      const clave = (i.corredor || i.ubicacion || '').trim();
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

  const meses = useMemo(() => {
    const del2025 = base.filter((i) => enRango(i.fecha, PERIODO_2025.inicio, PERIODO_2025.fin));
    const del2026 = base.filter((i) => enRango(i.fecha, PERIODO_2026.inicio, PERIODO_2026.fin));
    const cuenta = (lista: Incidencia[], mes: number) =>
      lista.reduce((s, i) => s + (new Date(i.fecha).getUTCMonth() === mes ? 1 : 0), 0);
    return Array.from({ length: 12 }, (_, k) => {
      const mes = (6 + k) % 12; // jul -> jun
      return {
        mes: new Date(2026, mes, 1).toLocaleString('es-MX', { month: 'short' }),
        a: cuenta(del2025, mes),
        b: cuenta(del2026, mes)
      };
    });
  }, [base]);

  // Puntos del mapa: primero lat/lng reales; si faltan, se usa UBICACION
  // con el catálogo aproximado de lib/geo.ts.
  const puntosGeo = useMemo(() => {
    const puntos: { lat: number; lng: number; label: string; valor: number; aprox?: boolean }[] = [];
    rows.forEach((i) => {
      const lat = Number(i.lat);
      const lng = Number(i.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)
        && lat >= 14 && lat <= 33 && lng >= -118 && lng <= -86) {
        puntos.push({
          lat, lng, valor: 1,
          label: `${i.tipo} · ${i.ubicacion || i.operador || 'Sin ubicación'}`
        });
        return;
      }
      const c = coordDeUbicacion(i.ubicacion || '');
      if (c) {
        puntos.push({
          lat: c[0], lng: c[1], valor: 1, aprox: true,
          label: `${i.tipo} · ${i.ubicacion}`
        });
      }
    });
    return puntos;
  }, [rows]);

  return (
    <>
      <DashboardFilters value={f} onChange={setF} />
      <div className="kpis">
        <div className="kpi"><small>Incidencias en periodo</small><b>{rows.length}</b></div>
        <div className="kpi warn"><small>Abiertas</small><b>{abiertas}</b></div>
        <div className="kpi danger"><small>Críticas</small><b>{criticas}</b></div>
      </div>
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))' }}>
        {porTipo.map((t) => <div className="kpi" key={t.label}><small>{t.label}</small><b>{t.value}</b></div>)}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 12 }}>
        <div className="card"><h3>Incidencias por tipo</h3><BarList items={porTipo} /></div>
        <div className="card"><h3>Comparativo anual por mes</h3>
          {f.comparativo
            ? <><MonthlyCompare data={meses} /><small style={{ color: 'var(--muted)' }}>Azul 2025 (30 jun 2025 – 29 jun 2026) · dorado 2026 (30 jun 2026 – 29 jun 2027)</small></>
            : <div className="empty">Comparativo desactivado. Actívalo con el filtro «Comparativo anual».</div>}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))', gap: 12, marginTop: 12, alignItems: 'start' }}>
        <div className="card"><h3>Mapa de calor geográfico</h3>
          <GeoBubbles puntos={puntosGeo} /></div>
        <div className="card"><h3>Incidencias críticas por corredor</h3>
          <BarList items={corredores} tono="red" /></div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3>Día de la semana por bloque horario</h3>
        <WeekHourHeat datos={rows.map((i) => ({ fecha: i.fecha, hora: i.hora }))} />
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <h3>10 operadores con más incidencias</h3>
        <BarList items={top} tono="gold" />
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

'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from './Icons';
import { dataService } from '@/lib/dataService';
import type { Operador, Semaforo } from '@/lib/types';

type Orden = 'nombre' | 'incidencias' | 'abiertas' | 'puntaje';

function badgeSem(s: Semaforo) {
  const cls = s === 'rojo' ? 'badge r' : s === 'amarillo' ? 'badge a' : 'badge g';
  const icon = s === 'rojo' ? '●' : s === 'amarillo' ? '●' : '●';
  return <span className={cls}>{icon} {s[0].toUpperCase() + s.slice(1)}</span>;
}

export default function BitacorasView({ onOpen }: { onOpen: (id: string, abrirForm?: boolean) => void }) {
  const [rows, setRows] = useState<Operador[]>([]);
  const [q, setQ] = useState('');
  const [periodo, setPeriodo] = useState<'30' | '90' | '365'>('30');
  const [sem, setSem] = useState<Semaforo | 'todos'>('todos');
  const [soloAbiertas, setSoloAbiertas] = useState(false);
  const [orden, setOrden] = useState<Orden>('incidencias');

  useEffect(() => {
    let vivo = true;
    dataService.getOperadores().then((d) => { if (vivo) setRows(d); });
    return () => { vivo = false; };
  }, []);

  const filtradas = useMemo(() => {
    const texto = q.trim().toLowerCase();
    const factor = periodo === '30' ? 1 : periodo === '90' ? 3 : 12;
    const out = rows.filter((r) => {
      if (texto && ![r.nombre, r.id, r.unidad].some((v) => v.toLowerCase().includes(texto))) return false;
      if (sem !== 'todos' && r.semaforo !== sem) return false;
      if (soloAbiertas && r.abiertas === 0) return false;
      return true;
    }).map((r) => ({ ...r, incidenciasMes: Math.min(9, r.incidenciasMes * factor) }));
    out.sort((a, b) => {
      if (orden === 'nombre') return a.nombre.localeCompare(b.nombre);
      if (orden === 'abiertas') return b.abiertas - a.abiertas;
      if (orden === 'puntaje') return a.puntaje - b.puntaje;
      return b.incidenciasMes - a.incidenciasMes;
    });
    return out;
  }, [rows, q, periodo, sem, soloAbiertas, orden]);

  const activos = rows.length;
  const conAbiertas = rows.filter((r) => r.abiertas > 0).length;
  const vencidos = rows.filter((r) => r.material === '1 vencido').length;
  const rojo = rows.filter((r) => r.semaforo === 'rojo').length;

  return (
    <>
      <div className="kpis">
        <div className="kpi"><small>Operadores activos</small><b>{activos}</b></div>
        <div className="kpi"><small>Con incidencias abiertas</small><b>{conAbiertas}</b></div>
        <div className="kpi warn"><small>Seguimientos vencidos</small><b>{vencidos}</b></div>
        <div className="kpi danger"><small>Operadores en rojo</small><b>{rojo}</b></div>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
        <label className="field" style={{ flex: 1, minWidth: 200 }}>
          <Icon name="i-search" />
          <input placeholder="Buscar operador, ID o unidad" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <span className={'chip' + (periodo === '30' ? ' on' : '')} onClick={() => setPeriodo('30')}>30 días</span>
        <span className={'chip' + (periodo === '90' ? ' on' : '')} onClick={() => setPeriodo('90')}>90 días</span>
        <span className={'chip' + (periodo === '365' ? ' on' : '')} onClick={() => setPeriodo('365')}>12 meses</span>
        <span className={'chip' + (sem === 'todos' ? ' on' : '')} onClick={() => setSem('todos')}>Todos</span>
        <span className={'chip' + (sem === 'rojo' ? ' on' : '')} onClick={() => setSem('rojo')}>Rojo</span>
        <span className={'chip' + (sem === 'amarillo' ? ' on' : '')} onClick={() => setSem('amarillo')}>Amarillo</span>
        <span className={'chip' + (sem === 'verde' ? ' on' : '')} onClick={() => setSem('verde')}>Verde</span>
        <span className={'chip' + (soloAbiertas ? ' on' : '')} onClick={() => setSoloAbiertas(!soloAbiertas)}>Solo con abiertas</span>
        <label className="field" style={{ minWidth: 170 }}>
          Orden
          <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}
            style={{ border: 'none', background: 'none', outline: 'none', flex: 1 }}>
            <option value="incidencias">Incidencias</option>
            <option value="abiertas">Abiertas</option>
            <option value="puntaje">Puntaje</option>
            <option value="nombre">Nombre</option>
          </select>
        </label>
        <button className="btn primary" onClick={() => onOpen(rows[0]?.id || '', true)}>
          <Icon name="i-plus" />Nuevo seguimiento
        </button>
      </div>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Operador</th><th>ID</th><th>Unidad</th><th>Inc. mes</th>
              <th>Última incidencia</th><th>Abiertas</th><th>Material</th><th>Semáforo</th>
            </tr>
          </thead>
          <tbody>
            {filtradas.map((r) => (
              <tr key={r.id} onClick={() => onOpen(r.id)}>
                <td>{r.nombre}</td>
                <td>{r.id}</td>
                <td>{r.unidad}</td>
                <td>{r.incidenciasMes}</td>
                <td>{r.ultimaIncidencia}</td>
                <td>
                  {r.abiertas > 0
                    ? <span className={r.abiertas > 1 ? 'badge r' : 'badge a'}>{r.abiertas} abierta{r.abiertas > 1 ? 's' : ''}</span>
                    : '0'}
                </td>
                <td>
                  {r.material === 'Al corriente'
                    ? 'Al corriente'
                    : <span className="badge r">{r.material}</span>}
                </td>
                <td>{badgeSem(r.semaforo)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtradas.length === 0 && <div className="empty">No hay operadores con estos filtros.</div>}
      </div>
    </>
  );
}

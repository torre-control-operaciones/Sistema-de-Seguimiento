'use client';

import type { CSSProperties } from 'react';

export type BarItem = { label: string; value: number };

export function BarList({ items, tono = 'accent' }: { items: BarItem[]; tono?: 'accent' | 'gold' | 'red' }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  const color = tono === 'gold' ? 'var(--gold)' : tono === 'red' ? 'var(--red)' : 'var(--accent)';
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {items.map((i) => (
        <div key={i.label} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px,1fr) 3fr auto', gap: 10, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.label}</span>
          <span style={{ height: 10, borderRadius: 'var(--r-sm)', background: 'var(--soft)', overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: (i.value / max) * 100 + '%', background: color, borderRadius: 'var(--r-sm)' }} />
          </span>
          <b style={{ fontSize: 12, minWidth: 28, textAlign: 'right' }}>{i.value}</b>
        </div>
      ))}
      {items.length === 0 && <div className="empty">Sin datos en el periodo.</div>}
    </div>
  );
}

export function MonthlyCompare({ data }: { data: { mes: string; a: number; b: number }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 150, overflowX: 'auto' }}>
      {data.map((d) => (
        <div key={d.mes} style={{ minWidth: 34, textAlign: 'center' }} title={`${d.mes}: ${d.a} / ${d.b}`}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 2, height: 120 }}>
            <span style={{ width: 12, height: Math.max(2, (d.a / max) * 120), background: 'var(--accent)', borderRadius: 'var(--r-sm) var(--r-sm) 0 0' }} />
            <span style={{ width: 12, height: Math.max(2, (d.b / max) * 120), background: 'var(--gold)', borderRadius: 'var(--r-sm) var(--r-sm) 0 0' }} />
          </div>
          <small style={{ fontSize: 10, color: 'var(--muted)' }}>{d.mes}</small>
        </div>
      ))}
    </div>
  );
}

export type GeoPoint = { lat: number; lng: number; label: string; valor?: number };

export function GeoBubbles({ puntos }: { puntos: GeoPoint[] }) {
  const max = Math.max(1, ...puntos.map((p) => p.valor || 1));
  const fondo: CSSProperties = {
    position: 'relative',
    height: 220,
    borderRadius: 'var(--r-lg)',
    border: '1px solid var(--line)',
    background:
      'repeating-linear-gradient(0deg, transparent 0 43px, var(--line) 43px 44px),' +
      'repeating-linear-gradient(90deg, transparent 0 63px, var(--line) 63px 64px), var(--soft)',
    overflow: 'hidden'
  };
  return (
    <div style={fondo}>
      {puntos.slice(0, 120).map((p, i) => {
        const left = Math.min(96, Math.max(2, ((p.lng + 100.3) / 1.4) * 100));
        const top = Math.min(96, Math.max(2, ((20.2 - p.lat) / 1.2) * 100));
        const size = 8 + ((p.valor || 1) / max) * 16;
        return (
          <span key={i} title={p.label}
            style={{
              position: 'absolute', left: left + '%', top: top + '%',
              width: size, height: size, borderRadius: '50%',
              background: 'var(--accent)', opacity: 0.25 + ((p.valor || 1) / max) * 0.5,
              transform: 'translate(-50%,-50%)', border: '1px solid var(--panel)'
            }} />
        );
      })}
      {puntos.length === 0 && <div className="empty" style={{ border: 'none' }}>Sin ubicaciones en el periodo.</div>}
      <small style={{ position: 'absolute', left: 10, bottom: 8, fontSize: 10, color: 'var(--muted)' }}>
        Mapa esquemático · burbujas por lat/lng
      </small>
    </div>
  );
}

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const BLOQUES = ['0-3', '3-6', '6-9', '9-12', '12-15', '15-18', '18-21', '21-24'];

export function WeekHourHeat({ fechas }: { fechas: string[] }) {
  const m = Array.from({ length: DIAS.length }, () => Array(BLOQUES.length).fill(0));
  fechas.forEach((f) => {
    const d = new Date(f);
    const dia = (d.getDay() + 6) % 7;
    const bloque = Math.min(7, Math.floor(d.getHours() / 3));
    m[dia][bloque] += 1;
  });
  const max = Math.max(1, ...m.flat());
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '42px repeat(8, minmax(44px,1fr))', gap: 3, minWidth: 430 }}>
        <span />
        {BLOQUES.map((b) => <small key={b} style={{ fontSize: 10, color: 'var(--muted)', textAlign: 'center' }}>{b}</small>)}
        {DIAS.map((dia, r) => (
          <div key={dia} style={{ display: 'contents' }}>
            <small style={{ fontSize: 11, color: 'var(--muted)', alignSelf: 'center' }}>{dia}</small>
            {m[r].map((v, c) => (
              <span key={c} title={`${dia} ${BLOQUES[c]}: ${v}`}
                style={{
                  height: 26, borderRadius: 'var(--r-sm)', background: 'var(--accent)',
                  opacity: v === 0 ? 0.06 : 0.15 + (v / max) * 0.8,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, color: 'var(--navy)'
                }}>
                {v || ''}
              </span>
            ))}
          </div>
        ))}
      </div>
      <small style={{ fontSize: 10, color: 'var(--muted)' }}>Más oscuro = más incidencias</small>
    </div>
  );
}

'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Icon } from './Icons';
import { dataService } from '@/lib/dataService';
import type { Incidencia, Operador, Rol, Seguimiento } from '@/lib/types';

const TIPOS_SCORECARD = [
  'Cám. tapada', 'Parada no autorizada', 'Desvío', 'Contesta %', 'Percance',
  'Robo consumado', 'Robo parcial', 'Cristalazo', 'Volcadura', 'Vandalismo'
];

export default function Ficha360View({ id, rol, coordinador, abrirFormInicial = false }: {
  id: string; rol: Rol; coordinador: string; abrirFormInicial?: boolean
}) {
  const [op, setOp] = useState<Operador | null>(null);
  const [incidencias, setIncidencias] = useState<Incidencia[]>([]);
  const [seguimientos, setSeguimientos] = useState<Seguimiento[]>([]);
  const [abrirForm, setAbrirForm] = useState(abrirFormInicial);
  const [cerrarId, setCerrarId] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({
    canal: 'Llamada', contesto: true, version: '', paso: '1. Contacto inicial', cumple: true,
    validacion: 'coincide' as Seguimiento['validacion'], siguiente: '', responsable: '', limite: ''
  });
  const [cierre, setCierre] = useState({ causa: '', accion: '', validacion: '' });

  useEffect(() => { setAbrirForm(abrirFormInicial); }, [abrirFormInicial]);

  useEffect(() => {
    let vivo = true;
    Promise.all([
      dataService.getOperadores(),
      dataService.getIncidencias(),
      dataService.getSeguimientos()
    ]).then(([ops, incs, segs]) => {
      if (!vivo) return;
      const elegido = ops.find((o) => o.id === id) || ops[0] || null;
      const idReal = elegido?.id || id;
      setOp(elegido);
      setIncidencias(incs.filter((i) => i.id_operador === idReal));
      setSeguimientos(segs.filter((s) => incs.some((i) => i.id === s.id_incidencia && i.id_operador === idReal)));
    });
    return () => { vivo = false; };
  }, [id]);

  const score = useMemo(() => {
    const desde = Date.now() - 90 * 86400000;
    const rec = incidencias.filter((i) => new Date(i.fecha).getTime() >= desde);
    const conteo: Record<string, number> = {};
    TIPOS_SCORECARD.forEach((t) => { conteo[t] = 0; });
    rec.forEach((i) => { if (conteo[i.tipo] !== undefined) conteo[i.tipo] += 1; });
    conteo['Contesta %'] = rec.length ? Math.round((seguimientos.filter((s) => s.contesto).length / rec.length) * 100) : 0;
    return conteo;
  }, [incidencias, seguimientos]);

  if (!op) return <div className="empty">Cargando ficha del operador…</div>;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!form.version.trim()) { setMsg('La versión del operador es obligatoria.'); return; }
    const abierta = incidencias.find((i) => i.estatus === 'abierta');
    if (!abierta) { setMsg('No hay incidencia abierta para asociar el seguimiento.'); return; }
    try {
      await dataService.guardarSeguimiento({
        id_incidencia: abierta.id,
        fecha_hora: new Date().toISOString(),
        coordinador,
        canal: form.canal,
        contesto: form.contesto,
        version_operador: form.version,
        paso_protocolo: form.paso,
        cumple: form.cumple,
        validacion: form.validacion,
        siguiente_paso: form.siguiente,
        responsable: form.responsable,
        fecha_limite: form.limite ? new Date(form.limite).toISOString() : new Date().toISOString()
      });
      const segs = await dataService.getSeguimientos();
      setSeguimientos(segs.filter((s) => incidencias.some((i) => i.id === s.id_incidencia)));
      setAbrirForm(false);
      setForm({ ...form, version: '', siguiente: '', responsable: '', limite: '' });
      setMsg('Seguimiento agregado. Los registros no se editan ni se borran.');
    } catch (error) {
      setMsg(error instanceof Error ? error.message : 'No se pudo guardar.');
    }
  }

  async function cerrar() {
    if (!cierre.causa.trim() || !cierre.accion.trim() || !cierre.validacion.trim()) {
      setMsg('Para cerrar se requieren causa raíz, acción correctiva y validación del coordinador.');
      return;
    }
    await dataService.cerrarIncidencia(cerrarId, cierre.causa, cierre.accion, cierre.validacion);
    setCerrarId('');
    setMsg('Incidencia cerrada con validación del coordinador.');
  }

  return (
    <>
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h3 style={{ fontSize: 18, color: 'var(--navy)' }}>{op.nombre}</h3>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>ID {op.id} · Unidad actual {op.unidad}</div>
          </div>
          <span className={op.semaforo === 'rojo' ? 'badge r' : op.semaforo === 'amarillo' ? 'badge a' : 'badge g'}>
            ● Semáforo {op.semaforo} · {op.puntaje} pts
          </span>
          <button className="btn ghost" onClick={() => window.alert('Llamar al operador: ' + op.telefono)}>
            <Icon name="i-user" />Llamar
          </button>
          <button className="btn primary" onClick={() => setAbrirForm(!abrirForm)}>
            <Icon name="i-plus" />Nuevo seguimiento
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10, marginTop: 14 }}>
          <div className="kpi"><small>Teléfono</small><b style={{ fontSize: 16 }}>{op.telefono}</b></div>
          <div className="kpi"><small>Contacto de emergencia</small><b style={{ fontSize: 16 }}>{op.contacto}</b></div>
          <div className="kpi"><small>Parentesco</small><b style={{ fontSize: 16 }}>{op.parentesco}</b></div>
          <div className="kpi"><small>Base</small><b style={{ fontSize: 16 }}>{op.base}</b></div>
          <div className="kpi"><small>Incidencias mes</small><b>{op.incidenciasMes}</b></div>
          <div className="kpi"><small>Incidencias 90 días</small><b>{score.total_90 || incidencias.length}</b></div>
        </div>
      </div>

      {abrirForm && (
        <form className="card" style={{ marginBottom: 14 }} onSubmit={guardar}>
          <h3>Nuevo seguimiento (solo se agrega)</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
            <label className="field"><select value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value })}>
              <option>Llamada</option><option>Whatsapp</option></select></label>
            <label className="field"><input type="checkbox" checked={form.contesto}
              onChange={(e) => setForm({ ...form, contesto: e.target.checked })} /> ¿Contestó?</label>
            <label className="field"><input value={form.paso} onChange={(e) => setForm({ ...form, paso: e.target.value })} /></label>
            <label className="field"><input type="checkbox" checked={form.cumple}
              onChange={(e) => setForm({ ...form, cumple: e.target.checked })} /> ¿Cumple protocolo?</label>
            <label className="field"><select value={form.validacion}
              onChange={(e) => setForm({ ...form, validacion: e.target.value as Seguimiento['validacion'] })}>
              <option value="coincide">Coincide</option>
              <option value="no_coincide">No coincide</option>
              <option value="no_verificable">No verificable</option></select></label>
            <label className="field"><input type="date" value={form.limite}
              onChange={(e) => setForm({ ...form, limite: e.target.value })} /></label>
            <label className="field" style={{ gridColumn: '1/-1' }}><input placeholder="Versión textual del operador"
              value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} /></label>
            <label className="field" style={{ gridColumn: '1/-1' }}><input placeholder="Siguiente paso y responsable"
              value={form.siguiente} onChange={(e) => setForm({ ...form, siguiente: e.target.value })} /></label>
          </div>
          <div style={{ marginTop: 10, display: 'flex', gap: 10, alignItems: 'center' }}>
            <button className="btn primary" type="submit">Guardar seguimiento</button>
            <small style={{ color: 'var(--muted)' }}>{msg}</small>
          </div>
        </form>
      )}

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Scorecard de 90 días</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8 }}>
          {TIPOS_SCORECARD.map((t) => (
            <div key={t} className="kpi"><small>{t}</small><b>{score[t]}</b></div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Préstamo de material</h3>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>Material</th><th>Entrega</th><th>Compromiso</th><th>Devolución</th><th>Estatus</th></tr></thead>
          <tbody><tr><td>Manivela</td><td>15/10/2026</td><td>20/11/2026</td><td>20/11/2026</td>
            <td><span className={op.material === 'Al corriente' ? 'badge g' : 'badge r'}>{op.material}</span></td></tr></tbody>
        </table></div>
      </div>

      <div className="card">
        <h3>Bitácora y línea de tiempo (más reciente arriba)</h3>
        {seguimientos.length === 0 && <div className="empty">Sin seguimientos registrados.</div>}
        <div style={{ display: 'grid', gap: 10 }}>
          {[...seguimientos].reverse().map((s) => {
            const inc = incidencias.find((i) => i.id === s.id_incidencia);
            return (
              <div key={s.id} style={{ borderLeft: '3px solid var(--accent)', paddingLeft: 12 }}>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {new Date(s.fecha_hora).toLocaleString('es-MX')} · {s.coordinador} · {s.canal}
                </div>
                <div>“{s.version_operador}”</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {s.paso_protocolo} · ¿Contestó? {s.contesto ? 'Sí' : 'No'} · Cumple {s.cumple ? 'Sí' : 'No'} · Validación: {s.validacion}
                </div>
                {inc && inc.estatus === 'abierta' && (
                  <div style={{ marginTop: 8 }}>
                    <button className="btn ghost" onClick={() => setCerrarId(inc.id)}>Cerrar incidencia</button>
                    {cerrarId === inc.id && (
                      <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                        <label className="field"><input placeholder="Causa raíz" value={cierre.causa}
                          onChange={(e) => setCierre({ ...cierre, causa: e.target.value })} /></label>
                        <label className="field"><input placeholder="Acción correctiva" value={cierre.accion}
                          onChange={(e) => setCierre({ ...cierre, accion: e.target.value })} /></label>
                        <label className="field"><input placeholder="Validación del coordinador" value={cierre.validacion}
                          onChange={(e) => setCierre({ ...cierre, validacion: e.target.value })} /></label>
                        <button className="btn primary" onClick={cerrar}>Confirmar cierre</button>
                        <small style={{ color: 'var(--muted)' }}>{msg}</small>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

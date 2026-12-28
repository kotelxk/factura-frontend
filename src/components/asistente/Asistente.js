import React, { useEffect, useRef, useState } from 'react';
import { FiMessageSquare, FiX, FiArrowUp, FiRotateCcw, FiArrowUpRight, FiFileText, FiUsers, FiCheckCircle, FiAlertTriangle, FiList } from 'react-icons/fi';
import { provinciasDemo, responder, claveProvincia } from './responder';
import { ASISTENTE_REAL, consultarContextoAsistente, consultarAsistente, tieneSesionAsistente, iniciarSesionAsistente } from '../../services/asistenteApi';
import './asistente.css';

export default function Asistente({ rol, provinciaAsignada, usuario, abiertoInicial = false }) {
  const [abierto, abrir] = useState(abiertoInicial);
  const [mensajes, cambiar] = useState([]);
  const [borrador, escribir] = useState('');
  const [actual, seleccionar] = useState('');
  const [contexto, setContexto] = useState(null);
  const [reconectar, setReconectar] = useState(false);
  const [claveSesion, setClaveSesion] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [actualizado, setActualizado] = useState('');
  const entrada = useRef(null);
  const boton = useRef(null);
  const historial = useRef(null);
  const datos = ASISTENTE_REAL ? (contexto?.provincias || []).map(provincia=>({provincia,facturas:[]})) : provinciasDemo(rol, provinciaAsignada);
  const rolConsulta = ASISTENTE_REAL ? contexto?.rol : rol;
  const puedeFiltrar = rolConsulta === 'ADMIN' || rolConsulta === 'REGIONAL';
  const alcance = actual ? datos.filter(d => d.provincia === actual) : datos;
  const facturas = alcance.flatMap(d => d.facturas);
  const pendientes = ASISTENTE_REAL ? (contexto?.pendientes || []).filter(p=>!actual||p.provincia===actual).reduce((s,p)=>s+p.cantidad,0)
    : facturas.filter(f => f.estado.startsWith('Pendiente')).length;
  const ejemplo = facturas.find(f => f.estado === 'Pendiente de registro de pago') || facturas[0];

  useEffect(() => {
    if (abierto) {
      entrada.current?.focus({ preventScroll: true });
      if (historial.current) historial.current.scrollTop = historial.current.scrollHeight;
    }
  }, [abierto, mensajes]);

  useEffect(() => {
    if (!ASISTENTE_REAL || !abierto) return;
    let activo=true;
    setError('');
    if (!tieneSesionAsistente()) {setContexto(null);setReconectar(true);return;}
    setReconectar(false);
    consultarContextoAsistente().then(r=>{if(activo){setContexto(r);setActualizado(r.actualizadoEn);}})
      .catch(e=>{if(activo){setContexto(null);setError(e.message);if(e.status===401)setReconectar(true);}});
    return ()=>{activo=false;};
  },[abierto]);

  async function autenticar(e) {
    e.preventDefault();
    if (!usuario || !claveSesion || ocupado) return;
    setOcupado(true);setError('');
    try {
      await iniciarSesionAsistente(usuario,claveSesion);
      const r=await consultarContextoAsistente();
      setContexto(r);setActualizado(r.actualizadoEn);setReconectar(false);
      cambiar([]);seleccionar('');
    } catch(e) {setError(e.message);}
    finally {setClaveSesion('');setOcupado(false);}
  }

  async function enviar(valor) {
    const pregunta = valor.trim();
    if (!pregunta || ocupado) return;
    const referencia = [...mensajes].reverse().find(m => m.respuesta.referencia)?.respuesta.referencia;
    let respuesta;
    if (ASISTENTE_REAL) {
      setOcupado(true);
      setError('');
      try {
        const r=await consultarAsistente(pregunta,actual,referencia);
        respuesta=r.respuesta;setActualizado(r.actualizadoEn);
      } catch(e) {setError(e.message);if(e.status===401){setReconectar(true);setContexto(null);cambiar([]);}return;}
      finally {setOcupado(false);}
    } else respuesta = responder(pregunta, alcance, claveProvincia(actual), referencia);
    if (puedeFiltrar && respuesta.provincia) seleccionar(respuesta.provincia);
    cambiar(prev => [...prev, { pregunta, respuesta }].slice(-30));
    escribir('');
  }
  function limpiar() {
    cambiar([]);
    seleccionar('');
    escribir('');
  }
  function cerrar() {
    abrir(false);
    setClaveSesion('');
    requestAnimationFrame(() => boton.current?.focus());
  }
  const sugerencias = [
    [FiFileText, ASISTENTE_REAL ? 'Facturas pendientes de envío a firma' : '¿En qué estado está la factura ' + (ejemplo?.documento || '') + '?'],
    [FiList, '¿Qué trámites están pendientes?'],
    [FiUsers, '¿Quién ingresó las facturas?'],
    [FiCheckCircle, 'Resumen de facturas']
  ];
  if (!abierto) return <button type="button" ref={boton} className="sc-abrir" aria-label="Abrir asistente SICOBA" onClick={() => abrir(true)}>
    <FiMessageSquare size={25} />
  </button>;
  return (
    <section className="sc-chat" aria-label="Asistente SICOBA" onKeyDown={e => {
      if (e.key === 'Escape') { e.stopPropagation(); cerrar(); }
    }}>
      <header>
        <span className="sc-logo"><FiMessageSquare size={21}/></span>
        <div><strong>Asistente SICOBA</strong><small>{ASISTENTE_REAL ? 'Datos de SICOBA · Solo lectura' : 'Prototipo · Datos ficticios · Sin IA'}</small></div>
        <button type="button" aria-label="Nueva conversación" title="Nueva conversación" disabled={ocupado} onClick={limpiar}><FiRotateCcw/></button>
        <button type="button" aria-label="Cerrar asistente" onClick={cerrar}><FiX size={21}/></button>
      </header>
      {puedeFiltrar && (
        <label className="sc-filtro">
          Provincia
          <select disabled={ocupado} value={actual} onChange={e => { seleccionar(e.target.value); cambiar([]); }}>
            <option value="">Todas las provincias</option>
            {datos.map(d => <option key={d.provincia} value={d.provincia}>{d.provincia}</option>)}
          </select>
        </label>
      )}
      <div className="sc-contenido" ref={historial} role="log" aria-label="Conversación">
        {error && <div className="sc-alertas" role="alert">{error}</div>}
        {ASISTENTE_REAL && reconectar ? <div className="sc-reconexion">
          <h2>Conectar asistente</h2>
          <p>Confirma tu contraseña para acceder a los datos con los permisos de tu cuenta.</p>
          <form className="sc-autenticar" onSubmit={autenticar}>
            <label>Usuario <b>{usuario}</b></label>
            <input type="password" aria-label="Contraseña de SICOBA" autoComplete="current-password" value={claveSesion} onChange={e=>setClaveSesion(e.target.value)} placeholder="Contraseña" required/>
            <button type="submit" disabled={!claveSesion || ocupado}>{ocupado?'Conectando…':'Conectar'}</button>
          </form>
        </div> : ASISTENTE_REAL && !contexto ? <p>{error ? 'Cierra y vuelve a abrir el asistente para reintentar.' : 'Consultando datos de SICOBA…'}</p> : !datos.length ? <p>{ASISTENTE_REAL ? 'No hay provincias disponibles.' : 'No hay datos ficticios para tu provincia.'}</p> : !mensajes.length ? <>
          <h2>¿Qué quieres consultar?</h2>
          <p>{ASISTENTE_REAL ? (actualizado ? 'Datos consultados: ' + new Date(actualizado).toLocaleString('es-CL') : 'Datos de SICOBA') : 'Recepción · Septiembre a noviembre de 2026'}</p>
          {pendientes > 0 && <button type="button" className="sc-aviso"
            disabled={ocupado} onClick={() => enviar('Pendientes')}>
            <span><b>Trámites pendientes</b>
              {pendientes} facturas con etapas por completar</span>
            <FiArrowUpRight size={18}/>
          </button>}
          {sugerencias.map(([Icono, frase]) =>
            <button type="button" className="sc-opcion" key={frase} disabled={ocupado} onClick={() => enviar(frase)}>
              <Icono size={18}/><span>{frase}</span><FiArrowUpRight size={16}/>
            </button>)}
        </> : mensajes.map(({ pregunta, respuesta }, i) => <div key={i} className="sc-turno">
          <div className="sc-pregunta">{pregunta}</div>
          <div className="sc-respuesta">{respuesta.texto}
            {respuesta.estado && <div className={'sc-estado ' + (respuesta.estado === 'Pago registrado' ? 'sc-ok' : 'sc-atencion')}>{respuesta.estado}</div>}
            {respuesta.pasos && <ol className="sc-pasos">{respuesta.pasos.map(([nombre, hecho, usuario, fecha], j) =>
              <li key={nombre} className={hecho ? 'sc-hecho' : ''}>
                <span className="sc-paso-icono">{hecho ? <FiCheckCircle size={17}/> : <span>{j + 1}</span>}</span>
                <span><b>{nombre}</b><small>{hecho ? [usuario, fecha].filter(Boolean).join(' · ') : 'Sin fecha registrada'}</small></span>
              </li>)}</ol>}
            {respuesta.alertas?.length > 0 && <div className="sc-alertas"><FiAlertTriangle/><span>{respuesta.alertas.join('. ')}.</span></div>}
            {respuesta.totalFilas && <small>Mostrando {respuesta.filas.length} de {respuesta.totalFilas} resultados.</small>}
            {respuesta.filas && <dl>{respuesta.filas.map(([k,v], j) =>
              <div key={j}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          </div>
        </div>)}
      </div>
      {datos.length > 0 && <footer>
        <div className="sc-rapidas">
          <button type="button" disabled={ocupado} onClick={() => enviar('Facturas')}>Facturas</button>
          {['Pendientes','Resumen','Funcionarios','Clientes','Empresas','Inconsistencias'].map(t =>
            <button type="button" key={t} disabled={ocupado} onClick={() => enviar(t)}>{t}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); enviar(borrador); }}>
          <input ref={entrada} aria-label="Escribe tu consulta" placeholder="Pregunta o busca una factura…" maxLength={300}
            autoComplete="off" value={borrador} onChange={e => escribir(e.target.value)}/>
          <button type="submit" disabled={!borrador.trim() || ocupado} aria-label="Enviar consulta">{ocupado ? "…" : <FiArrowUp size={20}/>}</button>
        </form>
      </footer>}
    </section>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { FiMessageSquare, FiX, FiArrowUp, FiRotateCcw, FiArrowUpRight, FiCheckCircle, FiAlertTriangle } from 'react-icons/fi';
import { provinciasDemo, responder, claveProvincia } from './responder';
import { ASISTENTE_REAL, consultarContextoAsistente, consultarAsistente } from '../../services/asistenteApi';
import './asistente.css';
import { enlaceAccion, descargarCsv } from './acciones';

function ListaResultados({respuesta}) {
  const [limite,setLimite]=useState(6);
  const filas=respuesta.filas||[];
  if(!filas.length)return null;
  const total=respuesta.totalFilas||filas.length;
  return <>
    <dl>{filas.slice(0,limite).map(([k,v,accion],j)=><div key={j}>
      <dt>{ASISTENTE_REAL&&enlaceAccion(accion)?<a className="sc-enlace" href={enlaceAccion(accion)}>{k}</a>:k}</dt><dd>{v}</dd>
    </div>)}</dl>
    {total>6&&<span className="sc-resultados">Mostrando {Math.min(limite,filas.length)} de {total} resultados.</span>}
    {filas.length>limite&&<button type="button" className="sc-accion" onClick={()=>setLimite(n=>n+20)}>Ver más resultados</button>}
    {total>filas.length&&<span className="sc-resultados">Para descargar más resultados, solicita un informe de esta consulta.</span>}
    <button type="button" className="sc-accion" onClick={()=>respuesta.csv?descargarCsv(respuesta.csv.filas,respuesta.csv.columnas,'sicoba-informe-usuarios.csv'):descargarCsv(filas)}>{respuesta.exportar?'Descargar informe (CSV)':'Exportar '+filas.length+' resultados (CSV)'}</button>
  </>;
}

export default function Asistente({ rol, provinciaAsignada, usuario, onReiniciarSesion, abiertoInicial = false }) {
  const [abierto, abrir] = useState(abiertoInicial);
  const [mensajes, cambiar] = useState([]);
  const [borrador, escribir] = useState('');
  const [actual, seleccionar] = useState('');
  const [contexto, setContexto] = useState(null);
  const [reconectar, setReconectar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [actualizado, setActualizado] = useState('');
  const entrada = useRef(null);
  const boton = useRef(null);
  const historial = useRef(null);
  const permisosPrevios = useRef('');
  const datos = ASISTENTE_REAL ? (contexto?.provincias || []).map(provincia=>({provincia,facturas:[]})) : provinciasDemo(rol, provinciaAsignada);
  const rolConsulta = ASISTENTE_REAL ? contexto?.rol : rol;
  const puedeFiltrar = rolConsulta === 'ADMIN' || rolConsulta === 'REGIONAL';
  const alcance = actual ? datos.filter(d => d.provincia === actual) : datos;
  const facturas = alcance.flatMap(d => d.facturas);
  const pendientes = ASISTENTE_REAL ? (contexto?.pendientes || []).filter(p=>!actual||p.provincia===actual).reduce((s,p)=>s+p.cantidad,0)
    : facturas.filter(f => f.estado.startsWith('Pendiente')).length;
  const totalPendientes = ASISTENTE_REAL ? (contexto?.pendientes || []).reduce((s,p)=>s+p.cantidad,0) : pendientes;

  useEffect(() => {
    if (abierto) {
      entrada.current?.focus({ preventScroll: true });
      if (historial.current) historial.current.scrollTop = historial.current.scrollHeight;
    }
  }, [abierto, mensajes]);

  useEffect(() => {
    if (!ASISTENTE_REAL) return;
    let activo=true;
    setError('');
    setReconectar(false);
    const cargar=()=>consultarContextoAsistente().then(r=>{if(activo){
      if(usuario && r.usuario && r.usuario.toLowerCase().trim()!==usuario.toLowerCase().trim()){setContexto(null);setReconectar(true);cambiar([]);return;}
      const alcanceVerificado=JSON.stringify([r.usuario,r.rol,r.provincias]);
      if(permisosPrevios.current&&permisosPrevios.current!==alcanceVerificado){cambiar([]);seleccionar('');}
      permisosPrevios.current=alcanceVerificado;
      setContexto(r);setActualizado(r.actualizadoEn);setReconectar(false);setError('');
    }}).catch(e=>{if(activo){setContexto(null);setError(e.message);if(e.status===401){setReconectar(true);cambiar([]);}}});
    cargar();
    const periodicidad=setInterval(()=>{if(!document.hidden)cargar();},5*60_000);
    return ()=>{activo=false;clearInterval(periodicidad);};
  },[abierto,usuario]);

  async function enviar(valor, consultaForzada) {
    const pregunta = valor.trim();
    if (!pregunta || ocupado) return;
    const ultima=mensajes[mensajes.length-1]?.respuesta?.seguimientoConsulta;
    const afirmacion=/^(?:si|sí|dale|muestram(e|elas|elos)|verlas|verlos|ver resultados|ver ranking completo|si,? (?:muestra|ver|muestrame)(?: las| los| resultados)?)\s*[.!?]?$/i.test(pregunta);
    const consulta=consultaForzada||(afirmacion&&ultima?ultima.consulta:pregunta);
    const referencia = [...mensajes].reverse().find(m => m.respuesta.referencia)?.respuesta.referencia;
    let respuesta;
    if (ASISTENTE_REAL) {
      setOcupado(true);
      setError('');
      try {
        const turno=mensajes[mensajes.length-1]?.respuesta?.turno;
        const r=await consultarAsistente(consulta,actual,referencia,usuario,...(turno?[turno]:[]));
        respuesta=r.respuesta;setActualizado(r.actualizadoEn);
      } catch(e) {setError(e.message);if(e.status===401){setReconectar(true);setContexto(null);cambiar([]);}return;}
      finally {setOcupado(false);}
    } else respuesta = responder(consulta, alcance, claveProvincia(actual), referencia);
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
    requestAnimationFrame(() => boton.current?.focus());
  }
  if (!abierto) return <button type="button" ref={boton} className="sc-abrir" aria-label="Abrir asistente SICOBA" onClick={() => abrir(true)}>
    <FiMessageSquare size={25} />
    {ASISTENTE_REAL && contexto && totalPendientes>0 && <span className="sc-contador" title={totalPendientes+' facturas con etapas pendientes'}>{totalPendientes>99?'99+':totalPendientes}</span>}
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
          <h2>Sesión del asistente no disponible</h2>
          <p>Vuelve a iniciar sesión en SICOBA para habilitar el asistente con tu perfil.</p>
          <button type="button" className="sc-opcion" onClick={onReiniciarSesion}>Volver al inicio de sesión <FiArrowUpRight/></button>
        </div> : ASISTENTE_REAL && !contexto ? <p>{error ? 'Cierra y vuelve a abrir el asistente para reintentar.' : 'Consultando datos de SICOBA…'}</p> : !datos.length ? <p>{ASISTENTE_REAL ? 'No hay provincias disponibles.' : 'No hay datos ficticios para tu provincia.'}</p> : !mensajes.length ? <>
          <h2>¿Qué quieres consultar?</h2>
          <p>{ASISTENTE_REAL ? (actualizado ? 'Datos consultados: ' + new Date(actualizado).toLocaleString('es-CL') : 'Datos de SICOBA') : 'Recepción · Septiembre a noviembre de 2026'}</p>
          {pendientes > 0 && <button type="button" className="sc-aviso"
            disabled={ocupado} onClick={() => enviar('Pendientes')}>
            <span><b>Trámites pendientes</b>
              {pendientes} facturas con etapas por completar</span>
            <FiArrowUpRight size={18}/>
          </button>}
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
            {respuesta.filas&&<ListaResultados respuesta={respuesta}/>}
            {i===mensajes.length-1&&respuesta.seguimientoConsulta&&<button type="button" className="sc-seguimiento" disabled={ocupado} onClick={()=>enviar(respuesta.seguimientoConsulta.label,respuesta.seguimientoConsulta.consulta)}>{respuesta.seguimientoConsulta.label}<FiArrowUpRight size={14}/></button>}
            {respuesta.modo==='granite' && <p className="sc-nota">Interpretación con Granite · Cálculo de SICOBA</p>}
            {respuesta.nota && <p className="sc-nota">{respuesta.nota}</p>}
            {ASISTENTE_REAL && respuesta.acciones?.map((a,j)=>enlaceAccion(a) && <a key={j} className="sc-accion" href={enlaceAccion(a)}>{a.label} <FiArrowUpRight/></a>)}
          </div>
        </div>)}
      </div>
      {datos.length > 0 && <footer>
        <form onSubmit={e => { e.preventDefault(); enviar(borrador); }}>
          <input ref={entrada} aria-label="Escribe tu consulta" placeholder="Pregunta o busca una factura…" maxLength={300}
            autoComplete="off" value={borrador} onChange={e => escribir(e.target.value)}/>
          <button type="submit" disabled={!borrador.trim() || ocupado} aria-label="Enviar consulta">{ocupado ? "…" : <FiArrowUp size={20}/>}</button>
        </form>
      </footer>}
    </section>
  );
}

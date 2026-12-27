import React, { useEffect, useRef, useState } from 'react';
import { FiMessageSquare, FiX, FiArrowUp, FiRotateCcw, FiArrowUpRight, FiFileText, FiUsers, FiDollarSign, FiCalendar } from 'react-icons/fi';
import { provinciasDemo, responder, claveProvincia } from './responder';
import './asistente.css';

export default function Asistente({ rol, provinciaAsignada, abiertoInicial = false }) {
  const [abierto, abrir] = useState(abiertoInicial);
  const [mensajes, cambiar] = useState([]);
  const [borrador, escribir] = useState('');
  const [actual, seleccionar] = useState('');
  const entrada = useRef(null);
  const boton = useRef(null);
  const historial = useRef(null);
  const datos = provinciasDemo(rol, provinciaAsignada);
  const puedeFiltrar = rol === 'ADMIN' || rol === 'REGIONAL';
  const alcance = actual ? datos.filter(d => d.provincia === actual) : datos;
  const sinRegistro = alcance.flatMap(d => d.recepciones)
    .filter(r => r.periodoRecepcion === '2026-11' && r.estado === 'sin registros');

  useEffect(() => {
    if (abierto) {
      entrada.current?.focus({ preventScroll: true });
      if (historial.current) historial.current.scrollTop = historial.current.scrollHeight;
    }
  }, [abierto, mensajes]);

  function enviar(valor) {
    const pregunta = valor.trim();
    if (!pregunta) return;
    const respuesta = responder(pregunta, alcance, claveProvincia(actual));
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
  const sugerencias = [
    [FiCalendar, '¿Qué meses faltan?'],
    [FiFileText, 'Facturas pendientes de pago'],
    [FiUsers, '¿Quién ingresó las facturas?'],
    [FiDollarSign, '¿Cuánto se ha facturado este año?']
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
        <div><strong>Asistente SICOBA</strong><small>Prototipo · Datos ficticios · Sin IA</small></div>
        <button type="button" aria-label="Nueva conversación" title="Nueva conversación" onClick={limpiar}><FiRotateCcw/></button>
        <button type="button" aria-label="Cerrar asistente" onClick={cerrar}><FiX size={21}/></button>
      </header>
      {puedeFiltrar && (
        <label className="sc-filtro">
          Provincia
          <select value={actual} onChange={e => { seleccionar(e.target.value); cambiar([]); }}>
            <option value="">Todas las provincias</option>
            {datos.map(d => <option key={d.provincia} value={d.provincia}>{d.provincia}</option>)}
          </select>
        </label>
      )}
      <div className="sc-contenido" ref={historial} role="log" aria-label="Conversación">
        {!datos.length ? <p>No hay datos ficticios para tu provincia.</p> : !mensajes.length ? <>
          <h2>¿Qué quieres consultar?</h2>
          <p>Recepción · Septiembre a noviembre de 2026</p>
          {sinRegistro.length > 0 && <button type="button" className="sc-aviso"
            onClick={() => enviar('¿Qué empresas no tienen registros en noviembre?')}>
            <span><b>Revisar noviembre</b>
              {sinRegistro.length === 1 ? sinRegistro[0].empresa + ' sin registros de recepción' :
                sinRegistro.length + ' empresas sin registros de recepción'}</span>
            <FiArrowUpRight size={18}/>
          </button>}
          {sugerencias.map(([Icono, frase]) =>
            <button type="button" className="sc-opcion" key={frase} onClick={() => enviar(frase)}>
              <Icono size={18}/><span>{frase}</span><FiArrowUpRight size={16}/>
            </button>)}
        </> : mensajes.map(({ pregunta, respuesta }, i) => <div key={i} className="sc-turno">
          <div className="sc-pregunta">{pregunta}</div>
          <div className="sc-respuesta">{respuesta.texto}
            {respuesta.filas && <dl>{respuesta.filas.map(([k,v], j) =>
              <div key={j}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
          </div>
        </div>)}
      </div>
      {datos.length > 0 && <footer>
        <div className="sc-rapidas">
          <button type="button" onClick={() => enviar('Facturas')}>Facturas</button>
          {['Pendientes','Montos','Clientes','Empresas','Funcionarios','Meses sin registros','Noviembre 2026'].map(t =>
            <button type="button" key={t} onClick={() => enviar(t)}>{t}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); enviar(borrador); }}>
          <input ref={entrada} aria-label="Escribe tu consulta" placeholder="Pregunta o busca una factura…" maxLength={300}
            autoComplete="off" value={borrador} onChange={e => escribir(e.target.value)}/>
          <button type="submit" disabled={!borrador.trim()} aria-label="Enviar consulta"><FiArrowUp size={20}/></button>
        </form>
      </footer>}
    </section>
  );
}

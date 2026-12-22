import React, { useEffect, useRef, useState } from 'react';
import { FiMessageSquare, FiX, FiArrowUp, FiRotateCcw, FiArrowUpRight, FiFileText, FiUsers, FiBriefcase, FiCalendar } from 'react-icons/fi';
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
  const numero = alcance.flatMap(d => d.facturas)[0]?.documento;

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
    [FiFileText, '¿Cuántas facturas hay?'],
    [FiUsers, '¿Quién registró la factura ' + numero + '?'],
    [FiBriefcase, 'Ver empresas'],
    [FiCalendar, 'Registros de noviembre 2026']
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
        <div><strong>Asistente SICOBA</strong><small>Demo · Datos ficticios · Sin IA</small></div>
        <button type="button" aria-label="Nueva conversación" title="Nueva conversación" onClick={limpiar}><FiRotateCcw/></button>
        <button type="button" aria-label="Cerrar asistente" onClick={cerrar}><FiX size={21}/></button>
      </header>
      {puedeFiltrar && (
        <label className="sc-filtro">
          Provincia
          <select value={actual} onChange={e => seleccionar(e.target.value)}>
            <option value="">Todas las provincias</option>
            {datos.map(d => <option key={d.provincia} value={d.provincia}>{d.provincia}</option>)}
          </select>
        </label>
      )}
      <div className="sc-contenido" ref={historial} role="log" aria-label="Conversación">
        {!datos.length ? <p>No hay datos ficticios para tu provincia.</p> : !mensajes.length ? <>
          <h2>¿Qué quieres consultar?</h2>
          <p>Prueba una pregunta o escribe el número de una factura.</p>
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
          {['Montos','Clientes','Empresas','Funcionarios','Noviembre 2026'].map(t =>
            <button type="button" key={t} onClick={() => enviar(t)}>{t}</button>)}
        </div>
        <form onSubmit={e => { e.preventDefault(); enviar(borrador); }}>
          <input ref={entrada} aria-label="Escribe tu consulta" placeholder="Escribe tu consulta…" maxLength={300}
            autoComplete="off" value={borrador} onChange={e => escribir(e.target.value)}/>
          <button type="submit" disabled={!borrador.trim()} aria-label="Enviar consulta"><FiArrowUp size={20}/></button>
        </form>
      </footer>}
    </section>
  );
}

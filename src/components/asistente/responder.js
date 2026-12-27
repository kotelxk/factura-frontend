import datos from './demo.json';

const normalizar = valor => String(valor || '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const clp = n => '$' + n.toLocaleString('es-CL');

export function provinciasDemo(rol, asignada) {
  if (rol === 'ADMIN' || rol === 'REGIONAL') return datos;
  if (rol === 'PROVINCIAL') return datos.filter(d => normalizar(d.provincia) === normalizar(asignada));
  return [];
}

// Intenciones de demostración local. No se realizan solicitudes a servicios externos.
export function responder(pregunta, disponibles, anterior) {
  const texto = normalizar(pregunta).replace(/^¿/, '');
  const ayuda = { texto: 'Esta demo reconoce consultas simples. Prueba una sugerencia o busca una factura por su número.' };
  if (/\b(borra\w*|elimina\w*|actualiza\w*|modifica\w*|crea\w*|registra|agrega\w*)\b/.test(texto))
    return { texto: 'Solo puedo consultar datos. No se realizó ningún cambio.' };
  if (!disponibles.length) return { texto: 'No hay datos de prueba para tu provincia.' };
  const fin = texto.replace(/[?.!]+$/, '').replace(/^y /, '');
  const elegida = disponibles.find(g => fin === normalizar(g.provincia) ||
    fin.endsWith(' ' + normalizar(g.provincia)));
  const clave = elegida ? normalizar(elegida.provincia) : anterior;
  const grupos = clave ? disponibles.filter(g => normalizar(g.provincia) === clave) : disponibles;
  if (!grupos.length) return ayuda;
  const consulta = elegida ? fin.slice(0, -elegida.provincia.length).trim()
    .replace(/ (en|de|para|tiene|hay en)$/, '') : fin;
  const todas = grupos.length > 1;
  const lugar = todas ? 'todas las provincias de prueba' : grupos[0].provincia;
  const etiqueta = f => todas ? ' · ' + f.provincia : '';
  const facturas = grupos.flatMap(g => g.facturas);
  const resultado = (titulo, filas) => ({
    provincia: todas ? undefined : lugar, texto: titulo + ' · ' + lugar, filas
  });
  const saldo = f => Math.max(0, f.total - f.pagado);
  const numero = consulta.match(/^(?:(?:quien (?:registro|ingreso) (?:la )?|(?:busca|buscar|ver) (?:la )?)?(?:factura|cuenta|documento)\s*(?:n[°º]?|#)?\s*)?(\d+)$/);
  if (numero) {
    const f = facturas.find(x => x.documento === numero[1]);
    if (!f) return { texto: 'No encontré ese documento en los datos de prueba disponibles.' };
    return resultado('Factura ' + f.documento + ' · ' + f.empresa,
      [['Provincia', f.provincia], ['Cliente', f.cliente], ['Recepción', f.fechaRecepcion],
        ['Total', clp(f.total)], ['Saldo', clp(saldo(f))], ['Registrada por', f.registro]]);
  }
  if (/^(que provincias tienen meses sin registrar|meses sin registros?|que meses (faltan|estan sin registrar|no tienen registros|no se han registrado))$/.test(consulta)) {
    const filas = grupos.map(g => {
      const vacios = [...new Set(g.recepciones.map(r => r.periodoRecepcion))]
        .filter(p => g.recepciones.filter(r => r.periodoRecepcion === p).every(r => r.estado === 'sin registros'));
      return [g.provincia, vacios.map(mes).join(', ') || 'Ninguno'];
    });
    return resultado('Meses sin recepción de facturas (septiembre a noviembre de 2026)', filas);
  }
  const periodo = consulta.match(/^(?:registros de |que empresas no tienen registros en )?(septiembre|octubre|noviembre)(?: (?:de )?2026)?$/);
  if (periodo) {
    const filas = grupos.flatMap(g => g.recepciones).filter(r => mes(r.periodoRecepcion) === periodo[1] &&
      (!consulta.startsWith('que empresas') || r.estado === 'sin registros'));
    return resultado('Recepción en ' + periodo[1] + ' de 2026' + (filas.length ? '' : ' · Sin empresas pendientes'),
      filas.map(e => [e.empresa + etiqueta(e), e.estado]));
  }
  if (/^(?:(?:que|cuales son las|muestrame las) )?(?:(?:facturas|cuentas) (?:estan )?)?(?:pendientes(?: de pago)?|por pagar|sin pagar)$/.test(consulta)) {
    const pendientes = facturas.filter(f => saldo(f) > 0);
    return resultado('Saldo pendiente de pago: ' + clp(pendientes.reduce((s,f) => s + saldo(f), 0)),
      pendientes.map(f => ['N.º ' + f.documento + ' · ' + f.empresa + etiqueta(f), clp(saldo(f))]));
  }
  if (/^(cuantas (facturas|cuentas)( hay)?|facturas|cuentas|cuantas (facturas|cuentas) hay registradas|)$/.test(consulta) && (consulta || elegida))
    return resultado(facturas.length + (facturas.length === 1 ? ' factura registrada' : ' facturas registradas'),
      facturas.map(f => ['N.º ' + f.documento + ' · ' + f.empresa + etiqueta(f), clp(f.total)]));
  if (/^(montos|total|cuanto (suman|dinero representan|se ha pagado|queda por pagar|se ha facturado|se facturo)( (este ano|en 2026))?|ver montos|monto total)$/.test(consulta)) {
    const sumar = fn => clp(facturas.reduce((s,f) => s + fn(f), 0));
    return resultado('Facturas recibidas de septiembre a noviembre de 2026', [
      ['Total', sumar(f => f.total)], ['Pagado', sumar(f => f.pagado)], ['Pendiente', sumar(saldo)]]);
  }
  const empresas = grupos.flatMap(g => g.empresas);
  if (/^(empresas|que empresas hay|ver empresas)$/.test(consulta))
    return resultado('Empresas', empresas.map(e => [e.empresa + etiqueta(e), e.servicio]));
  const clientes = consulta.match(/^(?:que |ver )?clientes(?: hay)?(?: (?:de|pertenecen a|tiene) (?:la empresa )?(.+))?$/);
  if (clientes) {
    const lista = grupos.flatMap(g => g.clientes).filter(c => !clientes[1] || normalizar(c.empresa) === clientes[1]);
    if (!lista.length) return { texto: 'No encontré clientes de esa empresa en la selección.' };
    return resultado('Clientes', lista.map(c => [c.empresa + ' · ' + c.cliente + etiqueta(c), c.direccion]));
  }
  if (/^(quien las registro|quien (registro|ingreso) (las )?(facturas|cuentas|datos)|funcionarios|(?:que funcionarios|quienes) (?:han ingresado|ingresaron|registraron) (facturas|cuentas|datos))$/.test(consulta))
    return resultado('Registro de cuentas', facturas.map(f => ['Factura ' + f.documento + etiqueta(f), f.registro]));
  return ayuda;
}

const mes = periodo => ({ '2026-09': 'septiembre', '2026-10': 'octubre', '2026-11': 'noviembre' })[periodo];
export const claveProvincia = normalizar;

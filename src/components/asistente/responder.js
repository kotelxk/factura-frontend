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
  const numero = texto.match(/^(?:(?:quien (?:registro|ingreso) (?:la )?|(?:busca|buscar|ver) (?:la )?)?(?:factura|cuenta|documento)\s*(?:n[°º]?|#)?\s*)?(\d+)\??$/);
  if (numero) {
    const f = disponibles.flatMap(d => d.facturas).find(x => x.documento === numero[1]);
    if (!f) return { texto: 'No encontré ese documento en los datos de prueba disponibles.' };
    return { texto: 'Factura ' + f.documento + ' · ' + f.empresa,
      filas: [['Provincia', f.provincia], ['Cliente', f.cliente], ['Recepción', f.fechaRecepcion],
        ['Total', clp(f.total)], ['Registrada por', f.registro || 'Sin dato']] };
  }
  if (!disponibles.length) return { texto: 'No hay datos de prueba para tu provincia.' };
  const opciones = disponibles.map(d => normalizar(d.provincia));
  const fin = texto.replace(/[?.!]+$/, '').replace(/^¿/, '').replace(/^y /, '');
  const nombre = opciones.find(n => fin.endsWith(' ' + n) || fin === n);
  const elegida = nombre || anterior;
  const grupos = elegida ? disponibles.filter(item => normalizar(item.provincia) === elegida) : disponibles;
  if (!grupos.length) return ayuda;
  const todas = grupos.length > 1;
  const etiqueta = fila => todas ? ' · ' + fila.provincia : '';
  const d = {
    provincia: todas ? 'todas las provincias' : grupos[0].provincia,
    facturas: grupos.flatMap(g => g.facturas),
    clientes: grupos.flatMap(g => g.clientes),
    empresas: grupos.flatMap(g => g.empresas),
    noviembre: grupos.flatMap(g => g.noviembre)
  };
  const consulta = nombre ? fin.slice(0, -nombre.length).replace(/ (en|de|para|tiene|hay en) $/, '').trim() : fin;
  const salida = todas ? {} : { provincia: d.provincia };
  const sumar = campo => grupos.reduce((s, g) => s + g.montos[campo], 0);
  const cantidad = d.facturas.length;
  const total = sumar('total'), pagado = sumar('pagado'), pendiente = sumar('pendiente');
  if (/^(cuantas (facturas|cuentas)( hay)?|facturas|cuentas|cuantas (facturas|cuentas) hay registradas|)$/.test(consulta) && (consulta || nombre))
    return { ...salida, texto: (todas ? 'En total hay ' : d.provincia + ' tiene ') + cantidad + (cantidad === 1 ? ' factura registrada.' : ' facturas registradas.'),
      filas: d.facturas.map(f => ['N.º ' + f.documento + ' · ' + f.empresa + etiqueta(f), clp(f.total)]) };
  if (/^(montos|total|cuanto (suman|dinero representan|se ha pagado|queda por pagar)|ver montos|monto total)$/.test(consulta))
    return { ...salida, texto: 'Montos de ' + d.provincia, filas: [['Total', clp(total)], ['Pagado', clp(pagado)], ['Pendiente', clp(pendiente)]] };
  if (/^(empresas|que empresas hay|ver empresas)$/.test(consulta))
    return { ...salida, texto: 'Empresas en ' + d.provincia, filas: d.empresas.map(e => [e.empresa + etiqueta(e), e.servicio]) };
  if (/^(clientes|que clientes hay|ver clientes)$/.test(consulta))
    return { ...salida, texto: 'Clientes en ' + d.provincia, filas: d.clientes.map(c => [c.empresa + ' · ' + c.cliente + etiqueta(c), c.direccion]) };
  if (/^(noviembre 2026|registros de noviembre 2026|registros de noviembre de 2026)$/.test(consulta))
    return { ...salida, texto: (todas ? 'Todas las provincias' : d.provincia) + ' · Recepción en noviembre de 2026', filas: d.noviembre.map(e => [e.empresa + etiqueta(e), e.estado]) };
  if (/^(quien las registro|quien registro las facturas|funcionarios)$/.test(consulta))
    return { ...salida, texto: 'Registro de cuentas en ' + d.provincia, filas: d.facturas.map(f => ['Factura ' + f.documento + etiqueta(f), f.registro]) };
  return ayuda;
}

export const claveProvincia = normalizar;

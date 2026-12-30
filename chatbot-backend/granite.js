'use strict';
const {operaciones,dimensiones}=require('./plan');
const acciones = [...operaciones,'contar','listar','ranking','mayor_pago','antiguedad','resumen','informe_usuarios','aclarar'];
const etapas = ['todas','pagadas','pendientes','firma','envio_pago','registro_pago'];
const sistema = [
  'Clasifica una consulta de facturas chilenas. Devuelve exclusivamente un objeto JSON con accion y etapa. Solo cuando se solicite puedes añadir grupo o campo.',
  'accion: '+acciones.join(', ')+'. etapa: '+etapas.join(', ')+'.',
  'grupo opcional: provincia, empresa, usuario, cliente, mes o estado. campo opcional: total, pagado o registrado.',
  'distribucion agrupa cantidades. Para sumas, promedios, minimos y maximos indica campo. porcentaje requiere etapa.',
  'EMPRESA, USUARIO, CLIENTE, PROVINCIA y PERIODO son filtros ya aplicados. Nunca devuelvas valores de filtros.',
  'ranking = persona que más ingresó cuentas. mayor_pago = máximo monto pagado individual.',
  'Determina accion y etapa por separado. firma, envio_pago y registro_pago son trámites pendientes.',
  'Si piden identificar los documentos que llevan más tiempo esperando, usa antiguedad. En Chile "caleta de tiempo" significa mucho tiempo.',
  'Usa contar solo para cantidades explícitas (cuántas, número, total). "Qué facturas" pregunta cuáles, no cuántas.',
  'pagadas = ya tienen pago registrado. Sin restricción usa todas. Si es ambiguo o no hay acción válida usa aclarar.',
  'Ejemplo: quien ha metido mas cuentas de EMPRESA => {"accion":"ranking","etapa":"todas"}.',
  'cuantas faltan por registrar el pago => {"accion":"contar","etapa":"registro_pago"}.',
  'cuales llevan mas rato esperando firma => {"accion":"antiguedad","etapa":"firma"}.',
  'que cuentas esperan hace mucho que se registre su pago => {"accion":"antiguedad","etapa":"registro_pago"}.'
].join('\n');

function crearGranite(env=process.env, solicitar=fetch, reloj=Date.now) {
  if(env.SICOBA_IA !== 'granite') return null;
  const id=env.CLOUDFLARE_ACCOUNT_ID, token=env.CLOUDFLARE_API_TOKEN;
  if(!/^[a-f0-9]{32}$/i.test(id||'') || !token?.trim()) throw new Error('Falta configurar Workers AI.');
  const url='https://api.cloudflare.com/client/v4/accounts/'+id+'/ai/run/@cf/ibm-granite/granite-4.0-h-micro';
  let pausa=0;
  const cache=new Map();
  return async texto=>{
    const previo=cache.get(texto);
    if(previo&&previo.hasta>reloj())return {...previo.plan};
    if(reloj()<pausa) throw new Error('IA en pausa');
    const inicio=reloj();
    const r=await solicitar(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5500),
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify({messages:[{role:'system',content:sistema},{role:'user',content:texto}],
        temperature:0,max_tokens:80})});
    if(!r.ok){
      pausa=inicio+(r.status===429?60000:15000);
      throw new Error('IA no disponible');
    }
    const data=await r.json();
    if(!data || data.success===false || data.errors?.length){
      const codigo=data?.errors?.[0]?.code;
      throw Object.assign(new Error('Respuesta no válida'),{diagnostico:
        Number.isInteger(codigo)?'Error de Cloudflare '+codigo:'Cloudflare indicó un error.'});
    }
    const resultado=data.result??data;
    let plan=resultado.response??resultado.choices?.[0]?.message?.content??resultado;
    if(typeof plan==='string'){
      const limpio=plan.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
      plan=JSON.parse(limpio);
    }
    if(!plan || typeof plan!=='object' || !Object.hasOwn(plan,'accion')){
      const forma=x=>x==null?'vacío':Array.isArray(x)?'lista':typeof x;
      throw Object.assign(new Error('Respuesta no válida'),{diagnostico:
        'Formato inesperado. result='+forma(data.result)+', response='+forma(resultado.response)+
        ', choices='+forma(resultado.choices)+', tool_calls='+forma(resultado.tool_calls)});
    }
    if(!plan || Object.keys(plan).some(k=>!['accion','etapa','grupo','campo'].includes(k)) ||
       ('grupo' in plan&&!Object.hasOwn(dimensiones,plan.grupo))||
       ('campo' in plan&&!['total','pagado','registrado'].includes(plan.campo)) || !acciones.includes(plan.accion) || !etapas.includes(plan.etapa))
      throw new Error('Clasificación no válida');
    if(cache.size>=256)cache.delete(cache.keys().next().value);
    cache.set(texto,{plan:{...plan},hasta:inicio+300000});
    return plan;
  };
}
module.exports={crearGranite};

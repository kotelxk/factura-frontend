'use strict';
// Prueba opcional sin conexión a las planillas. Hace tres solicitudes de IA.
const {crearGranite}=require('./granite');
async function probar(){
  const token=process.env.CLOUDFLARE_API_TOKEN?.trim()||'';
  if(token.length<10||/\s/.test(token)){
    console.error('Token vacío, incompleto o con espacios. Vuelve a copiarlo. No se envió ninguna solicitud.');
    process.exitCode=1;return;
  }
  if(!/^[a-f0-9]{32}$/i.test(process.env.CLOUDFLARE_ACCOUNT_ID||'')){
    console.error('Falta el Account ID o su formato es incorrecto.');
    process.exitCode=1;return;
  }
  const ia=crearGranite({...process.env,CLOUDFLARE_API_TOKEN:token,SICOBA_IA:'granite'},async(url,opts)=>{
    const r=await fetch(url,{...opts,signal:AbortSignal.timeout(20000)});
    if(!r.ok){
      const data=await r.json().catch(()=>null);
      const codigo=data?.errors?.[0]?.code;
      console.error('Cloudflare HTTP',r.status,Number.isInteger(codigo)?'código '+codigo:'');
      throw new Error('HTTP');
    }
    return r;
  });
  const casos=[
    ['quien ha metido mas cuentas de EMPRESA','ranking','todas'],
    ['cuantas facturas estan pagadas en PROVINCIA','contar','pagadas'],
    ['que facturas llevan caleta de tiempo esperando que les registren el pago','antiguedad','registro_pago']
  ];
  for(const [texto,accion,etapa] of casos){
    const resultado=await ia(texto);
    const ok=resultado.accion===accion&&resultado.etapa===etapa;
    console.log(ok?'OK':'REVISAR',accion,etapa,'=>',resultado.accion,resultado.etapa);
    if(!ok)process.exitCode=1;
  }
}
probar().catch(e=>{
  if(e.message!=='HTTP')console.error(e.diagnostico || (e.name==='TimeoutError'?'Cloudflare tardó más de 20 segundos.':
    e instanceof SyntaxError?'La respuesta no era JSON válido.':
    ['Respuesta no válida','Clasificación no válida'].includes(e.message)?e.message:'Fallo de conexión con Workers AI. Revisa la red y la versión de Node.'));
  process.exitCode=1;
});

'use strict';
// Prueba opcional sin conexión a las planillas. Hace tres solicitudes de IA.
const {crearGranite}=require('./granite');
async function probar(){
  const ia=crearGranite({...process.env,SICOBA_IA:'granite'});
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
probar().catch(()=>{console.error('Revisa la configuración de Workers AI, el acceso al modelo y la cuota.');process.exitCode=1;});

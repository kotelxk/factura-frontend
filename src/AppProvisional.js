import React,{useEffect,useState} from 'react';
import {BrowserRouter as Router,Routes,Route,Navigate,useParams,useLocation,useNavigate} from 'react-router-dom';
import {Alert,Box,Button,Card,Container,CircularProgress,Typography} from '@mui/material';
import Navbar from './components/navbar';
import Login from './components/login';
import Bienvenida from './components/bienvenida';
import Asistente from './components/asistente/Asistente';
import {consultarContextoAsistente,cerrarSesionAsistente,consultarFichaAsistente} from './services/asistenteApi';

const campos=['Número de documento','Nombre de empresa','Número de cliente','Provincia','Ubicación','Mes de emisión','Fecha de recepción','Fecha de envío de firma','Fecha de envío de pago','Fecha de pago','Monto total','Monto pagado','Boleta PDF nombre'];
function FichaProvisional(){
  const {id}=useParams(),location=useLocation(),navigate=useNavigate();
  const [estado,setEstado]=useState({cargando:true});
  useEffect(()=>{
    let vigente=true;
    const q=new URLSearchParams(location.search);
    setEstado({cargando:true});
    if(q.get('origen')!=='asistente'){setEstado({error:'Abre una factura desde los resultados del asistente.'});return;}
    consultarFichaAsistente(q.get('documento')||id,q.get('empresa'),q.get('cliente'),q.get('provincia'))
      .then(r=>{if(vigente)setEstado({cuenta:r.cuenta});}).catch(e=>{if(vigente)setEstado({error:e.message});});
    return()=>{vigente=false;};
  },[id,location.search]);
  return <Container maxWidth="md" sx={{py:4}}>
    <Card sx={{p:3,borderRadius:3}}>
      <Typography variant="h5" color="primary" sx={{mb:2}}>Detalle de cuenta · Solo lectura</Typography>
      {estado.cargando?<CircularProgress/>:estado.error?<Alert severity="warning">{estado.error}</Alert>:<Box component="dl" sx={{m:0}}>
        {campos.map(k=><Box key={k} sx={{display:'flex',justifyContent:'space-between',gap:2,py:1,borderBottom:'1px solid var(--sicoba-borde)'}}>
          <Typography component="dt" variant="body2">{k}</Typography><Typography component="dd" variant="body2" sx={{m:0,fontWeight:600,textAlign:'right',overflowWrap:'anywhere'}}>{estado.cuenta?.[k]||'Sin dato'}</Typography>
        </Box>)}
      </Box>}
      <Typography color="text.secondary" variant="body2" sx={{mt:2}}>Los archivos y formularios de edición no se habilitan en el entorno provisional.</Typography>
      <Button sx={{mt:2}} onClick={()=>navigate(-1)}>Volver</Button>
    </Card>
  </Container>;
}
function ModuloNoDisponible(){
  const navigate=useNavigate();
  return <Container maxWidth="sm" sx={{mt:6}}><Alert severity="info">Este entorno provisional está habilitado para evaluar el asistente. Los módulos operativos de SICOBA siguen disponibles únicamente en producción.</Alert><Button sx={{mt:2}} onClick={()=>navigate('/bienvenida')}>Volver al inicio</Button></Container>;
}
export default function AppProvisional(){
  const [sesion,setSesion]=useState(null),[cargando,setCargando]=useState(true);
  useEffect(()=>{
    let activo=true;
    consultarContextoAsistente().then(r=>{if(activo)setSesion(r);}).catch(()=>{}).finally(()=>{if(activo)setCargando(false);});
    return()=>{activo=false;};
  },[]);
  const iniciar=s=>setSesion(s);
  const salir=()=>{setSesion(null);cerrarSesionAsistente();};
  if(cargando)return <Box sx={{minHeight:'100vh',display:'grid',placeItems:'center'}}><CircularProgress/></Box>;
  return <Router>
    {sesion&&<Navbar onLogout={salir} usuario={sesion.usuario} rol={sesion.rol} provinciaAsignada={sesion.provinciaAsignada}/>}
    {sesion&&<Alert severity="info" icon={false} sx={{borderRadius:0,py:0,justifyContent:'center'}}>Entorno provisional · Asistente de solo lectura</Alert>}
    <Routes>
      <Route path="/" element={sesion?<Navigate to="/bienvenida" replace/>:<Login onLogin={iniciar}/>}/>
      <Route path="/bienvenida" element={sesion?<Bienvenida nombre={sesion.usuario}/>:<Navigate to="/" replace/>}/>
      <Route path="/detalle-cuenta/:id" element={sesion?<FichaProvisional/>:<Navigate to="/" replace/>}/>
      <Route path="*" element={sesion?<ModuloNoDisponible/>:<Navigate to="/" replace/>}/>
    </Routes>
    {sesion&&<Asistente key={sesion.usuario} rol={sesion.rol} provinciaAsignada={sesion.provinciaAsignada} usuario={sesion.usuario} onReiniciarSesion={salir}/>}
  </Router>;
}

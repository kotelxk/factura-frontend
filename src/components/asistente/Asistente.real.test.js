import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Asistente from './Asistente';
import { consultarContextoAsistente, consultarAsistente } from '../../services/asistenteApi';
jest.mock('../../services/asistenteApi',()=>({
  ASISTENTE_REAL:true,
  consultarContextoAsistente:jest.fn(),
  consultarAsistente:jest.fn()
}));
beforeEach(()=>jest.resetAllMocks());
test('la interfaz reutiliza la sesión del backend sin solicitar contraseña',async()=>{
  consultarContextoAsistente.mockResolvedValue({usuario:'demo',rol:'PROVINCIAL',provinciaAsignada:'Petorca',provincias:['Petorca'],pendientes:[{provincia:'Petorca',cantidad:1}],actualizadoEn:'2026-12-27T00:00:00Z'});
  consultarAsistente.mockResolvedValue({respuesta:{texto:'Respuesta real simulada',filas:[['Factura 999','Pendiente de envío a firma']]},actualizadoEn:'2026-12-27T00:00:00Z'});
  render(<Asistente rol="ADMIN" usuario="demo" abiertoInicial />);
  await screen.findByText('Trámites pendientes');
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByLabelText(/contraseña/i)).toBeNull();
  fireEvent.click(screen.getByText('Trámites pendientes'));
  await screen.findByText('Factura 999');
  expect(consultarAsistente).toHaveBeenCalledWith('Pendientes','',undefined,'demo');
});
test('un error de conexión nunca muestra datos ficticios',async()=>{
  consultarContextoAsistente.mockRejectedValue(new Error('Fuente no disponible'));
  render(<Asistente rol="REGIONAL" abiertoInicial />);
  await screen.findByRole('alert');
  expect(screen.getByText('Fuente no disponible')).toBeTruthy();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(consultarAsistente).not.toHaveBeenCalled();
});
test('si la sesión expiró, dirige al login habitual sin pedir contraseña en el chat',async()=>{
  consultarContextoAsistente.mockRejectedValue(Object.assign(new Error('Sesión vencida'),{status:401}));
  const volver=jest.fn();
  render(<Asistente rol="REGIONAL" usuario="demo" abiertoInicial onReiniciarSesion={volver}/>);
  await screen.findByText('Sesión del asistente no disponible');
  expect(screen.queryByLabelText(/contraseña/i)).toBeNull();
  fireEvent.click(screen.getByText('Volver al inicio de sesión'));
  expect(volver).toHaveBeenCalled();
});


test('muestra recordatorio al entrar sin abrir el chat ni pedir otra contraseña',async()=>{
  consultarContextoAsistente.mockResolvedValue({usuario:'demo',rol:'PROVINCIAL',provincias:['Petorca'],pendientes:[{provincia:'Petorca',cantidad:12}]});
  render(<Asistente rol="PROVINCIAL" usuario="demo"/>);
  await screen.findByText('12');
  expect(screen.getByRole('button',{name:'Abrir asistente SICOBA'})).toBeTruthy();
  expect(consultarAsistente).not.toHaveBeenCalled();
});

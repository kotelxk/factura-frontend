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
test('la interfaz utiliza el alcance del backend y envía la pregunta sin datos ficticios',async()=>{
  consultarContextoAsistente.mockResolvedValue({rol:'PROVINCIAL',provinciaAsignada:'Petorca',provincias:['Petorca'],pendientes:[{provincia:'Petorca',cantidad:1}],actualizadoEn:'2026-12-27T00:00:00Z'});
  consultarAsistente.mockResolvedValue({respuesta:{texto:'Respuesta real simulada',filas:[['Factura 999','Pendiente de envío a firma']]},actualizadoEn:'2026-12-27T00:00:00Z'});
  render(<Asistente rol="ADMIN" abiertoInicial />);
  await screen.findByText('Trámites pendientes');
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByText('Trámites pendientes'));
  await screen.findByText('Factura 999');
  expect(consultarAsistente).toHaveBeenCalledWith('Pendientes','',undefined);
  expect(screen.queryByText(/factura 005/i)).toBeNull();
});
test('un error de conexión no activa los datos de prueba',async()=>{
  consultarContextoAsistente.mockRejectedValue(new Error('Fuente no disponible'));
  render(<Asistente rol="REGIONAL" abiertoInicial />);
  await screen.findByRole('alert');
  expect(screen.getByText('Fuente no disponible')).toBeTruthy();
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByText(/factura 005/i)).toBeNull();
  expect(consultarAsistente).not.toHaveBeenCalled();
});

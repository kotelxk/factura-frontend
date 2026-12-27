import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import Asistente from './Asistente';

test('muestra etapas y mantiene el filtro de provincia', () => {
  render(<Asistente rol="REGIONAL" abiertoInicial />);
  const filtro=screen.getByRole('combobox');
  expect(filtro.value).toBe('');
  fireEvent.click(screen.getByText('¿En qué estado está la factura 005?'));
  expect(screen.getByText('Pendiente de registro de pago')).toBeTruthy();
  expect(screen.getByText('Registro de pago')).toBeTruthy();
  fireEvent.change(filtro,{target:{value:'Quillota'}});
  expect(screen.queryByText('Pendiente de registro de pago')).toBeNull();
  fireEvent.click(screen.getByText('¿En qué estado está la factura 001?'));
  expect(screen.getByText('Pago registrado')).toBeTruthy();
});
test('el provincial no tiene selector y ve solo sus pendientes', () => {
  render(<Asistente rol="PROVINCIAL" provinciaAsignada="Quillota" abiertoInicial />);
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByText('Trámites pendientes'));
  expect(screen.getByText(/Factura 002/)).toBeTruthy();
  expect(screen.queryByText(/Factura 005/)).toBeNull();
});

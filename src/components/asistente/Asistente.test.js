import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Asistente from './Asistente';

test('el aviso cambia con el filtro y el historial se limpia al cambiar de provincia', () => {
  render(<Asistente rol="REGIONAL" abiertoInicial />);
  const filtro = screen.getByRole('combobox');
  expect(filtro.value).toBe('');
  fireEvent.click(screen.getByText('Revisar noviembre'));
  expect(screen.getByText('Luz Demo · Quillota')).toBeTruthy();
  fireEvent.change(filtro, {target: {value: 'Valparaíso'}});
  expect(screen.queryByText('Luz Demo · Quillota')).toBeNull();
  expect(screen.getByText('Agua Demo sin registros de recepción')).toBeTruthy();
  fireEvent.click(screen.getByText('Facturas pendientes de pago'));
  expect(screen.getByText(/Saldo pendiente de pago: \$0/)).toBeTruthy();
});

test('el provincial consulta su provincia sin selector', () => {
  render(<Asistente rol="PROVINCIAL" provinciaAsignada="Quillota" abiertoInicial />);
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByText('¿Qué meses faltan?'));
  expect(screen.getByText('septiembre')).toBeTruthy();
  expect(screen.queryByText('Valparaíso')).toBeNull();
  fireEvent.click(screen.getByText('Funcionarios'));
  expect(screen.queryByText('demo3')).toBeNull();
});

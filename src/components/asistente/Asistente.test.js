import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import Asistente from './Asistente';

test('muestra etapas y mantiene el filtro de provincia', () => {
  render(<Asistente rol="REGIONAL" abiertoInicial />);
  const filtro=screen.getByRole('combobox');
  expect(filtro.value).toBe('');
  const entrada=screen.getByRole('textbox');
  const enviar=texto=>{fireEvent.change(entrada,{target:{value:texto}});fireEvent.click(screen.getByRole('button',{name:'Enviar consulta'}));};
  enviar('¿En qué estado está la factura 005?');
  expect(screen.getByText('Pendiente de registro de pago')).toBeTruthy();
  expect(screen.getByText('Registro de pago')).toBeTruthy();
  fireEvent.change(filtro,{target:{value:'Quillota'}});
  expect(screen.queryByText('Pendiente de registro de pago')).toBeNull();
  enviar('¿En qué estado está la factura 001?');
  expect(screen.getByText('Pago registrado')).toBeTruthy();
});
test('la pregunta de cantidad no despliega facturas hasta solicitar los resultados',()=>{
  render(<Asistente rol="REGIONAL" abiertoInicial/>);
  expect(screen.queryByRole('button',{name:'Empresas'})).toBeNull();
  fireEvent.change(screen.getByRole('textbox'),{target:{value:'¿Cuántas facturas tiene Agua Demo?'}});
  fireEvent.click(screen.getByRole('button',{name:'Enviar consulta'}));
  expect(screen.getByText(/5 facturas registradas/)).toBeTruthy();
  expect(screen.queryByText(/Factura 001/)).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Ver resultados'}));
  expect(screen.getByText(/Factura 001/)).toBeTruthy();
});
test('permite responder sí al ofrecimiento de ver resultados',()=>{
  render(<Asistente rol="REGIONAL" abiertoInicial/>);
  const entrada=screen.getByRole('textbox');
  const enviar=texto=>{fireEvent.change(entrada,{target:{value:texto}});fireEvent.click(screen.getByRole('button',{name:'Enviar consulta'}));};
  enviar('Cuántas facturas tiene Agua Demo');
  enviar('Sí');
  expect(screen.getByText(/Factura 001/)).toBeTruthy();
});
test('el provincial no tiene selector y ve solo sus pendientes', () => {
  render(<Asistente rol="PROVINCIAL" provinciaAsignada="Quillota" abiertoInicial />);
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByText('Trámites pendientes'));
  expect(screen.getByText(/Factura 002/)).toBeTruthy();
  expect(screen.queryByText(/Factura 005/)).toBeNull();
});

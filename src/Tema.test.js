import { fireEvent, render, screen } from '@testing-library/react';
import Tema, { SelectorTema } from './Tema';

afterEach(() => localStorage.clear());

test('alterna el tema, conserva la sesión y recupera la preferencia', () => {
  localStorage.setItem('session', 'sesion-de-prueba');
  const vista = <Tema><SelectorTema /></Tema>;
  const { unmount } = render(vista);
  fireEvent.click(screen.getByRole('button', { name: 'Activar modo oscuro' }));
  expect(localStorage.getItem('sicoba.tema')).toBe('dark');
  unmount();
  render(vista);
  fireEvent.click(screen.getByRole('button', { name: 'Activar modo claro' }));
  expect(localStorage.getItem('sicoba.tema')).toBe('light');
  expect(localStorage.getItem('session')).toBe('sesion-de-prueba');
});

test('usa modo claro si la preferencia guardada es inválida', () => {
  localStorage.setItem('sicoba.tema', 'invalido');
  render(<Tema><SelectorTema /></Tema>);
  expect(screen.getByRole('button', { name: 'Activar modo oscuro' })).toBeEnabled();
});

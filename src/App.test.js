import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';
import Tema from './Tema';

// Jest de react-scripts no resuelve la ruta de exportación react-router/dom.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return require('react-router');
}, { virtual: true });

test('el selector de tema del login conserva el usuario escrito', () => {
  render(<Tema><App /></Tema>);
  const usuario = screen.getByRole('textbox');
  fireEvent.change(usuario, { target: { value: 'prueba' } });
  fireEvent.click(screen.getByRole('button', { name: 'Activar modo oscuro' }));
  expect(screen.getByRole('textbox')).toHaveValue('prueba');
  expect(screen.getByRole('button', { name: 'Activar modo claro' })).toBeEnabled();
});

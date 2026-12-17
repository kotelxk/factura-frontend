import React, { createContext, useContext, useState } from 'react';
import { createTheme, ThemeProvider, useTheme } from '@mui/material/styles';
import { CssBaseline, IconButton, Tooltip } from '@mui/material';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';

const clave = 'sicoba.tema';
const CambiarTema = createContext(null);

function crearTema(mode) {
  const oscuro = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      ...(oscuro && {
        primary: { main: '#93c5fd' },
        background: { default: '#0f172a', paper: '#1e293b' },
        text: { primary: '#f1f5f9', secondary: '#cbd5e1' },
        divider: '#475569',
      }),
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': {
            colorScheme: mode,
            '--sicoba-titulo': oscuro ? '#93c5fd' : '#1e3a8a',
            '--sicoba-fondo': oscuro ? '#0f172a' : '#f2f5f9',
            '--sicoba-campo': oscuro ? '#152033' : '#f7f7f7',
            '--sicoba-fila': oscuro ? '#26354b' : '#f9f9f9',
            '--sicoba-panel': oscuro ? '#26354b' : '#f8f9fc',
            '--sicoba-borde': oscuro ? '#475569' : '#e0e0e0',
            '--sicoba-borde-suave': oscuro ? '#394b63' : '#edf2f7',
            '--sicoba-exito': oscuro ? '#86efac' : '#2e7d32',
            '--sicoba-error': oscuro ? '#fca5a5' : '#d32f2f',
            '--sicoba-barra': oscuro
              ? 'linear-gradient(45deg, #15233d 30%, #203d66 90%)'
              : 'linear-gradient(45deg, #1e3a8a 30%, #2b5fc7 90%)',
          },
        },
      },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    },
  });
}

const temas = { light: crearTema('light'), dark: crearTema('dark') };

function leerTema() {
  try {
    return localStorage.getItem(clave) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function Tema({ children }) {
  const [modo, setModo] = useState(leerTema);
  const cambiar = () => {
    const siguiente = modo === 'light' ? 'dark' : 'light';
    setModo(siguiente);
    try {
      localStorage.setItem(clave, siguiente);
    } catch {
      // El tema sigue funcionando si el navegador bloquea el almacenamiento.
    }
  };

  return (
    <CambiarTema.Provider value={cambiar}>
      <ThemeProvider theme={temas[modo]}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CambiarTema.Provider>
  );
}

export function SelectorTema({ sx }) {
  const cambiar = useContext(CambiarTema);
  const oscuro = useTheme().palette.mode === 'dark';
  const etiqueta = oscuro ? 'Activar modo claro' : 'Activar modo oscuro';
  return (
    <Tooltip title={etiqueta}>
      <IconButton type="button" aria-label={etiqueta} onClick={cambiar} sx={sx}>
        {oscuro ? <LightModeOutlined /> : <DarkModeOutlined />}
      </IconButton>
    </Tooltip>
  );
}

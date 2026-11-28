import './globals.css';

export const metadata = {
  title: 'Control de Natacion',
  description: 'Programacion de clases, inscripciones y asistencia',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

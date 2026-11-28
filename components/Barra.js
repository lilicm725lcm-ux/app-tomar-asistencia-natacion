export default function Barra({ enlaces, nombre }) {
  return (
    <header className="barra">
      <div className="contenedor">
        <a href="/" className="marca">Control de Natacion</a>
        {enlaces.map(([href, texto]) => <a key={href} href={href}>{texto}</a>)}
        <span className="suave" style={{ color: '#d6e6f2' }}>{nombre}</span>
        <form action="/auth/salir" method="post"><button className="sec chico">Salir</button></form>
      </div>
    </header>
  );
}

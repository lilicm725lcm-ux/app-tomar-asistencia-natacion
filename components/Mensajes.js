export default function Mensajes({ sp }) {
  return (
    <>
      {sp?.ok && <div className="msg ok">{sp.ok}</div>}
      {sp?.error && <div className="msg error">{sp.error}</div>}
    </>
  );
}

import Shell from '@/components/Shell';

/* Ruta con datos por query string: /operador?id=0412 (sin segmentos dinámicos). */
export default function Page() {
  return <Shell initialView="ficha" />;
}

import { startTransition, type FormEvent } from "react";

// React 19 resetea el <form action={...}> al terminar la acción: los campos no controlados vuelven a vacío y
// un <select> controlado queda mostrando la primera opción aunque el estado diga otra. Con un error de
// validación la persona veía "Supervisor/a" mientras se liquidaba otra categoría (liquidador, 2/12).
// Despachar la acción a mano dentro de una transición conserva el formulario tal cual.
export function enviarSinReset(accion: (datos: FormData) => void, antes?: () => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    antes?.();
    const datos = new FormData(e.currentTarget);
    startTransition(() => accion(datos));
  };
}

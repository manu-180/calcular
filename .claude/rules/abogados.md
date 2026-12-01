---
paths:
  - "src/lib/abogados/**"
  - "src/app/api/abogados/**"
  - "src/components/abogados/**"
  - "src/app/(ar)/abogados/**"
  - "scripts/abogados/**"
---

# Revisión con abogado laboralista

- Al estudio se le cobra una cuota fija por mes y nada más: nunca por contacto, por caso ni un
  porcentaje. El art. 17 del Código de Ética del CPACF le prohíbe usar «gestores o corredores»; un
  precio atado a los pedidos le trae una sanción al estudio y mata el producto.
- El texto para el trabajador no promete resultados ni montos y dice que calcular.ar no da
  asesoramiento. Cambiar el consentimiento o las condiciones exige subir `CONSENTIMIENTO_VERSION` o
  `TERMINOS_VERSION`.
- La invitación a estudios (`scripts/abogados/invitar.ts`) no sale sin `ABOGADOS_INVITACION_APROBADA=1`:
  firma Manuel y el texto lo aprueba él.
- Los cobros de estudios llevan `external_reference` `lead-abogado:<id>:<precio>` y los asienta
  `/api/abogados/mp`; el webhook de planillas los ignora a propósito.
- Historia, fuentes y precio: `docs/decisiones/abogados.md`.

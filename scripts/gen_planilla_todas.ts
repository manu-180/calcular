// Regenera TODOS los .xlsx entregables desde src/data/ (convenios, casas particulares, monotributo,
// alquileres, mi sueldo y plazos fijos con el IPC, camioneros, vacaciones), y las de calcularya.com
// desde src/paises/ (scripts/paises/gen_planillas_intl.ts).
//
// Está pensado para correr en el build (package.json → "prebuild"), no a mano: el archivo que
// se le manda al comprador tiene que nacer del deploy, no de que alguien se acuerde de
// regenerarlo. Ese olvido es exactamente lo que hizo que la primera compradora del imperio
// (8/8/2026) recibiera la escala de seis semanas antes.
//
// Correr a mano: npx -y tsx scripts/gen_planilla_todas.ts

import { generarPlanillaComercio } from "./gen_planilla_comercio";
import { generarPlanillaUocra } from "./gen_planilla_uocra";
import { generarPlanillaCasas } from "./gen_planilla_casas";
import { generarPlanillaMonotributo } from "./gen_planilla_monotributo";
import { generarPlanillaAlquileres } from "./gen_planilla_alquileres";
import { generarPlanillaCamioneros } from "./gen_planilla_camioneros";
import { generarPlanillaMiSueldo } from "./gen_planilla_mi_sueldo";
import { generarPlanillaVacaciones } from "./gen_planilla_vacaciones";
import { generarPlanillaPlazoFijo } from "./gen_planilla_plazo_fijo";
import { generarPlanillaGananciasSociedades } from "./gen_planilla_ganancias_sociedades";
import { generarPlanillaGananciasJubilados } from "./gen_planilla_ganancias_jubilados";
import { generarPlanillasIntl } from "./paises/gen_planillas_intl";
import { generarPacksEmpleador } from "./gen_pack_empleador";

async function main() {
  const salidas = [
    ["Comercio (CCT 130/75)", await generarPlanillaComercio()],
    ["UOCRA (CCT 76/75 y 577/10)", await generarPlanillaUocra()],
    ["Casas Particulares", await generarPlanillaCasas()],
    ["Monotributo", await generarPlanillaMonotributo()],
    ["Alquileres", await generarPlanillaAlquileres()],
    ["Camioneros (CCT 40/89)", await generarPlanillaCamioneros()],
    ["Mi Sueldo", await generarPlanillaMiSueldo()],
    ["Vacaciones", await generarPlanillaVacaciones()],
    ["Plazos fijos", await generarPlanillaPlazoFijo()],
    ["Ganancias de sociedades", await generarPlanillaGananciasSociedades()],
    ["Ganancias de jubilados", await generarPlanillaGananciasJubilados()],
  ] as const;

  for (const [nombre, ruta] of salidas) {
    console.log(`OK  ${nombre.padEnd(24)} → ${ruta}`);
  }
  console.log(`\n${salidas.length} planillas regeneradas desde src/data/.`);

  for (const ruta of await generarPacksEmpleador()) console.log(`OK  Pack del empleador       → ${ruta}`);

  const intl = await generarPlanillasIntl();
  for (const x of intl) console.log(`${x.ruta ? "OK " : "-- "} calcularya ${x.mercado.padEnd(13)} → ${x.ruta ?? "sin hojas publicables hoy"}`);
  console.log(`${intl.filter((x) => x.ruta).length} planillas de calcularya.com regeneradas desde src/paises/.`);
}

main().catch((e) => {
  // Un fallo acá tiene que romper el build: es preferible no deployar a deployar con un
  // entregable viejo, que es el bug que se paga con la confianza del comprador.
  console.error("FALLÓ la generación de planillas:", e);
  process.exit(1);
});

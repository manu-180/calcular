import { MESES_CAMIONEROS, ESCALAS_POR_MES } from "../../src/data/convenios/camioneros";
import { MESES_COMERCIO } from "../../src/data/convenios/comercio";
import { MESES_UOCRA } from "../../src/data/convenios/uocra";
import { MESES_UOCRA_577 } from "../../src/data/convenios/uocra-577";
import { rastrearGremios } from "../vigia/circulares-gremios";

export type Celdas = Record<string, number>;
export type Escala = Record<string, Celdas>;

function plano(valor: unknown, prefijo: string, en: Celdas): Celdas {
  if (typeof valor === "number") en[prefijo] = valor;
  else if (valor && typeof valor === "object") for (const [k, v] of Object.entries(valor)) plano(v, prefijo ? `${prefijo}|${k}` : k, en);
  return en;
}

export function escalas(): Record<"comercio" | "uocra" | "camioneros", Escala> {
  const comercio: Escala = {};
  for (const m of MESES_COMERCIO)
    comercio[m.id] = { ...plano(m.basicos, "", {}), "no-remunerativo": m.noRemunerativo, "bono-unica-vez": m.asignacionExtraordinaria ?? 0 };

  const uocra: Escala = {};
  for (const m of MESES_UOCRA)
    uocra[m.id] = { ...plano(m.jornales, "76/75", {}), ...plano(m.serenoMensual, "76/75|sereno-mensual", {}), ...plano(m.snr, "snr", {}) };
  for (const m of MESES_UOCRA_577) uocra[m.id] = { ...uocra[m.id], ...plano(m.jornales, "577/10", {}) };

  const camioneros: Escala = {};
  for (const m of MESES_CAMIONEROS) camioneros[m.id] = plano(ESCALAS_POR_MES[m.id], "", {});
  return { comercio, uocra, camioneros };
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("gremios/escalas.ts")) {
  const listo = process.argv[2] === "rastrear" ? rastrearGremios() : Promise.resolve(escalas());
  listo.then((r) => process.stdout.write(JSON.stringify(r)));
}

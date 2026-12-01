// La API de escalas, la cuenta de contadores y el widget leen las escalas de acá. No hay números
// nuevos: todo sale de src/data/convenios, que es lo que se verifica contra las circulares oficiales.

import {
  CAMIONEROS_FUENTES,
  CATEGORIAS_CAMIONEROS,
  ESCALAS_POR_MES,
  MESES_CAMIONEROS,
  type CategoriaCamionerosId,
} from "@/data/convenios/camioneros";
import {
  CATEGORIAS_COMERCIO,
  COMERCIO_FUENTES,
  COMERCIO_HOMOLOGACION,
  MESES_COMERCIO,
  type CategoriaComercioId,
} from "@/data/convenios/comercio";
import {
  CATEGORIAS_UOCRA,
  MESES_UOCRA,
  UOCRA_FUENTES,
  UOCRA_HOMOLOGACIONES,
  ZONAS_UOCRA,
  type CategoriaUocraId,
  type ZonaUocraId,
} from "@/data/convenios/uocra";
import {
  CATEGORIAS_UOCRA_577,
  MESES_UOCRA_577,
  RAMAS_UOCRA_577,
  UOCRA_577_FUENTES,
  type CategoriaUocra577Id,
  type RamaUocra577Id,
} from "@/data/convenios/uocra-577";

export type ConvenioId = "comercio" | "uocra" | "uocra-577" | "camioneros";

export type Opcion = { id: string; nombre: string };

export type FichaConvenio = {
  id: ConvenioId;
  nombre: string;
  cct: string;
  pagina: string;
  unidad: "mensual" | "hora" | "mixta";
  categorias: Opcion[];
  zonas?: Opcion[];
  ramas?: Opcion[];
  meses: string[];
};

export type Fuente = { nombre: string; url: string };

export type Escala = {
  convenio: ConvenioId;
  cct: string;
  categoria: Opcion;
  zona: Opcion | null;
  rama: Opcion | null;
  mes: string;
  mes_etiqueta: string;
  unidad: "mensual" | "hora";
  basico: number;
  sumas_no_remunerativas: { concepto: string; monto: number; unidad: "mensual" }[];
  fuentes: Fuente[];
  homologacion: string | null;
  verificado_el: string;
  nota: string | null;
};

const clave = (anio: number, mes: number) => `${anio}-${String(mes).padStart(2, "0")}`;

export const CONVENIOS: FichaConvenio[] = [
  {
    id: "comercio",
    nombre: "Empleados de Comercio",
    cct: "CCT 130/75",
    pagina: "/convenios/comercio",
    unidad: "mensual",
    categorias: CATEGORIAS_COMERCIO.map((c) => ({ id: c.id, nombre: c.nombre })),
    meses: MESES_COMERCIO.map((m) => clave(m.anio, m.mes)),
  },
  {
    id: "uocra",
    nombre: "Construcción (UOCRA)",
    cct: "CCT 76/75",
    pagina: "/convenios/uocra",
    unidad: "mixta",
    categorias: CATEGORIAS_UOCRA.map((c) => ({ id: c.id, nombre: c.nombre })),
    zonas: ZONAS_UOCRA.map((z) => ({ id: z.id, nombre: z.nombre })),
    meses: MESES_UOCRA.map((m) => clave(m.anio, m.mes)),
  },
  {
    id: "uocra-577",
    nombre: "Construcción, canalización y redes (UOCRA)",
    cct: "CCT 577/10",
    pagina: "/convenios/uocra",
    unidad: "hora",
    categorias: CATEGORIAS_UOCRA_577.map((c) => ({ id: c.id, nombre: c.nombre })),
    zonas: ZONAS_UOCRA.map((z) => ({ id: z.id, nombre: z.nombre })),
    ramas: RAMAS_UOCRA_577.map((r) => ({ id: r.id, nombre: r.nombre })),
    meses: MESES_UOCRA_577.map((m) => clave(m.anio, m.mes)),
  },
  {
    id: "camioneros",
    nombre: "Camioneros",
    cct: "CCT 40/89",
    pagina: "/convenios/camioneros",
    unidad: "mensual",
    categorias: CATEGORIAS_CAMIONEROS.map((c) => ({ id: c.id, nombre: c.nombre })),
    meses: MESES_CAMIONEROS.filter((m) => ESCALAS_POR_MES[m.id]).map((m) => clave(m.anio, m.mes)),
  },
];

export function fichaConvenio(id: string): FichaConvenio | null {
  return CONVENIOS.find((c) => c.id === id) ?? null;
}

export function ultimoMes(id: ConvenioId): string {
  const f = fichaConvenio(id)!;
  return f.meses[f.meses.length - 1];
}

// El mes por defecto es el de hoy si está cargado; si la paritaria todavía no salió, el último cargado.
export function mesPorDefecto(f: FichaConvenio, hoy: string): string {
  const vigentes = f.meses.filter((m) => m <= hoy);
  return vigentes.length ? vigentes[vigentes.length - 1] : f.meses[0];
}

function fuenteUocra(mes: number): { fuentes: Fuente[]; homologacion: string } {
  if (mes <= 5) return { fuentes: [UOCRA_FUENTES.acuerdoTramo1], homologacion: UOCRA_HOMOLOGACIONES.tramo1 };
  if (mes <= 8) return { fuentes: [UOCRA_FUENTES.anexoTramo2, UOCRA_FUENTES.acuerdoTramo2], homologacion: UOCRA_HOMOLOGACIONES.tramo2 };
  return { fuentes: [UOCRA_FUENTES.acuerdoTramo3], homologacion: UOCRA_HOMOLOGACIONES.tramo3 };
}

export type PedidoEscala = { convenio: string; categoria: string; mes?: string | null; zona?: string | null; rama?: string | null };

export type ResultadoEscala = { ok: true; escala: Escala } | { ok: false; error: string; campo: string };

const malo = (campo: string, error: string): ResultadoEscala => ({ ok: false, campo, error });

export function escala(p: PedidoEscala, hoy: string): ResultadoEscala {
  const f = fichaConvenio(p.convenio);
  if (!f) return malo("convenio", `Convenio desconocido. Valores: ${CONVENIOS.map((c) => c.id).join(", ")}`);
  const categoria = f.categorias.find((c) => c.id === p.categoria);
  if (!categoria) return malo("categoria", `Categoría desconocida para ${f.id}. Valores: ${f.categorias.map((c) => c.id).join(", ")}`);
  const mes = p.mes || mesPorDefecto(f, hoy);
  if (!/^\d{4}-\d{2}$/.test(mes)) return malo("mes", "El mes va como AAAA-MM, por ejemplo 2026-11");
  if (!f.meses.includes(mes)) return malo("mes", `Sin escala cargada para ${mes}. Meses: ${f.meses.join(", ")}`);
  const [anio, numMes] = mes.split("-").map(Number);
  const zona = f.zonas ? f.zonas.find((z) => z.id === (p.zona || "a")) : null;
  if (f.zonas && !zona) return malo("zona", `Zona desconocida. Valores: ${f.zonas.map((z) => z.id).join(", ")}`);
  const rama = f.ramas ? f.ramas.find((r) => r.id === (p.rama || f.ramas![0].id)) : null;
  if (f.ramas && !rama) return malo("rama", `Rama desconocida. Valores: ${f.ramas.map((r) => r.id).join(", ")}`);

  const base = { convenio: f.id, cct: f.cct, categoria, zona: zona ?? null, rama: rama ?? null, mes };

  if (f.id === "comercio") {
    const m = MESES_COMERCIO.find((x) => x.anio === anio && x.mes === numMes)!;
    const sumas: Escala["sumas_no_remunerativas"] = [];
    if (m.noRemunerativo) sumas.push({ concepto: "Suma no remunerativa del acuerdo", monto: m.noRemunerativo, unidad: "mensual" });
    if (m.asignacionExtraordinaria) sumas.push({ concepto: "Asignación extraordinaria por única vez", monto: m.asignacionExtraordinaria, unidad: "mensual" });
    const nueva = anio > 2026 || numMes >= 7;
    return {
      ok: true,
      escala: {
        ...base,
        mes_etiqueta: m.etiqueta,
        unidad: "mensual",
        basico: m.basicos[categoria.id as CategoriaComercioId],
        sumas_no_remunerativas: sumas,
        fuentes: nueva ? [COMERCIO_FUENTES.escalas, COMERCIO_FUENTES.acuerdo] : [COMERCIO_FUENTES.acuerdoAnterior],
        homologacion: nueva ? null : COMERCIO_HOMOLOGACION,
        verificado_el: COMERCIO_FUENTES.consultadoEl,
        nota: m.advertencia ?? null,
      },
    };
  }

  if (f.id === "uocra") {
    const m = MESES_UOCRA.find((x) => x.anio === anio && x.mes === numMes)!;
    const z = zona!.id as ZonaUocraId;
    const cat = categoria.id as CategoriaUocraId;
    const snr = m.snr[cat][z];
    const { fuentes, homologacion } = fuenteUocra(numMes);
    return {
      ok: true,
      escala: {
        ...base,
        mes_etiqueta: m.etiqueta,
        unidad: cat === "sereno" ? "mensual" : "hora",
        basico: cat === "sereno" ? m.serenoMensual[z] : m.jornales[cat][z],
        sumas_no_remunerativas: snr ? [{ concepto: "Suma no remunerativa (50% por quincena)", monto: snr, unidad: "mensual" }] : [],
        fuentes,
        homologacion,
        verificado_el: UOCRA_FUENTES.consultadoEl,
        nota: cat === "sereno" ? null : "Jornal por hora con el adicional de zona incluido.",
      },
    };
  }

  if (f.id === "uocra-577") {
    const m = MESES_UOCRA_577.find((x) => x.anio === anio && x.mes === numMes)!;
    const z = zona!.id as ZonaUocraId;
    const cat = categoria.id as CategoriaUocra577Id;
    const snr = m.snr[cat][z];
    const fuente = numMes <= 5 ? UOCRA_577_FUENTES.abrilMayo : numMes <= 8 ? UOCRA_577_FUENTES.junioAgosto : UOCRA_577_FUENTES.septiembreNoviembre;
    return {
      ok: true,
      escala: {
        ...base,
        mes_etiqueta: m.etiqueta,
        unidad: "hora",
        basico: m.jornales[rama!.id as RamaUocra577Id][cat][z],
        sumas_no_remunerativas: snr ? [{ concepto: "Suma no remunerativa (50% por quincena)", monto: snr, unidad: "mensual" }] : [],
        fuentes: [fuente],
        homologacion: fuenteUocra(numMes).homologacion,
        verificado_el: UOCRA_577_FUENTES.consultadoEl,
        nota: "Jornal por hora con el adicional de zona incluido.",
      },
    };
  }

  const m = MESES_CAMIONEROS.find((x) => x.anio === anio && x.mes === numMes)!;
  const nuevo = anio > 2026 || numMes >= 9;
  return {
    ok: true,
    escala: {
      ...base,
      mes_etiqueta: m.etiqueta,
      unidad: "mensual",
      basico: ESCALAS_POR_MES[m.id][categoria.id as CategoriaCamionerosId],
      sumas_no_remunerativas: [],
      fuentes: [{ nombre: `Planilla salarial firmada de ${m.etiqueta} (FADEEAC)`, url: m.planillaOficial }],
      homologacion: m.homologacion,
      verificado_el: nuevo ? CAMIONEROS_FUENTES.verificacion.consultadoEl : CAMIONEROS_FUENTES.circular.consultadoEl,
      nota: m.cambios,
    },
  };
}

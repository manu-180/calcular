// Contrato publicado de la API de escalas. scripts/check_contadores.ts falla si una ruta de
// src/app/api/v1 no está acá (o al revés), si los topes de los planes no coinciden con planes.ts o si
// el ejemplo de respuesta no tiene los campos que devuelve escala().

import { CONVENIOS } from "./escalas";
import { PLANES } from "./planes";

const error = {
  type: "object",
  properties: {
    error: {
      type: "object",
      properties: { codigo: { type: "string" }, mensaje: { type: "string" }, docs: { type: "string" } },
      required: ["codigo", "mensaje"],
    },
  },
};

const respuestasComunes = {
  "401": { description: "Falta la clave (`sin_clave`) o no existe / fue revocada (`clave_invalida`).", content: { "application/json": { schema: error } } },
  "429": { description: "Más de 120 pedidos por minuto (`rafaga`) o se terminó la cuota del mes (`tope_mensual`).", content: { "application/json": { schema: error } } },
  "503": { description: "No se pudo validar la clave (`no_disponible`). Reintentar.", content: { "application/json": { schema: error } } },
};

const cabeceras = {
  "X-Plan": { schema: { type: "string" }, description: "Plan con el que se contó el pedido." },
  "X-RateLimit-Limit": { schema: { type: "integer" }, description: "Consultas por mes del plan." },
  "X-RateLimit-Remaining": { schema: { type: "integer" }, description: "Consultas que quedan este mes." },
};

export const OPENAPI = {
  openapi: "3.1.0",
  info: {
    title: "API de escalas de convenios de CalculAR",
    version: "1.0.0",
    description:
      "Escalas salariales de convenios colectivos argentinos verificadas contra la fuente oficial (circular del gremio, planilla firmada, homologación), con la fecha de verificación.",
  },
  servers: [{ url: "https://calcular.ar" }],
  security: [{ clave: [] }],
  components: {
    securitySchemes: {
      clave: { type: "http", scheme: "bearer", description: "Clave `ca_live_…` creada en calcular.ar/contadores/panel. También se acepta en `X-Api-Key`." },
    },
  },
  "x-planes": Object.values(PLANES).map((p) => ({ plan: p.id, consultas_por_mes: p.pedidosApi, precio_ars_mes: p.precio })),
  paths: {
    "/api/v1/convenios": {
      get: {
        summary: "Convenios, categorías, zonas y meses cargados",
        responses: {
          "200": { description: "Lista de convenios.", headers: cabeceras },
          ...respuestasComunes,
        },
      },
    },
    "/api/v1/escalas": {
      get: {
        summary: "Escala de una categoría en un mes",
        parameters: [
          { name: "convenio", in: "query", required: true, schema: { type: "string", enum: CONVENIOS.map((c) => c.id) } },
          { name: "categoria", in: "query", required: true, schema: { type: "string" }, description: "Id de categoría de /api/v1/convenios." },
          { name: "mes", in: "query", required: false, schema: { type: "string", pattern: "^\\d{4}-\\d{2}$" }, description: "AAAA-MM. Sin mes: el vigente, o el último cargado si la paritaria del mes todavía no salió." },
          { name: "zona", in: "query", required: false, schema: { type: "string", enum: ["a", "b", "c", "c-austral"] }, description: "Sólo UOCRA. Por defecto `a`." },
          { name: "rama", in: "query", required: false, schema: { type: "string", enum: ["canalizacion", "lineas", "empalme"] }, description: "Sólo UOCRA 577/10. Por defecto `canalizacion`." },
        ],
        responses: {
          "200": { description: "La escala.", headers: cabeceras },
          "400": { description: "Falta un dato o no es válido (`faltan_datos`, `convenio_invalido`, `categoria_invalido`, `mes_invalido`, `zona_invalido`, `rama_invalido`).", content: { "application/json": { schema: error } } },
          ...respuestasComunes,
        },
      },
    },
  },
} as const;

export const CAMPOS_ESCALA = [
  "convenio",
  "cct",
  "categoria",
  "zona",
  "rama",
  "mes",
  "mes_etiqueta",
  "unidad",
  "basico",
  "sumas_no_remunerativas",
  "fuentes",
  "homologacion",
  "verificado_el",
  "nota",
] as const;

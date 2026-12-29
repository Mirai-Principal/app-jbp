export const entorno: "services" | "dev" = "services";
export const backend_api = `/api-${entorno}`;
// export const service_layer = 'http://localhost:3300/api/v1/';
export const service_layer = 'http://192.168.57.1:3300/api/v1/';
export const apiKey = "E4EDC4F22F10ECD4259C6793174575AFDF9CB53795B5E6B909FD188F31460696"

export const conf = {
    directorio: `/api-${entorno}/directorio`,
    promotick: `/api-${entorno}/promotick`,
    entrega: `/api-${entorno}/entrega`,
    transportista: `/api-${entorno}/transportista`,
    conf: `/api-${entorno}/conf`,
    socioNegocio: `/api-${entorno}/socioNegocio`,
    user: `/api-${entorno}/user`,
    reacciones: `/api-${entorno}/reacciones`,
    factura: `/api-${entorno}/factura`,
    facturaHistorico: `/api-${entorno}/facturahistorico`,
    bodega: `/api-${entorno}/bodega`,
    marketing: `/api-${entorno}/marketing`
}
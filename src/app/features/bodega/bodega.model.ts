export interface OfLiberadaPesaje {
    NumOrdenFabricacion : number
    Lote: string
}

export interface ReporteFraccionamientoPesajeItem {
    Fecha: string;
    DOC_NUM_OF: string | number;
    NumTransferencia: string | number;
    COD_ARTICULO: string;
    Componente: string;
    LoteComponente: string;
    CANT_FRACCIONADA: number | string;
    TIPO_TRANSFERENCIA: string;
    UBICACION_DESDE: string;
    UBICACION_HASTA: string;
}
export type EstadoCampania = 'ACTIVA' | 'FINALIZADO';
export type EstadoPesajeOf = 'PENDIENTE' | 'FINALIZADO';

export interface Campania {
    ID: number;
    NOMBRE: string;
    COD_ARTICULO?: string;
    DESCRIPCION?: string | null;
    FECHA_DESDE: string;
    FECHA_HASTA: string;
    ESTADO?: EstadoCampania | string;
    FINALIZADA?: boolean;
    INGRESA_PESAJE?: boolean;
}

export interface CampaniaDetalles {
    NRO_OF: string;
    ID_ST: number;
    DOC_NUM_ST?: number;
    LOTE?: string;
    FECHA_INICIO?: string | null;
    FECHA_FINALIZACION?: string | null;
    FECHA_FABRICACION?: string | null;
    ESTADO_OF?: string;
    ESTADO_PESAJE?: EstadoPesajeOf | string;
    FECHA_CIERRE_PESAJE?: string | null;
}

export interface UbicacionLoteMsg {
    Ubicacion: string;
    Cantidad: number;
}

export interface ST_ComponentesMsg {
    CodArticulo: string;
    Articulo: string;
    Cantidad: number;
    UnidadMedida: string;
    Lote: string;
    Ubicaciones: UbicacionLoteMsg[];
    BodegaDestino: string;
    LineNum: number;
    BodegaOrigen: string;
    CantidadReservada: number;
    RequierePicking: boolean;
}

export interface ArticuloBusqueda {
    CodArticulo: string;
    Articulo: string;
}
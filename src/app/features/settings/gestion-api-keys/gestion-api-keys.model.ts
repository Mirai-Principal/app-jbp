export interface ApiKeyRecord {
  ID: number;
  NOMBRE: string;
  DESCRIPCION: string | null;
  KEY_PREFIX: string;
  AMBIENTE: string;
  ACTIVO: boolean;
  EXPIRA_EN: string | null;
  ULTIMO_USO: string | null;
  ULTIMA_IP: string | null;
  CREADO_POR: string | null;
  CREADO_EN: string;
  REVOCADO_POR: string | null;
  REVOCADO_EN: string | null;
  MOTIVO_REVOCACION: string | null;
}

export interface ApiKeysListResponse {
  message: string;
  data: ApiKeyRecord[];
}

export interface CreateApiKeyInput {
  nombre: string;
  descripcion?: string | null;
  ambiente?: string;
  expiraEn?: string | null;
  creadoPor?: string | null;
}

export interface CreateApiKeyResult {
  apiKey: string;
  record: ApiKeyRecord | null;
}

export interface CreateApiKeyResponse {
  message: string;
  data: CreateApiKeyResult;
}

export interface UpdateApiKeyInput {
  nombre?: string;
  descripcion?: string | null;
  ambiente?: string;
  expiraEn?: string | null;
  activo?: boolean;
}

export interface ApiKeySingleResponse {
  message: string;
  data: ApiKeyRecord;
}

export interface RevokeApiKeyInput {
  revocadoPor?: string | null;
  motivoRevocacion?: string | null;
}

export interface ValidateApiKeyInput {
  apiKey: string;
  ambiente?: string;
}

export interface ValidateApiKeyResponse {
  message: string;
  valid: boolean;
  data?: ApiKeyRecord;
}

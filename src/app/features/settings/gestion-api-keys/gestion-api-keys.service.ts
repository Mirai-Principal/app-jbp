import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { GetUrlEndpointService } from '../../../core/services/get-url-endpoint.service';
import {
  ApiKeyRecord,
  ApiKeySingleResponse,
  ApiKeysListResponse,
  CreateApiKeyInput,
  CreateApiKeyResponse,
  CreateApiKeyResult,
  RevokeApiKeyInput,
  UpdateApiKeyInput,
  ValidateApiKeyInput,
  ValidateApiKeyResponse,
} from './gestion-api-keys.model';

@Injectable({
  providedIn: 'root',
})
export class GestionApiKeysService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = inject(GetUrlEndpointService);

  private get baseUrl(): string {
    return `${this.endpoint.service_layer}configuracion/apikeys`;
  }

  getApiKeys(ambiente?: string): Observable<ApiKeyRecord[]> {
    let params = new HttpParams();

    if (ambiente && ambiente.trim() !== '') {
      params = params.set('ambiente', ambiente.trim());
    }

    return this.http
      .get<ApiKeysListResponse>(this.baseUrl, { params })
      .pipe(map((res) => res?.data ?? []));
  }

  createApiKey(body: CreateApiKeyInput): Observable<CreateApiKeyResult> {
    return this.http
      .post<CreateApiKeyResponse>(this.baseUrl, body)
      .pipe(map((res) => res.data));
  }

  updateApiKey(id: number, body: UpdateApiKeyInput): Observable<ApiKeyRecord> {
    return this.http
      .patch<ApiKeySingleResponse>(`${this.baseUrl}/${id}`, body)
      .pipe(map((res) => res.data));
  }

  revokeApiKey(id: number, body: RevokeApiKeyInput = {}): Observable<ApiKeyRecord> {
    return this.http
      .patch<ApiKeySingleResponse>(`${this.baseUrl}/${id}/revoke`, body)
      .pipe(map((res) => res.data));
  }

  deleteApiKey(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  validateApiKey(body: ValidateApiKeyInput): Observable<ValidateApiKeyResponse> {
    return this.http.post<ValidateApiKeyResponse>(`${this.baseUrl}/validate`, body);
  }
}

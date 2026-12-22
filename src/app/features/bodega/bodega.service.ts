import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { GetUrlEndpointService } from '../../core/services/get-url-endpoint.service';
import { OfLiberadaPesaje, ReporteFraccionamientoPesajeItem } from './bodega.model';

@Injectable({
  providedIn: 'root',
})
export class BodegaService {
    // DI
  private getUrlEndpointService = inject(GetUrlEndpointService);
  private http = inject(HttpClient)

  getOfLiberadasPesaje(codArticulo: string): Observable<OfLiberadaPesaje[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/getOfLiberadasPesaje/${encodeURIComponent(codArticulo)}`;
    return this.http.get<OfLiberadaPesaje[]>(url);
  }
  reporteFraccionamientoPesaje(OF: string | number): Observable<ReporteFraccionamientoPesajeItem[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/reporteFraccionamientoPesaje/${encodeURIComponent(String(OF).trim())}`;
    return this.http.get<ReporteFraccionamientoPesajeItem[]>(url);
  }



}

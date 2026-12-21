import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { GetUrlEndpointService } from '../../../../core/services/get-url-endpoint.service';
import { Campania, CampaniaDetalles, ST_ComponentesMsg, ArticuloBusqueda } from '../models/models';


@Injectable({
  providedIn: 'root',
})
export class PesajeCampaniaService {
  // DI
  private getUrlEndpointService = inject(GetUrlEndpointService);
  private http = inject(HttpClient);

  buscarOF(OFs: number[]): Observable<any[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/getOrdenesFab`;
    return this.http.post<any[]>(url, OFs);
  }

  crearCampania(datos: any): Observable<any> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/create`;
    return this.http.post<any>(url, datos);
  }

  listaCampanias(): Observable<Campania[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/list`;
    return this.http.get<Campania[]>(url);
  }

  obtenerCampania(id: number): Observable<CampaniaDetalles[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/${id}`;
    return this.http.get<CampaniaDetalles[]>(url);
  }

  obtenerDetallesST(idST: number): Observable<ST_ComponentesMsg[]> {
    const url = `${this.getUrlEndpointService.backend_api}/st/GetComponetesConLotesById/${idST}`;
    return this.http.get<ST_ComponentesMsg[]>(url);
  }

  eliminarCampania(id: number): Observable<any> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/${id}`;
    return this.http.delete<any>(url);
  }

  eliminarOfDeCampania(nroOf: string, idCampania: number): Observable<any> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/${nroOf}/${idCampania}`;
    return this.http.delete<any>(url);
  }

  actualizarCampania(id: number, datos: any): Observable<any> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/${id}`;
    return this.http.put<any>(url, datos);
  }

  crearDetalleCampania(datos: any): Observable<any> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/detalle/create`;
    return this.http.post<any>(url, datos);
  }

  buscarCampania_OF(filter: string): Observable<Campania[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/find/${filter}`;
    return this.http.get<Campania[]>(url);
  }

  buscarCampaniaPorFechas(fechaInicio: string, fechaFin: string): Observable<Campania[]> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/find/${fechaInicio}/${fechaFin}`;
    return this.http.get<Campania[]>(url);
  }

  articulosFind(search: string): Observable<ArticuloBusqueda[]> {
    const url = `${this.getUrlEndpointService.backend_api}/bodega/articulosFind/${encodeURIComponent(search)}`;
    return this.http.get<ArticuloBusqueda[]>(url);
  }

  actualizarIngresaPesajeCampania(id: number, ingresaPesaje: boolean): Observable<any> {
    const url = `${this.getUrlEndpointService.backend_api}/of/campania/${id}/ingresa-pesaje`;
    return this.http.put<any>(url, { IngresaPesaje: ingresaPesaje });
  }
}

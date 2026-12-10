import { Component, inject, signal } from '@angular/core';
import { Header } from '../../../shared/header/header';
import { MatCard, MatCardContent } from '@angular/material/card';
import { Table, TableColumn } from '../../../shared/table/table';
import { Modal } from '../../../shared/modal/modal';
import { GenerarPesajeCampania } from './components/generar-pesaje-campania/generar-pesaje-campania';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { PesajeCampaniaService } from './services/pesaje-campania.service';
import { CommonModule, DatePipe, formatDate } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl, FormGroup, FormBuilder } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Campania } from './models/models';
import { ModalService } from '../../../shared/modal/services/modal.service';
import { DetallesCampania } from "./components/detalles-campania/detalles-campania";
import { of } from 'rxjs';
import { debounceTime, switchMap, startWith, finalize, catchError, tap } from 'rxjs/operators';
import { LoaderPage } from "../../../shared/loader-page/loader-page";
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { SweetAlertService } from '../../../shared/alert/services/sweet-alert.service';
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatNativeDateModule } from '@angular/material/core';
import { HelpModal } from "../../../shared/help-modal/help-modal";
import { HotToastService } from '@ngxpert/hot-toast';

@Component({
  imports: [
    Header,
    MatCard,
    MatCardContent,
    Table,
    Modal,
    GenerarPesajeCampania,
    MatIconModule,
    MatButtonModule,
    CommonModule,
    DetallesCampania,
    LoaderPage,
    FormsModule,
    ReactiveFormsModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinner,
    MatDatepickerModule,
    MatNativeDateModule,
    HelpModal
  ],
  providers: [DatePipe],
  templateUrl: './gestion-campanias.html',
  styleUrl: './gestion-campanias.scss',
})
export class GestionCampanias {
  // DI
  private pesajeCampaniaService = inject(PesajeCampaniaService);
  private datePipe = inject(DatePipe);
  modalService = inject(ModalService)
  private alertService = inject(SweetAlertService);
  private toast = inject(HotToastService);

  // signals
  campanias = signal<Campania[]>([]);
  isModalOpen = signal(false);
  isLoading = signal(false);
  isSearching = signal(false);
  isSearchingDate = signal(false);
  searchControl = new FormControl('');
  dateRangeForm: FormGroup;

  // Detalles signal
  isDetallesModalOpen = signal(false);
  campaniaSeleccionada = signal<Campania | null>(null);

  columns: TableColumn[] = [
    { columnDef: 'CodArticulo', header: 'Cod. Artículo', cell: (element: Campania) => element.COD_ARTICULO || '—' },
    { columnDef: 'Nombre', header: 'Artículo Semielaborado', cell: (element: Campania) => `${element.NOMBRE}` },
    { columnDef: 'Descripcion', header: 'Descripción', cell: (element: Campania) => element.DESCRIPCION || '—' },
    { columnDef: 'FechaDesde', header: 'Fecha Desde', cell: (element: Campania) => this.formatearFecha(element.FECHA_DESDE) },
    { columnDef: 'FechaHasta', header: 'Fecha Hasta', cell: (element: Campania) => this.formatearFecha(element.FECHA_HASTA) },
    { columnDef: 'Estado', header: 'Estado', cell: (element: Campania) => this.getEstadoCampania(element) },
    { columnDef: 'Id', header: 'Acciones', cell: (element: Campania) => `${element.ID}` },
  ];
  displayedColumns: string[] = ['CodArticulo', 'Nombre', 'Descripcion', 'FechaDesde', 'FechaHasta', 'Estado', 'Id'];

  constructor(private fb: FormBuilder) {
    this.dateRangeForm = this.fb.group({
      start: [null],
      end: [null]
    });

    this.dateRangeForm.valueChanges.subscribe(val => {
      if (val.start && val.end) {
        const startStr = formatDate(val.start, 'yyyy-MM-dd', 'en-US');
        const endStr = formatDate(val.end, 'yyyy-MM-dd', 'en-US');
        console.log(startStr, endStr);
        this.searchControl.reset('', { emitEvent: false });
        this.isSearchingDate.set(true);
        this.pesajeCampaniaService.buscarCampaniaPorFechas(startStr, endStr)
          .pipe(finalize(() => this.isSearchingDate.set(false)))
          .subscribe(res => {
            this.campanias.set(res);
          });
      } else if (!val.start && !val.end) {
        // Al limpiar las fechas, recarga todas las campañas directamente para evitar bloqueos
        this.searchControl.reset('', { emitEvent: false });
        this.pesajeCampaniaService.listaCampanias()
          .pipe(
            catchError(error => {
              this.alertService.error('Error', `❌ ${error.error.message}\n${error.error.error}`);
              console.error('Error al obtener campañas:', error);
              return of([]);
            })
          )
          .subscribe(res => {
            if (res) {
              this.campanias.set(res);
            }
          });
      }
    });

    this.searchControl.valueChanges.pipe(
      startWith(''),
      tap(value => {
        const termino = (value || '').trim();
        // Si el usuario escribe algo en el cuadro de búsqueda y hay fechas, limpiamos las fechas silenciosamente
        if (termino.length > 0 && (this.dateRangeForm.value.start || this.dateRangeForm.value.end)) {
          this.dateRangeForm.reset(null, { emitEvent: false });
        }
      }),
      debounceTime(500), // tiempo de espera antes de enviar la solicitud
      switchMap(value => {
        const termino = (value || '').trim();
        this.isLoading.set(true);

        if (termino.length === 0) {
          // Cargar todas las campañas si no hay filtro
          return this.pesajeCampaniaService.listaCampanias().pipe(
            finalize(() => this.isLoading.set(false)),
            catchError(error => {
              if (error.error.message) {
                this.alertService.error('Error', `❌ ${error.error.message}\n${error.error.error}`)
              } else {
                this.alertService.error('Error', `❌ Error al obtener campañas\n${error.message}`)
              }
              console.error('Error al obtener campañas:', error);
              return of([]);
            })
          );
        }

        this.isLoading.set(false);
        if (termino.length < 3) {
          return of([])
        }

        this.isSearching.set(true);

        // Buscar campañas por nombre u OF
        return this.pesajeCampaniaService.buscarCampania_OF(termino).pipe(
          finalize(() => this.isSearching.set(false)),
          catchError((error) => {
            this.alertService.error('Error', `❌ ${error.error.message}\n${error.error.error}`)
            console.error('Error al buscar campañas:', error);
            return of([]);
          })
        );
      })
    ).subscribe(res => {
      this.campanias.set(res);
    });
  }

  esCampaniaFinalizada(campania: Campania): boolean {
    const estado = (campania?.ESTADO || '').trim().toUpperCase();
    if (estado) return estado === 'FINALIZADO';
    return Boolean(campania?.FINALIZADA);
  }

  getEstadoCampania(campania: Campania): string {
    const estado = (campania?.ESTADO || '').trim().toUpperCase();
    if (estado) return estado;
    return campania?.FINALIZADA ? 'FINALIZADO' : 'ACTIVA';
  }

  formatearFecha(fecha?: string | null): string {
    if (!fecha) return '—';
    const str = String(fecha).trim();
    if (!str) return '—';
    const hasRealTime =
      /[T ]\d{2}:\d{2}/.test(str) &&
      !/[T ]00:00(:00(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.test(str);
    const formato = hasRealTime ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy';
    const tz = /Z$/i.test(str) ? 'UTC' : undefined;
    return this.datePipe.transform(str, formato, tz) || str;
  }

  cargarCampanias() {
    // Forzar actualización del stream reactivo para recargar los datos
    this.searchControl.setValue(this.searchControl.value);
  }


  openModal() {
    this.isModalOpen.set(true);
  }

  closeModal() {
    this.isModalOpen.set(false);
  }

  onCampaniaCreada() {
    this.closeModal();
    this.cargarCampanias();
  }

  accionesDetalles(campania: Campania) {
    this.campaniaSeleccionada.set(campania);
    this.isDetallesModalOpen.set(true);
  }

  closeDetallesModal() {
    this.isDetallesModalOpen.set(false);
    this.campaniaSeleccionada.set(null);
  }

  onCampaniaEliminada() {
    this.closeDetallesModal();
    this.cargarCampanias();
  }

  onCampaniaActualizada(campania: Campania) {
    this.campaniaSeleccionada.set(campania);
    this.campanias.update(list => list.map(c => c.ID === campania.ID ? campania : c));
  }
}

import { Component, computed, inject, signal } from '@angular/core';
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
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { BarcodeScanner } from '../../../shared/barcode-scanner/barcode-scanner';

type FiltroEstadoCampania = 'TODAS' | 'ACTIVA' | 'FINALIZADO';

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
    HelpModal,
    MatSlideToggleModule,
    MatChipsModule,
    BarcodeScanner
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

  // signals
  campanias = signal<Campania[]>([]);
  isModalOpen = signal(false);
  isScannerOpen = signal(false);
  isLoading = signal(false);
  isSearching = signal(false);
  isSearchingDate = signal(false);
  searchControl = new FormControl('');
  dateRangeForm: FormGroup;

  // Detalles signal
  isDetallesModalOpen = signal(false);
  campaniaSeleccionada = signal<Campania | null>(null);
  updatingPesajeId = signal<number | null>(null);
  campaniaEnPesaje = signal<Campania | null>(null);
  filtroEstado = signal<FiltroEstadoCampania>('TODAS');
  totalCampanias = computed(() => this.campanias().length);
  totalActivas = computed(() => this.campanias().filter(c => !this.esCampaniaFinalizada(c)).length);
  totalFinalizadas = computed(() => this.campanias().filter(c => this.esCampaniaFinalizada(c)).length);
  campaniasFiltradas = computed(() => {
    switch (this.filtroEstado()) {
      case 'ACTIVA':
        return this.campanias().filter(c => !this.esCampaniaFinalizada(c));
      case 'FINALIZADO':
        return this.campanias().filter(c => this.esCampaniaFinalizada(c));
      default:
        return this.campanias();
    }
  });

  columns: TableColumn[] = [
    { columnDef: 'CodArticulo', header: 'Cod. Artículo', cell: (element: Campania) => element.COD_ARTICULO || '—' },
    { columnDef: 'Nombre', header: 'Artículo Semielaborado', cell: (element: Campania) => `${element.NOMBRE}` },
    { columnDef: 'Descripcion', header: 'Descripción', cell: (element: Campania) => element.DESCRIPCION || '—' },
    { columnDef: 'FechaDesde', header: 'Fecha Desde', cell: (element: Campania) => this.formatearFecha(element.FECHA_DESDE) },
    { columnDef: 'FechaHasta', header: 'Fecha Hasta', cell: (element: Campania) => this.formatearFecha(element.FECHA_HASTA) },
    { columnDef: 'Estado', header: 'Estado', cell: (element: Campania) => this.getEstadoCampania(element) },
    { columnDef: 'IngresaPesaje', header: 'En Pesaje', cell: (element: Campania) => element.INGRESA_PESAJE ? 'Sí' : 'No' },
    { columnDef: 'Id', header: 'Acciones', cell: (element: Campania) => `${element.ID}` },
  ];
  displayedColumns: string[] = ['CodArticulo', 'Nombre', 'Descripcion', 'FechaDesde', 'FechaHasta', 'Estado', 'IngresaPesaje', 'Id'];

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
            this.sincronizarCampaniaEnPesaje(res || [], false);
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
              this.sincronizarCampaniaEnPesaje(res, true);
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
            tap(res => this.sincronizarCampaniaEnPesaje(res || [], true)),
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
          tap(res => this.sincronizarCampaniaEnPesaje(res || [], false)),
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
    return (campania?.ESTADO || '').trim().toUpperCase() === 'FINALIZADO';
  }

  getEstadoCampania(campania: Campania): string {
    return (campania?.ESTADO || '').trim().toUpperCase() || 'ACTIVA';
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

  getRangoFechasLabel(): string {
    const start = this.dateRangeForm.get('start')?.value;
    const end = this.dateRangeForm.get('end')?.value;
    if (!start && !end) return '';

    const startFmt = start ? formatDate(start, 'dd/MM/yyyy', 'en-US') : '';
    const endFmt = end ? formatDate(end, 'dd/MM/yyyy', 'en-US') : '';

    if (startFmt && endFmt) {
      return startFmt === endFmt ? startFmt : `${startFmt} - ${endFmt}`;
    }
    return startFmt || endFmt;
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

  abrirEscaner() {
    this.isScannerOpen.set(true);
  }

  cerrarEscaner() {
    this.isScannerOpen.set(false);
  }

  onCodigoEscaneado(valor: string) {
    const codigo = this.extraerCodigoEscaneado(valor);
    if (!codigo) return;
    this.searchControl.setValue(codigo);
  }

  private extraerCodigoEscaneado(valor: string): string {
    const limpio = (valor || '').trim();
    if (!limpio) return '';

    if (/^https?:\/\//i.test(limpio)) {
      try {
        const url = new URL(limpio);
        const param =
          url.searchParams.get('codArticulo') ||
          url.searchParams.get('CodArticulo') ||
          url.searchParams.get('articulo') ||
          url.searchParams.get('of') ||
          url.searchParams.get('lote');
        if (param?.trim()) {
          return param.trim();
        }
      } catch {
        // Si no es una URL válida, usar el texto escaneado completo
      }
    }

    return limpio;
  }

  onCampaniaCreada() {
    this.closeModal();
    this.cargarCampanias();
  }

  accionesDetalles(campania: Campania) {
    this.campaniaSeleccionada.set(campania);
    this.isDetallesModalOpen.set(true);
    this.recargarCampaniasManteniendoSeleccion(campania.ID);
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
    this.recargarCampaniasManteniendoSeleccion(campania.ID);
  }

  private recargarCampaniasManteniendoSeleccion(idCampania: number) {
    const val = this.dateRangeForm.value;
    const termino = (this.searchControl.value || '').trim();

    let peticion$;
    let esListaCompleta = false;

    if (val?.start && val?.end) {
      const startStr = formatDate(val.start, 'yyyy-MM-dd', 'en-US');
      const endStr = formatDate(val.end, 'yyyy-MM-dd', 'en-US');
      peticion$ = this.pesajeCampaniaService.buscarCampaniaPorFechas(startStr, endStr);
    } else if (termino.length >= 3) {
      peticion$ = this.pesajeCampaniaService.buscarCampania_OF(termino);
    } else {
      esListaCompleta = true;
      peticion$ = this.pesajeCampaniaService.listaCampanias();
    }

    peticion$.pipe(catchError(() => of(null))).subscribe(res => {
      if (!res) return;
      this.campanias.set(res);
      this.sincronizarCampaniaEnPesaje(res, esListaCompleta);

      if (this.campaniaSeleccionada()?.ID === idCampania) {
        const fresca = res.find(c => c.ID === idCampania);
        if (fresca) {
          this.campaniaSeleccionada.set({ ...fresca });
        } else if (!esListaCompleta) {
          this.pesajeCampaniaService.listaCampanias().pipe(catchError(() => of(null))).subscribe(todas => {
            if (!todas) return;
            this.sincronizarCampaniaEnPesaje(todas, true);
            const frescaGlobal = todas.find(c => c.ID === idCampania);
            if (frescaGlobal && this.campaniaSeleccionada()?.ID === idCampania) {
              this.campaniaSeleccionada.set({ ...frescaGlobal });
            }
          });
        }
      }
    });
  }

  onFiltroEstadoChange(event: MatChipListboxChange) {
    const valor = (event.value as FiltroEstadoCampania | undefined) || 'TODAS';
    this.filtroEstado.set(valor);
    if (!event.value) {
      event.source.value = 'TODAS';
    }
  }

  private sincronizarCampaniaEnPesaje(lista: Campania[], esListaCompleta: boolean) {
    const activa = lista.find(c => Boolean(c.INGRESA_PESAJE)) ?? null;
    if (esListaCompleta) {
      this.campaniaEnPesaje.set(activa);
      return;
    }

    if (activa) {
      this.campaniaEnPesaje.set(activa);
    } else if (this.campaniaEnPesaje() && lista.some(c => c.ID === this.campaniaEnPesaje()!.ID)) {
      this.campaniaEnPesaje.set(null);
    }
  }

  onToggleIngresaPesaje(campania: Campania, event: MatSlideToggleChange) {
    const estadoAnterior = Boolean(campania.INGRESA_PESAJE);
    const nuevoEstado = event.checked;

    if (this.esCampaniaFinalizada(campania) || this.updatingPesajeId() !== null) {
      event.source.checked = estadoAnterior;
      return;
    }

    if (!nuevoEstado) {
      event.source.checked = estadoAnterior;
      this.alertService.confirm({
        title: '¿Desactivar campaña del pesaje?',
        message: `Si la campaña "${campania.NOMBRE}" se está fraccionando actualmente, desactivarla podría detener el proceso físico de pesaje. ¿Deseas continuar?`,
        type: 'warning',
        confirmButtonText: 'Sí, desactivar',
        cancelButtonText: 'Cancelar'
      }).subscribe(isConfirmed => {
        if (isConfirmed) {
          this.ejecutarCambioIngresaPesaje(campania, false, event);
        }
      });
      return;
    }

    const otraActiva =
      this.campanias().find(c => c.ID !== campania.ID && Boolean(c.INGRESA_PESAJE)) ??
      (this.campaniaEnPesaje() && this.campaniaEnPesaje()!.ID !== campania.ID
        ? this.campaniaEnPesaje()
        : null);

    if (otraActiva) {
      event.source.checked = estadoAnterior;
      this.alertService.confirm({
        title: 'Cambiar campaña en pesaje',
        message: `Solo una campaña puede estar activa en el proceso de pesaje. Quieres ctivar "${campania.NOMBRE}"?`,
        type: 'warning',
        confirmButtonText: 'Sí, activar',
        cancelButtonText: 'Cancelar'
      }).subscribe(isConfirmed => {
        if (isConfirmed) {
          this.ejecutarCambioIngresaPesaje(campania, true, event);
        }
      });
      return;
    }

    this.ejecutarCambioIngresaPesaje(campania, true, event);
  }

  private ejecutarCambioIngresaPesaje(
    campania: Campania,
    ingresaPesaje: boolean,
    event: MatSlideToggleChange
  ) {
    this.updatingPesajeId.set(campania.ID);

    this.pesajeCampaniaService.actualizarIngresaPesajeCampania(campania.ID, ingresaPesaje).pipe(
      finalize(() => this.updatingPesajeId.set(null))
    ).subscribe({
      next: (res) => {
        if (ingresaPesaje) {
          this.campanias.update(list => list.map(c => ({ ...c, INGRESA_PESAJE: c.ID === campania.ID })));
          this.campaniaEnPesaje.set({ ...campania, INGRESA_PESAJE: true });
        } else {
          this.campanias.update(list =>
            list.map(c => c.ID === campania.ID ? { ...c, INGRESA_PESAJE: false } : c)
          );
          if (this.campaniaEnPesaje()?.ID === campania.ID)
            this.campaniaEnPesaje.set(null);
        }

        if (this.campaniaSeleccionada()?.ID === campania.ID)
          this.campaniaSeleccionada.update(sel => sel ? { ...sel, INGRESA_PESAJE: ingresaPesaje } : sel);

        this.alertService.success(
          'Actualizado',
          res?.message ||
          (ingresaPesaje
            ? `Campaña "${campania.NOMBRE}" activada para pesaje`
            : `Campaña "${campania.NOMBRE}" desactivada del pesaje`)
        );
      },
      error: (err) => {
        event.source.checked = Boolean(campania.INGRESA_PESAJE);
        const msg = err?.error?.message || 'No se pudo actualizar el estado de pesaje';
        const detalle = err?.error?.error ? `\n${err.error.error}` : '';
        this.alertService.error('Error', `❌ ${msg}${detalle}`);
      }
    });
  }
}

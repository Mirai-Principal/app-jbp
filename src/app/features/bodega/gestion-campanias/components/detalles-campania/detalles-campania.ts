import { Component, Input, Output, EventEmitter, inject, OnInit, OnChanges, SimpleChanges, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule, DatePipe, formatDate } from '@angular/common';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { Campania, CampaniaDetalles } from '../../models/models';
import { PesajeCampaniaService } from '../../services/pesaje-campania.service';
import { SweetAlertService } from '../../../../../shared/alert/services/sweet-alert.service';
import { Table, TableColumn } from '../../../../../shared/table/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { DetallesOf } from '../detalles-of/detalles-of';
import { ButtonLoader } from '../../../../../shared/button-loader/button-loader';
import { AgregarOfModal } from '../agregar-of-modal/agregar-of-modal';

@Component({
  selector: 'app-detalles-campania',
  imports: [
    CommonModule,
    MatCard,
    MatCardContent,
    MatIconModule,
    MatButtonModule,
    Table,
    MatProgressSpinnerModule,
    ButtonLoader,
    ReactiveFormsModule,
    MatInputModule,
    MatDatepickerModule,
    MatNativeDateModule,
    AgregarOfModal
  ],
  providers: [DatePipe],
  templateUrl: './detalles-campania.html',
  styleUrl: './detalles-campania.scss',
})
export class DetallesCampania implements OnInit, OnChanges {
  @Input() campania!: Campania;
  @Output() campaniaEliminada = new EventEmitter<void>();
  @Output() campaniaActualizada = new EventEmitter<Campania>();

  private pesajeCampaniaService = inject(PesajeCampaniaService);
  private dialog = inject(MatDialog);
  private alertService = inject(SweetAlertService);
  private fb = inject(FormBuilder);
  private datePipe = inject(DatePipe);
  private router = inject(Router);

  detalles = signal<any[]>([]);
  codArticuloCampania = signal<string>('');
  ofsExistentes = computed(() => this.detalles().map(d => d.NRO_OF));
  tieneOfFraccionadaOFinalizada = computed(() =>
    this.detalles().some(item => this.esOfConPesaje(item))
  );
  todasOfsPesadas = computed(() =>
    this.detalles().length > 0 && this.detalles().every(item => this.esOfFinalizada(item))
  );
  noPuedeEliminarCampania = computed(() =>
    this.isFinalizada() || this.isEnPesaje() || this.tieneOfFraccionadaOFinalizada()
  );
  isLoading = signal(true);
  isDeleting = signal(false);
  isEditing = signal(false);
  isUpdating = signal(false);
  isModalAgregarOpen = signal(false);
  isFinalizada = signal(false);
  isEnPesaje = signal(false);
  form: FormGroup;

  columns: TableColumn[] = [
    { columnDef: 'NRO_OF', header: 'OF' },
    { columnDef: 'DOC_NUM_ST', header: 'ST', cell: (el: any) => el.DOC_NUM_ST ?? el.DocNumST ?? '—' },
    { columnDef: 'LOTE', header: 'Lote', cell: (el: any) => el.LOTE ?? el.Lote ?? '' },
    { columnDef: 'Articulo', header: 'Articulo', cell: (el: any) => el.ARTICULO || el.Articulo || this.getNombreArticuloBase() },
    { columnDef: 'FECHA_INICIO', header: 'Fecha de Inicio', cell: (el: any) => this.formatearFecha(el.FECHA_INICIO ?? el.FechaInicio) },
    { columnDef: 'FECHA_FINALIZACION', header: 'Fecha de Finalización', cell: (el: any) => this.formatearFecha(el.FECHA_FINALIZACION ?? el.FechaFinalizacion) },
    { columnDef: 'FECHA_FABRICACION', header: 'Fecha de Fabricación', cell: (el: any) => this.formatearFecha(el.FECHA_FABRICACION ?? el.FechaFabricacion) },
    { columnDef: 'ESTADO_OF', header: 'Estado OF', cell: (el: any) => el.ESTADO_OF ?? el.Estado ?? '' },
    { columnDef: 'ESTADO_PESAJE', header: 'Estado Pesaje' },
    { columnDef: 'FECHA_CIERRE_PESAJE', header: 'Cierre Pesaje', cell: (el: any) => this.formatearFecha(el.FECHA_CIERRE_PESAJE) },
    { columnDef: 'Acciones', header: 'Acciones' }
  ];
  displayedColumns = [...this.columns.map(c => c.columnDef)];

  constructor() {
    this.form = this.fb.group({
      NombreCampania: [{ value: '', disabled: true }],
      Descripcion: [''],
      FechaDesde: ['', Validators.required],
      FechaHasta: ['', Validators.required]
    });
  }

  ngOnInit() {
    this.isFinalizada.set(
      this.esEstadoCampaniaFinalizado(this.campania?.ESTADO)
    );
    this.isEnPesaje.set(Boolean(this.campania?.INGRESA_PESAJE));
    const codArt = this.campania?.COD_ARTICULO || (this.campania as any)?.CodArticulo || '';
    if (codArt) {
      this.codArticuloCampania.set(String(codArt).trim());
    }
    if (this.campania && this.campania.ID) {
      this.cargarDetalles(this.campania.ID);
    } else {
      this.isLoading.set(false);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['campania'] && !changes['campania'].firstChange && this.campania) {
      const finalizada = this.esEstadoCampaniaFinalizado(this.campania.ESTADO);
      this.isFinalizada.set(finalizada);
      this.isEnPesaje.set(Boolean(this.campania.INGRESA_PESAJE));
      if (finalizada) {
        this.isModalAgregarOpen.set(false);
      }
      if (this.todasOfsPesadas()) {
        this.isEditing.set(false);
      }
    }
  }

  cargarDetalles(id: number) {
    this.pesajeCampaniaService.obtenerCampania(id).subscribe({
      next: (res) => {
        const lista = res || [];
        this.detalles.set(lista);
        if (this.todasOfsPesadas()) {
          this.isEditing.set(false);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        this.alertService.error('Error', `❌ ${err.error.message}\n${err.error.error}`);
        this.isLoading.set(false);
      }
    });
  }

  esEstadoCampaniaFinalizado(estado?: string | null): boolean {
    return (estado || '').trim().toUpperCase() === 'FINALIZADO';
  }

  getEstadoCampania(): string {
    return (this.campania?.ESTADO || '').trim().toUpperCase() || 'ACTIVA';
  }

  getEliminarCampaniaTitle(): string {
    if (this.isEnPesaje()) {
      return 'Campaña en proceso de pesaje: desactívala primero para poder eliminarla';
    }
    if (this.tieneOfFraccionadaOFinalizada()) {
      return 'No se puede eliminar: la campaña tiene OFs fraccionadas o con pesaje finalizado';
    }
    if (this.isFinalizada()) {
      return 'Campaña finalizada: no se puede eliminar';
    }
    return 'Eliminar Campaña';
  }

  getEliminarOfTitle(ofItem: any): string {
    if (this.isEnPesaje()) {
      return 'Campaña en proceso de pesaje: desactívala primero para eliminar OFs';
    }
    if (this.isFinalizada()) {
      return 'Campaña finalizada: no se puede eliminar';
    }
    if (this.esOfConPesaje(ofItem)) {
      return 'OF fraccionada o con pesaje finalizado: no se puede eliminar';
    }
    return 'Eliminar OF';
  }

  esOfFinalizada(ofItem: any): boolean {
    const estadoPesaje = (ofItem?.ESTADO_PESAJE || '').trim().toUpperCase();
    const tieneFechaCierre = Boolean((ofItem?.FECHA_CIERRE_PESAJE ?? '').toString().trim());
    return (
      estadoPesaje === 'FINALIZADO' ||
      estadoPesaje === 'PESADO' ||
      estadoPesaje === 'FRACCIONADO' ||
      tieneFechaCierre
    );
  }

  esOfConPesaje(ofItem: any): boolean {
    if (this.esOfFinalizada(ofItem)) return true;
    const estadoPesaje = (ofItem?.ESTADO_PESAJE || '').trim().toUpperCase();
    return estadoPesaje !== '' && estadoPesaje !== 'PENDIENTE';
  }

  puedeVerReporteFraccionamiento(ofItem: any): boolean {
    const estadoPesaje = (ofItem?.ESTADO_PESAJE || '').trim().toUpperCase();
    return this.isFinalizada() && estadoPesaje === 'FINALIZADO' && Boolean(ofItem?.NRO_OF);
  }

  verReporteFraccionamiento(nroOf: string | number): void {
    const of = String(nroOf ?? '').trim();
    if (!of) return;
    this.router.navigate(['/reporte-fraccionamiento-pesaje'], {
      queryParams: { of },
    });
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

  abrirDetallesST(idST: number, nroOF: string) {
    this.dialog.open(DetallesOf, {
      width: '900px',
      maxWidth: '95vw',
      data: { idST, nroOF }
    });
  }

  eliminarOf(nroOf: string) {
    if (this.isFinalizada() || this.isEnPesaje()) return;
    const ofActual = this.detalles().find(d => d.NRO_OF == nroOf);
    if (ofActual && this.esOfConPesaje(ofActual)) return;
    this.alertService.confirm({
      title: '¿Eliminar OF?',
      message: `¿Estás seguro de eliminar la OF ${nroOf} de esta campaña?`,
      type: 'warning'
    }).subscribe(isConfirmed => {
      if (isConfirmed) {
        this.isLoading.set(true);
        this.pesajeCampaniaService.eliminarOfDeCampania(nroOf, this.campania.ID).subscribe({
          next: (res) => {
            this.alertService.success('OF Eliminada', res.message);
            this.cargarDetalles(this.campania.ID);
            this.campaniaActualizada.emit(this.campania);
          },
          error: (err) => {
            this.alertService.error('Error', `❌ ${err.error.message}\n${err.error.error}`);
            console.log(err);
            this.isLoading.set(false);
          }
        });
      }
    });
  }

  eliminarCampania() {
    if (this.noPuedeEliminarCampania()) return;
    this.alertService.confirm({
      title: '¿Estás seguro?',
      message: 'Esta acción eliminará la campaña permanentemente.',
      type: 'warning'
    }).subscribe(isConfirmed => {
      if (isConfirmed) {
        this.isDeleting.set(true);
        this.pesajeCampaniaService.eliminarCampania(this.campania.ID).subscribe({
          next: (res) => {
            this.alertService.success('Eliminado', res.message);
            this.isDeleting.set(false);
            this.campaniaEliminada.emit();
          },
          error: (err) => {
            this.alertService.error('Error', `❌ ${err.error.message}\n${err.error.error}`);
            console.log(err);
            this.isDeleting.set(false);
          }
        });
      }
    });
  }

  private getNombreArticuloBase(): string {
    return (this.campania?.NOMBRE || '').trim().replace(/\s*-\s*\d{8}$/, '');
  }

  abrirModalAgregarOf() {
    if (this.isFinalizada()) return;
    if (!this.codArticuloCampania() && this.campania?.NOMBRE?.trim()) {
      const nombre = this.getNombreArticuloBase();
      this.pesajeCampaniaService.articulosFind(nombre).subscribe({
        next: (articulos) => {
          const match = (articulos || []).find(
            a => a.Articulo?.trim().toLowerCase() === nombre.toLowerCase()
          );
          if (match?.CodArticulo) {
            this.codArticuloCampania.set(match.CodArticulo.trim());
          }
        },
        error: (err) => console.error('Error buscando código de artículo de la campaña:', err)
      });
    }
    this.isModalAgregarOpen.set(true);
  }

  cerrarModalAgregarOf() {
    this.isModalAgregarOpen.set(false);
  }

  onOfAgregada(ofDetalles: any | any[]) {
    if (this.isFinalizada()) return;
    const lista = Array.isArray(ofDetalles) ? ofDetalles : ofDetalles ? [ofDetalles] : [];
    if (lista.length === 0) return;

    const existentes = new Set(this.detalles().map(d => Number(d.NRO_OF)));
    const nuevas = lista.filter(o => !existentes.has(Number(o.DocNum)));

    if (nuevas.length === 0) {
      this.alertService.warning('Aviso', '✅ Las órdenes de fabricación seleccionadas ya existen en esta campaña');
      return;
    }

    this.isLoading.set(true);
    const payload = nuevas.map(ofDetalle => ({
      campaniaId: this.campania.ID.toString(),
      DocNum: ofDetalle.DocNum,
      IdST: ofDetalle.IdST || 0,
      DOC_NUM_ST: ofDetalle.DOC_NUM_ST ?? 0,
      Lote: ofDetalle.Lote || '',
      FechaInicio: ofDetalle.FechaInicio || null,
      FechaFinalizacion: ofDetalle.FechaFinalizacion || null,
      FechaFabricacion: ofDetalle.FechaFabricacion || null,
      Estado: ofDetalle.Estado || ''
    }));

    this.pesajeCampaniaService.crearDetalleCampania(payload).subscribe({
      next: (res) => {
        this.alertService.success('Agregado', res.message);
        this.cerrarModalAgregarOf();
        this.cargarDetalles(this.campania.ID);
        this.campaniaActualizada.emit(this.campania);
      },
      error: (err) => {
        this.alertService.error('Error', `❌ ${err.error?.message}\n${err.error?.error || ''}`);
        this.isLoading.set(false);
      }
    });
  }

  toggleEdit() {
    if (!this.isEditing() && this.todasOfsPesadas()) return;
    if (!this.isEditing()) {
      // Convertir '2026-07-11T00:00:00' a '2026/07/11' asegura que el Datepicker lo lea en horario local exacto
      const safeLocalDate = (dateStr: string) => {
        if (!dateStr) return '';
        const soloFecha = dateStr.split('T')[0];
        return new Date(soloFecha.replace(/-/g, '/')); // "2026/07/11" -> Parsea como Local
      };

      this.form.patchValue({
        NombreCampania: this.campania.NOMBRE,
        Descripcion: this.campania.DESCRIPCION || '',
        FechaDesde: safeLocalDate(this.campania.FECHA_DESDE),
        FechaHasta: safeLocalDate(this.campania.FECHA_HASTA)
      });
    }
    this.isEditing.set(!this.isEditing());
  }

  guardarEdicion() {
    if (this.todasOfsPesadas()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isUpdating.set(true);

    const fd = this.form.value.FechaDesde;
    const fh = this.form.value.FechaHasta;

    const datos = {
      NombreCampania: this.campania.NOMBRE,
      Descripcion: (this.form.value.Descripcion || '').trim(),
      FechaDesde: fd ? formatDate(fd, 'yyyy-MM-dd', 'en-US') : '',
      FechaHasta: fh ? formatDate(fh, 'yyyy-MM-dd', 'en-US') : ''
    };

    this.pesajeCampaniaService.actualizarCampania(this.campania.ID, datos).subscribe({
      next: (res) => {
        this.alertService.success('Actualizado', res.message);

        const estadoRespuesta =
          res?.ESTADO ??
          res?.estado ??
          res?.data?.ESTADO ??
          res?.data?.estado ??
          res?.campania?.ESTADO ??
          res?.campania?.estado;
        const nuevoEstado = estadoRespuesta ?? this.campania.ESTADO;
        const finalizada = this.esEstadoCampaniaFinalizado(nuevoEstado);

        const updatedCampania: Campania = {
          ...this.campania,
          NOMBRE: datos.NombreCampania,
          DESCRIPCION: datos.Descripcion,
          ESTADO: nuevoEstado,
          FECHA_DESDE: datos.FechaDesde ? datos.FechaDesde + 'T00:00:00' : '',
          FECHA_HASTA: datos.FechaHasta ? datos.FechaHasta + 'T00:00:00' : ''
        };

        this.campania = updatedCampania;
        this.isFinalizada.set(finalizada);
        if (finalizada) {
          this.isModalAgregarOpen.set(false);
        }
        this.isEditing.set(false);
        this.isUpdating.set(false);

        this.campaniaActualizada.emit(updatedCampania);
      },
      error: (err) => {
        this.alertService.error('Error', `❌ ${err.error?.message}\n${err.error?.error || ''}`);
        this.isUpdating.set(false);
      }
    });
  }
}

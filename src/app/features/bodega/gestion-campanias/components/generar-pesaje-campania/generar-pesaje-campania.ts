import { Component, inject, OnInit, signal, Signal, computed, ViewChild, ElementRef, Output, EventEmitter } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Header } from "../../../../../shared/header/header";
import { MatCard, MatCardContent } from '@angular/material/card';
import { ReactiveFormsModule, FormBuilder, FormGroup, FormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatAutocompleteModule, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { Table, TableColumn } from '../../../../../shared/table/table';
import { Modal } from '../../../../../shared/modal/modal';
import { CommonModule, formatDate } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { SweetAlertService } from '../../../../../shared/alert/services/sweet-alert.service';
import { ModalService } from '../../../../../shared/modal/services/modal.service';
import { MatProgressSpinner } from "@angular/material/progress-spinner";
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { ButtonLoader } from "../../../../../shared/button-loader/button-loader";
import { PesajeCampaniaService } from '../../services/pesaje-campania.service';
import { AgregarOfModal } from '../agregar-of-modal/agregar-of-modal';
import { BarcodeScanner } from '../../../../../shared/barcode-scanner/barcode-scanner';
import { ArticuloBusqueda } from '../../models/models';
import { of, timer } from 'rxjs';
import { catchError, distinctUntilChanged, finalize, switchMap, tap } from 'rxjs/operators';

@Component({
  selector: 'app-generar-pesaje-campania',
  imports: [
    MatCard,
    MatCardContent,
    ReactiveFormsModule,
    MatInputModule,
    MatButtonModule,
    MatAutocompleteModule,
    MatProgressSpinner,
    Table,
    CommonModule,
    FormsModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
    ButtonLoader,
    AgregarOfModal,
    BarcodeScanner
  ],
  templateUrl: './generar-pesaje-campania.html',
  styleUrl: './generar-pesaje-campania.scss',
})
export class GenerarPesajeCampania {
  @Output() campaniaCreada = new EventEmitter<void>();

  //DI
  private generarPesajeCampaniaService = inject(PesajeCampaniaService);
  private fb = inject(FormBuilder);
  private alertService = inject(SweetAlertService);
  public modalService = inject(ModalService);

  // signals
  isLoading = signal<boolean>(false);
  isSending = signal<boolean>(false);
  isSearchingArticulos = signal<boolean>(false);
  hasSearchedArticulos = signal<boolean>(false);
  isScannerArticuloOpen = signal<boolean>(false);
  articuloSeleccionado = signal<ArticuloBusqueda | null>(null);
  articulosFiltrados!: Signal<ArticuloBusqueda[]>;

  @ViewChild(MatAutocompleteTrigger) autoTrigger?: MatAutocompleteTrigger;

  form: FormGroup;

  // Table settings
  ordenesFabricacion = signal<any[]>([]);
  ofsExistentes = computed(() => this.ordenesFabricacion().map(o => o.DocNum));
  tableColumns: TableColumn[] = [
    { columnDef: 'DocNum', header: 'OF' },
    { columnDef: 'DOC_NUM_ST', header: 'ST', cell: (el: any) => el.DOC_NUM_ST ?? el.DocNumST ?? '—' },
    { columnDef: 'Lote', header: 'Lote' },
    { columnDef: 'Articulo', header: 'Articulo' },
    { columnDef: 'FechaInicio', header: 'Fecha de Inicio' },
    { columnDef: 'FechaFinalizacion', header: 'Fecha de Finalización' },
    { columnDef: 'FechaFabricacion', header: 'Fecha de Fabricación' },
    { columnDef: 'Acciones', header: 'Acciones' }
  ];

  displayedColumns = [...this.tableColumns.map(c => c.columnDef)];

  // Modal settings
  isModalOpen = false;

  constructor() {
    this.form = this.fb.group({
      nombreCampania: [''],
      descripcion: [''],
      fechaDesde: [''],
      fechaHasta: ['']
    });

    const nombreCampaniaControl = this.form.get('nombreCampania')!;

    const articulos$ = nombreCampaniaControl.valueChanges.pipe(
      distinctUntilChanged((prev, curr) => {
        if (prev === curr) return true;
        if (typeof prev === 'string' && typeof curr === 'string') {
          return prev.trim() === curr.trim();
        }
        return false;
      }),
      switchMap(value => {
        if (typeof value !== 'string') {
          this.isSearchingArticulos.set(false);
          this.hasSearchedArticulos.set(false);
          return of<ArticuloBusqueda[]>([]);
        }

        const termino = value.trim();
        if (termino.length <= 2) {
          this.isSearchingArticulos.set(false);
          this.hasSearchedArticulos.set(false);
          return of<ArticuloBusqueda[]>([]);
        }

        return timer(300).pipe(
          tap(() => {
            this.isSearchingArticulos.set(true);
            this.hasSearchedArticulos.set(false);
          }),
          switchMap(() =>
            this.generarPesajeCampaniaService.articulosFind(termino).pipe(
              tap(() => this.hasSearchedArticulos.set(true)),
              catchError((err) => {
                console.error('Error al buscar artículos:', err);
                return of<ArticuloBusqueda[]>([]);
              }),
              finalize(() => this.isSearchingArticulos.set(false))
            )
          )
        );
      })
    );

    this.articulosFiltrados = toSignal(articulos$, { initialValue: [] });
  }

  displayArticulo = (value: ArticuloBusqueda | string | null): string => {
    if (!value) return '';
    return typeof value === 'string' ? value : value.Articulo;
  };

  onArticuloSeleccionado(articulo: ArticuloBusqueda): void {
    const anterior = this.articuloSeleccionado();
    this.articuloSeleccionado.set(articulo);
    this.hasSearchedArticulos.set(false);
    setTimeout(() => {
      this.form.get('nombreCampania')?.setValue('');
    });

    if (anterior && anterior.CodArticulo !== articulo.CodArticulo && this.ordenesFabricacion().length > 0) {
      this.alertService.warning('Aviso', 'Se cambió el artículo semielaborado. Verifique las OFs agregadas en la lista.');
    }
  }

  quitarArticuloSeleccionado(): void {
    this.articuloSeleccionado.set(null);
  }

  getNombreCampaniaTexto(): string {
    const nombreBase = (this.articuloSeleccionado()?.Articulo || '').trim();
    if (!nombreBase) return '';
    const fechaCreacion = formatDate(new Date(), 'ddMMyyyy', 'en-US');
    return `${nombreBase} - ${fechaCreacion}`;
  }

  limpiarNombreCampania(): void {
    this.form.get('nombreCampania')?.setValue('');
  }

  getCodArticuloSeleccionado(): string {
    return (this.articuloSeleccionado()?.CodArticulo || '').trim();
  }

  abrirEscanerArticulo(): void {
    this.isScannerArticuloOpen.set(true);
  }

  cerrarEscanerArticulo(): void {
    this.isScannerArticuloOpen.set(false);
  }

  onArticuloEscaneado(valor: string): void {
    this.cerrarEscanerArticulo();
    const codigo = this.extraerCodigoArticulo(valor);
    if (!codigo) return;

    this.isSearchingArticulos.set(true);
    this.hasSearchedArticulos.set(false);

    this.generarPesajeCampaniaService
      .articulosFind(codigo)
      .pipe(finalize(() => this.isSearchingArticulos.set(false)))
      .subscribe({
        next: (articulos) => {
          const lista = articulos || [];
          const matchExacto = lista.find(
            a => a.CodArticulo?.trim().toLowerCase() === codigo.toLowerCase()
          );

          if (matchExacto || lista.length === 1) {
            this.onArticuloSeleccionado(matchExacto ?? lista[0]);
            return;
          }

          if (lista.length > 1) {
            this.form.get('nombreCampania')?.setValue(codigo);
            setTimeout(() => this.autoTrigger?.openPanel(), 50);
            return;
          }

          this.form.get('nombreCampania')?.setValue(codigo, { emitEvent: false });
          this.alertService.warning('Aviso', `No se encontró ningún artículo para "${codigo}".`);
        },
        error: (err) => {
          console.error('Error al buscar artículo escaneado:', err);
          this.alertService.error('Error', 'No se pudo consultar el artículo escaneado.');
        },
      });
  }

  private extraerCodigoArticulo(valor: string): string {
    const limpio = (valor || '').trim();
    if (!limpio) return '';

    if (/^https?:\/\//i.test(limpio)) {
      try {
        const url = new URL(limpio);
        const param =
          url.searchParams.get('codArticulo') ||
          url.searchParams.get('CodArticulo') ||
          url.searchParams.get('articulo');
        if (param?.trim()) {
          return param.trim();
        }
      } catch {
        // Si no es una URL válida, usar el texto escaneado completo
      }
    }

    return limpio;
  }

  abrirModal() {
    this.modalService.openModal();
  }

  cerrarModal() {
    this.modalService.closeModal();
  }

  agregarOF(ofDetalles: any | any[]) {
    const lista = Array.isArray(ofDetalles) ? ofDetalles : ofDetalles ? [ofDetalles] : [];
    if (lista.length === 0) return;

    const existentes = new Set(this.ordenesFabricacion().map(o => Number(o.DocNum)));
    const nuevas = lista.filter(o => !existentes.has(Number(o.DocNum)));

    if (nuevas.length === 0) {
      this.alertService.warning('Aviso', '✅ Las órdenes de fabricación seleccionadas ya existen en la lista');
      return;
    }

    this.ordenesFabricacion.update(items => [...items, ...nuevas]);
    this.cerrarModal();
  }

  guardarCampania() {
    const fd = this.form.value.fechaDesde;
    const fh = this.form.value.fechaHasta;

    let datos = {
      NombreCampania: this.getNombreCampaniaTexto(),
      CodArticulo: this.getCodArticuloSeleccionado(),
      Descripcion: (this.form.value.descripcion || '').trim(),
      FechaDesde: fd ? formatDate(fd, 'yyyy-MM-dd', 'en-US') : '',
      FechaHasta: fh ? formatDate(fh, 'yyyy-MM-dd', 'en-US') : '',
      OrdenesFabricacion: this.ordenesFabricacion()
    }
    console.log(datos);

    this.isSending.set(true);

    this.generarPesajeCampaniaService.crearCampania(datos).subscribe({
      next: (res) => {
        this.alertService.success('Éxito', res.message);
        this.form.reset();
        this.articuloSeleccionado.set(null);
        this.ordenesFabricacion.set([]);
        console.log(res);
        this.isSending.set(false);
        this.campaniaCreada.emit();
      },
      error: (err) => {
        this.alertService.error('Error', `❌ ${err.error.message}\n${err.error.error}`)
        console.error('Error al crear campaña:', err);
        this.isSending.set(false);
      }
    });
  }

  eliminarOF(element: any) {
    this.ordenesFabricacion.update(items => items.filter(item => item.DocNum !== element.DocNum));
  }
}

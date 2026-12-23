import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  EMPTY,
  Subject,
  catchError,
  distinctUntilChanged,
  finalize,
  map,
  merge,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import * as XLSX from 'xlsx';
import { SweetAlertService } from '../../../shared/alert/services/sweet-alert.service';
import { BarcodeScanner } from '../../../shared/barcode-scanner/barcode-scanner';
import { Header } from '../../../shared/header/header';
import { HelpModal } from '../../../shared/help-modal/help-modal';
import { Table, TableColumn } from '../../../shared/table/table';
import { ReporteFraccionamientoPesajeItem } from '../bodega.model';
import { BodegaService } from '../bodega.service';

@Component({
  selector: 'app-reporte-fraccionamiento-pesaje',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCard,
    MatCardContent,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    Header,
    HelpModal,
    Table,
    BarcodeScanner,
  ],
  templateUrl: './reporte-fraccionamiento-pesaje.html',
  styleUrl: './reporte-fraccionamiento-pesaje.scss',
})
export class ReporteFraccionamientoPesaje {
  private readonly bodegaService = inject(BodegaService);
  private readonly sweetAlert = inject(SweetAlertService);
  private readonly route = inject(ActivatedRoute);

  readonly ofControl = new FormControl<string>('', { nonNullable: true });
  readonly searchForm = new FormGroup({
    of: this.ofControl,
  });
  readonly filtroTextoControl = new FormControl<string>('', { nonNullable: true });

  private readonly immediateSearch$ = new Subject<string>();

  readonly filtroTexto = signal<string>('');
  readonly tipoSeleccionado = signal<string>('TODOS');
  readonly isSearching = signal<boolean>(false);
  readonly busquedaRealizada = signal<boolean>(false);
  readonly ofConsultada = signal<string>('');
  readonly scannerOpen = signal<boolean>(false);
  readonly registros = signal<ReporteFraccionamientoPesajeItem[]>([]);

  readonly columns: TableColumn[] = [
    { columnDef: 'Fecha', header: 'Fecha' },
    { columnDef: 'DOC_NUM_OF', header: 'N° OF' },
    { columnDef: 'NumTransferencia', header: 'N° Transferencia' },
    { columnDef: 'COD_ARTICULO', header: 'Cód. Artículo' },
    { columnDef: 'Componente', header: 'Componente' },
    { columnDef: 'LoteComponente', header: 'Lote Componente' },
    { columnDef: 'CANT_FRACCIONADA', header: 'Cantidad' },
    { columnDef: 'TIPO_TRANSFERENCIA', header: 'Tipo Transferencia' },
    { columnDef: 'UBICACION_DESDE', header: 'Ubicación Desde' },
    { columnDef: 'UBICACION_HASTA', header: 'Ubicación Hasta' },
  ];

  readonly displayedColumns: string[] = this.columns.map(c => c.columnDef);

  readonly tiposTransferencia = computed<string[]>(() => {
    const set = new Set<string>();
    for (const r of this.registros()) {
      const tipo = r.TIPO_TRANSFERENCIA != null ? String(r.TIPO_TRANSFERENCIA).trim() : '';
      if (tipo) {
        set.add(tipo);
      }
    }
    return Array.from(set);
  });

  readonly datosFiltrados = computed<ReporteFraccionamientoPesajeItem[]>(() => {
    const tipo = this.tipoSeleccionado();
    const texto = this.filtroTexto();

    return this.registros().filter(item => {
      if (tipo !== 'TODOS') {
        const itemTipo = item.TIPO_TRANSFERENCIA != null ? String(item.TIPO_TRANSFERENCIA).trim() : '';
        if (itemTipo !== tipo) {
          return false;
        }
      }

      if (!texto) {
        return true;
      }

      const campos = [
        item.Fecha,
        item.DOC_NUM_OF,
        item.NumTransferencia,
        item.COD_ARTICULO,
        item.Componente,
        item.LoteComponente,
        item.TIPO_TRANSFERENCIA,
        item.UBICACION_DESDE,
        item.UBICACION_HASTA,
      ];

      return campos.some(valor => valor != null && String(valor).toLowerCase().includes(texto));
    });
  });

  readonly componentesUnicos = computed<number>(() => {
    return new Set(this.datosFiltrados().map(r => r.COD_ARTICULO).filter(Boolean)).size;
  });

  readonly totalCantidadFraccionada = computed<number>(() => {
    return this.datosFiltrados().reduce((acc, r) => acc + this.parseCantidad(r.CANT_FRACCIONADA), 0);
  });

  constructor() {
    this.filtroTextoControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(value => this.filtroTexto.set(value.trim().toLowerCase()));

    const typedSearch$ = this.ofControl.valueChanges.pipe(
      map(value => (value || '').replace(/\D/g, '')),
      distinctUntilChanged(),
      map(termino => ({ termino, delayMs: 500 }))
    );

    const instantSearch$ = this.immediateSearch$.pipe(
      map(value => ({ termino: (value || '').replace(/\D/g, ''), delayMs: 0 }))
    );

    merge(typedSearch$, instantSearch$)
      .pipe(
        switchMap(({ termino, delayMs }) => {
          this.isSearching.set(false);

          if (termino.length < 3) {
            this.registros.set([]);
            this.ofConsultada.set('');
            this.busquedaRealizada.set(false);
            this.tipoSeleccionado.set('TODOS');
            this.filtroTextoControl.setValue('', { emitEvent: false });
            this.filtroTexto.set('');
            return EMPTY;
          }

          return timer(delayMs).pipe(
            tap(() => this.isSearching.set(true)),
            switchMap(() =>
              this.bodegaService.reporteFraccionamientoPesaje(termino).pipe(
                tap(res => {
                  const lista = Array.isArray(res)
                    ? res
                    : Array.isArray((res as unknown as { data?: ReporteFraccionamientoPesajeItem[] })?.data)
                      ? (res as unknown as { data: ReporteFraccionamientoPesajeItem[] }).data
                      : [];

                  this.registros.set([...lista]);
                  this.ofConsultada.set(termino);
                  this.busquedaRealizada.set(true);
                  this.tipoSeleccionado.set('TODOS');
                  this.filtroTextoControl.setValue('', { emitEvent: false });
                  this.filtroTexto.set('');
                }),
                catchError(err => {
                  console.error('Error al consultar reporte de fraccionamiento pesaje:', err);
                  this.registros.set([]);
                  this.ofConsultada.set(termino);
                  this.busquedaRealizada.set(true);
                  this.sweetAlert.error(
                    'Error',
                    err?.error?.message || err?.error?.title || 'No se pudo obtener el reporte de fraccionamiento y pesaje.'
                  );
                  return EMPTY;
                }),
                finalize(() => this.isSearching.set(false))
              )
            )
          );
        }),
        takeUntilDestroyed()
      )
      .subscribe();

    this.route.queryParamMap
      .pipe(
        map(params => (params.get('of') || '').replace(/\D/g, '')),
        distinctUntilChanged(),
        takeUntilDestroyed()
      )
      .subscribe(ofParam => {
        if (!ofParam) {
          return;
        }
        this.ofControl.setValue(ofParam, { emitEvent: false });
        if (ofParam.length >= 3) {
          this.immediateSearch$.next(ofParam);
        }
      });
  }

  onOfKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey) {
      return;
    }
    const allowedKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Enter',
      'Escape',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ];
    if (allowedKeys.includes(event.key) || /^\d$/.test(event.key)) {
      return;
    }
    event.preventDefault();
  }

  onOfInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const soloNumeros = input.value.replace(/\D/g, '');
    if (input.value !== soloNumeros) {
      input.value = soloNumeros;
    }
    if (this.ofControl.value !== soloNumeros) {
      this.ofControl.setValue(soloNumeros);
    }
  }

  buscarReporte(): void {
    const of = this.ofControl.value.replace(/\D/g, '');
    if (of.length >= 3) {
      this.immediateSearch$.next(of);
    }
  }

  actualizarTabla(): void {
    if (this.isSearching()) {
      return;
    }
    const of = (this.ofControl.value || this.ofConsultada()).replace(/\D/g, '');
    if (of.length >= 3) {
      this.immediateSearch$.next(of);
    }
  }

  limpiarBusqueda(): void {
    this.ofControl.setValue('');
    this.filtroTextoControl.setValue('', { emitEvent: false });
    this.filtroTexto.set('');
    this.tipoSeleccionado.set('TODOS');
    this.registros.set([]);
    this.ofConsultada.set('');
    this.busquedaRealizada.set(false);
    this.isSearching.set(false);
  }

  abrirEscaner(): void {
    this.scannerOpen.set(true);
  }

  cerrarEscaner(): void {
    this.scannerOpen.set(false);
  }

  onCodigoEscaneado(codigo: string): void {
    const soloNumeros = (codigo || '').replace(/\D/g, '');
    this.scannerOpen.set(false);
    if (soloNumeros.length < 3) {
      this.sweetAlert.warning(
        'Código no válido',
        'El código escaneado debe contener al menos 3 dígitos numéricos.'
      );
      return;
    }
    this.ofControl.setValue(soloNumeros, { emitEvent: false });
    this.immediateSearch$.next(soloNumeros);
  }

  seleccionarTipo(tipo: string): void {
    this.tipoSeleccionado.set(tipo);
  }

  onTipoChipChange(event: MatChipListboxChange): void {
    this.tipoSeleccionado.set(event.value || 'TODOS');
  }

  parseCantidad(valor: number | string | null | undefined): number {
    if (valor == null || valor === '') {
      return 0;
    }
    const num = Number(valor);
    return Number.isNaN(num) ? 0 : num;
  }

  formatCantidad(valor: number | string | null | undefined): string {
    const num = this.parseCantidad(valor);
    return Number(num.toFixed(6)).toString();
  }

  formatFecha(fecha: string | null | undefined): string {
    if (!fecha) {
      return '-';
    }
    const raw = String(fecha).trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?/);
    if (match) {
      const [, yyyy, mm, dd, hhmm] = match;
      return `${dd}/${mm}/${yyyy} ${hhmm}`;
    }
    return raw;
  }

  getTipoBadgeClass(tipo: string | null | undefined): string {
    const normalizado = (tipo || '')
      .toString()
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (normalizado === 'picking') {
      return 'badge-picking';
    }
    if (normalizado.includes('fraccionamiento')) {
      return 'badge-fraccionamiento';
    }
    if (normalizado.includes('devolucion')) {
      return 'badge-devolucion';
    }
    return 'badge-default';
  }

  exportarExcel(): void {
    const data = this.datosFiltrados();
    if (data.length === 0) {
      this.sweetAlert.warning('Atención', 'No hay datos para exportar.');
      return;
    }

    try {
      const rows = data.map(item => ({
        'Fecha': this.formatFecha(item.Fecha),
        'N° OF': item.DOC_NUM_OF ?? '',
        'N° Transferencia': item.NumTransferencia ?? '',
        'Cód. Artículo': item.COD_ARTICULO ?? '',
        'Componente': item.Componente ?? '',
        'Lote Componente': item.LoteComponente ?? '',
        'Cant. Fraccionada': this.parseCantidad(item.CANT_FRACCIONADA),
        'Tipo Transferencia': item.TIPO_TRANSFERENCIA ?? '',
        'Ubicación Desde': item.UBICACION_DESDE ?? '',
        'Ubicación Hasta': item.UBICACION_HASTA ?? '',
      }));

      const wb: XLSX.WorkBook = XLSX.utils.book_new();
      const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = this.calcularAnchoColumnas(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Fraccionamiento');

      const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8',
      });

      const fechaHoy = new Date().toISOString().slice(0, 10);
      const nombreArchivo = `Reporte_Fraccionamiento_OF_${this.ofConsultada()}_${fechaHoy}.xlsx`;
      saveAs(blob, nombreArchivo);

      this.sweetAlert.success('Reporte Exportado', `Se generó el archivo ${nombreArchivo} exitosamente.`);
    } catch (error) {
      console.error('Error al exportar a Excel:', error);
      this.sweetAlert.error('Error', 'Ocurrió un error al generar el reporte Excel.');
    }
  }

  exportarPdf(): void {
    const data = this.datosFiltrados();
    if (data.length === 0) {
      this.sweetAlert.warning('Atención', 'No hay datos para exportar.');
      return;
    }

    try {
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const fechaImpresion = new Date().toLocaleString('es-EC');

      doc.setFillColor(63, 81, 181);
      doc.rect(0, 0, pageWidth, 24, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('REPORTE DE FRACCIONAMIENTO PESAJE', 14, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`OF: ${this.ofConsultada()}`, 14, 18);
      doc.text(`Generado: ${fechaImpresion}`, pageWidth - 14, 11, { align: 'right' });
      doc.text(`Registros: ${data.length} | Total Fracc.: ${this.formatCantidad(this.totalCantidadFraccionada())}`, pageWidth - 14, 18, { align: 'right' });

      autoTable(doc, {
        startY: 30,
        theme: 'grid',
        headStyles: { fillColor: [63, 81, 181], textColor: 255, fontSize: 8, fontStyle: 'bold' },
        styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
        head: [[
          'Fecha',
          'N° OF',
          'N° Transferencia',
          'Cód. Artículo',
          'Componente',
          'Lote Componente',
          'Cant. Fraccionada',
          'Tipo Transferencia',
          'Ubicación Desde',
          'Ubicación Hasta',
        ]],
        columnStyles: {
          6: { halign: 'right' },
        },
        body: data.map(item => [
          this.formatFecha(item.Fecha),
          String(item.DOC_NUM_OF ?? '-'),
          String(item.NumTransferencia ?? '-'),
          item.COD_ARTICULO || '-',
          item.Componente || '-',
          item.LoteComponente || '-',
          this.formatCantidad(item.CANT_FRACCIONADA),
          item.TIPO_TRANSFERENCIA || '-',
          item.UBICACION_DESDE || '-',
          item.UBICACION_HASTA || '-',
        ]),
      });

      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Generado el: ${fechaImpresion}`, 14, pageHeight - 8);
        doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
      }

      const fechaHoy = new Date().toISOString().slice(0, 10);
      const nombreArchivo = `Reporte_Fraccionamiento_OF_${this.ofConsultada()}_${fechaHoy}.pdf`;
      doc.save(nombreArchivo);
    } catch (error) {
      console.error('Error al generar PDF:', error);
      this.sweetAlert.error('Error', 'Ocurrió un error al generar el reporte PDF.');
    }
  }

  private calcularAnchoColumnas(data: Record<string, unknown>[]): { wch: number }[] {
    if (!data || data.length === 0) return [];
    const keys = Object.keys(data[0]);
    return keys.map(key => {
      let maxLen = key.length;
      for (const row of data) {
        const val = row[key];
        const strVal = val != null ? String(val) : '';
        if (strVal.length > maxLen) {
          maxLen = strVal.length;
        }
      }
      return { wch: Math.min(Math.max(maxLen + 3, 12), 50) };
    });
  }
}

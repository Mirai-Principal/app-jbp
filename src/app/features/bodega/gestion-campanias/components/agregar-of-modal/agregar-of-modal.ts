import { Component, EventEmitter, inject, Output, ViewChild, ElementRef, signal, Input, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { Modal } from '../../../../../shared/modal/modal';
import { SweetAlertService } from '../../../../../shared/alert/services/sweet-alert.service';
import { PesajeCampaniaService } from '../../services/pesaje-campania.service';
import { BodegaService } from '../../../bodega.service';
import { OfLiberadaPesaje } from '../../../bodega.model';
import { BarcodeScanner } from '../../../../../shared/barcode-scanner/barcode-scanner';

@Component({
  selector: 'app-agregar-of-modal',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule, Modal,
    BarcodeScanner
  ],
  templateUrl: './agregar-of-modal.html',
  styleUrl: './agregar-of-modal.scss'
})
export class AgregarOfModal implements OnChanges, OnDestroy {
  @Input() isOpen = false;
  @Input() btnText = "Agregar OF";
  @Input() codArticulo = '';
  @Input() ofsExistentes: (number | string)[] = [];
  @Output() closeModal = new EventEmitter<void>();
  @Output() ofAgregada = new EventEmitter<any>();

  // DI
  private alertService = inject(SweetAlertService);
  private generarPesajeCampaniaService = inject(PesajeCampaniaService);
  private bodegaService = inject(BodegaService);

  searchNumOf = '';
  ofDetails = signal<any | null>(null);
  isLoading = signal(false);
  ofsLiberadas = signal<OfLiberadaPesaje[]>([]);
  isLoadingOfs = signal(false);
  selectedOfNum = signal<number | null>(null);
  isScannerOpen = signal(false);

  private ofsSub?: Subscription;
  private buscarOfSub?: Subscription;

  @ViewChild('searchInput') searchInput!: ElementRef<HTMLInputElement>;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']) {
      if (this.isOpen) {
        this.onOpen();
      } else {
        this.isScannerOpen.set(false);
        this.ofsSub?.unsubscribe();
        this.buscarOfSub?.unsubscribe();
      }
      return;
    }

    if (changes['codArticulo'] && this.isOpen) {
      const codigo = this.codArticulo?.trim();
      if (codigo) {
        this.cargarOfsLiberadas(codigo);
      } else {
        this.ofsLiberadas.set([]);
      }
    }
  }

  ngOnDestroy(): void {
    this.isScannerOpen.set(false);
    this.ofsSub?.unsubscribe();
    this.buscarOfSub?.unsubscribe();
  }

  onOpen() {
    this.searchNumOf = '';
    this.ofDetails.set(null);
    this.selectedOfNum.set(null);
    this.ofsLiberadas.set([]);
    this.isScannerOpen.set(false);

    const codigo = this.codArticulo?.trim();
    if (codigo) {
      this.cargarOfsLiberadas(codigo);
    }

    setTimeout(() => {
      this.searchInput?.nativeElement?.focus();
    }, 100);
  }

  cargarOfsLiberadas(codArticulo: string) {
    const codigo = codArticulo?.trim();
    if (!codigo) return;

    this.ofsSub?.unsubscribe();
    this.isLoadingOfs.set(true);
    this.ofsLiberadas.set([]);

    this.ofsSub = this.bodegaService.getOfLiberadasPesaje(codigo)
      .pipe(finalize(() => this.isLoadingOfs.set(false)))
      .subscribe({
        next: (res) => {
          this.ofsLiberadas.set(res || []);
        },
        error: (err) => {
          console.error('Error al obtener OFs liberadas:', err);
          this.alertService.error(
            'Error',
            `❌ ${err?.error?.message || 'No se pudieron obtener las OFs liberadas'}${err?.error?.error ? '\n' + err.error.error : ''}`
          );
        }
      });
  }

  esOfExistente(numOf: number): boolean {
    return this.ofsExistentes.some(existing => Number(existing) === Number(numOf));
  }

  seleccionarOfLiberada(ofItem: OfLiberadaPesaje) {
    if (this.esOfExistente(ofItem.NumOrdenFabricacion)) {
      this.alertService.warning('Aviso', '✅ La orden de fabricacion ya existe en la lista');
      return;
    }
    this.selectedOfNum.set(ofItem.NumOrdenFabricacion);
    this.searchNumOf = String(ofItem.NumOrdenFabricacion);
    this.buscarOF();
  }

  buscarOF() {
    if (this.searchNumOf) {
      this.buscarOfSub?.unsubscribe();
      this.isLoading.set(true);
      this.buscarOfSub = this.generarPesajeCampaniaService.buscarOF(Number(this.searchNumOf)).subscribe({
        next: (res) => {
          if (res.length === 0) {
            this.alertService.warning('Aviso', 'No se encontro la orden de fabricacion');
            this.isLoading.set(false);
            this.searchNumOf = '';
            return;
          }

          let ofData = res[0];
          //obtener solo la fecha
          if (ofData?.FechaFabricacion) {
            ofData.FechaFabricacion = ofData.FechaFabricacion.split('T')[0];
          }
          if (ofData?.FechaFinalizacion) {
            ofData.FechaFinalizacion = ofData.FechaFinalizacion.split('T')[0];
          }
          if (ofData?.FechaInicio) {
            ofData.FechaInicio = ofData.FechaInicio.split('T')[0];
          }

          this.ofDetails.set(ofData);
          this.isLoading.set(false);
        },
        error: (err) => {
          this.alertService.error(
            'Error',
            `❌ ${err?.error?.message || 'Error al buscar la OF'}${err?.error?.error ? '\n' + err.error.error : ''}`
          );
          console.error('Error al buscar OF:', err);
          this.isLoading.set(false);
        }
      });
    }
  }

  onPaste() {
    setTimeout(() => {
      this.buscarOF();
    }, 10);
  }

  abrirEscanerOf() {
    this.isScannerOpen.set(true);
  }

  cerrarEscanerOf() {
    this.isScannerOpen.set(false);
  }

  onOfEscaneada(valor: string) {
    this.cerrarEscanerOf();
    const numOf = this.extraerNumeroOf(valor);
    if (!numOf) {
      this.alertService.warning('Aviso', 'El código escaneado no contiene un número de OF válido.');
      return;
    }

    if (this.esOfExistente(Number(numOf))) {
      this.alertService.warning('Aviso', '✅ La orden de fabricacion ya existe en la lista');
      return;
    }

    this.searchNumOf = numOf;
    this.selectedOfNum.set(Number(numOf));
    this.buscarOF();
  }

  private extraerNumeroOf(valor: string): string {
    const limpio = (valor || '').trim();
    if (!limpio) return '';

    if (/^https?:\/\//i.test(limpio)) {
      try {
        const url = new URL(limpio);
        const param =
          url.searchParams.get('of') ||
          url.searchParams.get('OF') ||
          url.searchParams.get('nroOf') ||
          url.searchParams.get('docNum') ||
          url.searchParams.get('DocNum');
        if (param?.trim()) {
          const soloDigitos = param.trim().match(/\d+/);
          if (soloDigitos) return soloDigitos[0];
        }
      } catch {
        // Ignorar URL inválida y continuar con extracción directa
      }
    }

    if (/^\d+$/.test(limpio)) {
      return limpio;
    }

    const match = limpio.match(/\d+/);
    return match ? match[0] : '';
  }

  agregarOF() {
    if (this.ofDetails()) {
      this.ofAgregada.emit(this.ofDetails());
      this.searchNumOf = '';
      this.ofDetails.set(null);
      this.selectedOfNum.set(null);
    }
  }
}

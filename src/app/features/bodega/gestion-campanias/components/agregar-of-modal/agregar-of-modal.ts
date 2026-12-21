import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { Modal } from '../../../../../shared/modal/modal';
import { SweetAlertService } from '../../../../../shared/alert/services/sweet-alert.service';
import { PesajeCampaniaService } from '../../services/pesaje-campania.service';
import { BodegaService } from '../../../bodega.service';
import { OfLiberadaPesaje } from '../../../bodega.model';

@Component({
  selector: 'app-agregar-of-modal',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressSpinnerModule,
    Modal,
  ],
  templateUrl: './agregar-of-modal.html',
  styleUrl: './agregar-of-modal.scss',
})
export class AgregarOfModal implements OnChanges, OnDestroy {
  @Input() isOpen = false;
  @Input() btnText = 'Agregar OF';
  @Input() codArticulo = '';
  @Input() ofsExistentes: (number | string)[] = [];
  @Output() closeModal = new EventEmitter<void>();
  @Output() ofAgregada = new EventEmitter<any[]>();

  // DI
  private alertService = inject(SweetAlertService);
  private generarPesajeCampaniaService = inject(PesajeCampaniaService);
  private bodegaService = inject(BodegaService);

  ofsLiberadas = signal<OfLiberadaPesaje[]>([]);
  isLoadingOfs = signal(false);
  isAdding = signal(false);
  selectedOfNums = signal<number[]>([]);

  ofsDisponibles = computed(() =>
    this.ofsLiberadas().filter(item => !this.esOfExistente(item.NumOrdenFabricacion))
  );
  todasSeleccionadas = computed(
    () =>
      this.ofsDisponibles().length > 0 &&
      this.selectedOfNums().length === this.ofsDisponibles().length
  );
  algunasSeleccionadas = computed(
    () =>
      this.selectedOfNums().length > 0 &&
      this.selectedOfNums().length < this.ofsDisponibles().length
  );

  private ofsSub?: Subscription;
  private agregarSub?: Subscription;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['isOpen']) {
      if (this.isOpen) {
        this.onOpen();
      } else {
        this.ofsSub?.unsubscribe();
        this.agregarSub?.unsubscribe();
        this.selectedOfNums.set([]);
        this.isAdding.set(false);
      }
      return;
    }

    if (changes['codArticulo'] && this.isOpen) {
      const codigo = this.codArticulo?.trim();
      if (codigo) {
        this.cargarOfsLiberadas(codigo);
      } else {
        this.ofsLiberadas.set([]);
        this.selectedOfNums.set([]);
      }
    }
  }

  ngOnDestroy(): void {
    this.ofsSub?.unsubscribe();
    this.agregarSub?.unsubscribe();
  }

  onOpen(): void {
    this.ofsLiberadas.set([]);
    this.selectedOfNums.set([]);
    this.isAdding.set(false);

    const codigo = this.codArticulo?.trim();
    if (codigo) {
      this.cargarOfsLiberadas(codigo);
    }
  }

  cargarOfsLiberadas(codArticulo: string): void {
    const codigo = codArticulo?.trim();
    if (!codigo) return;

    this.ofsSub?.unsubscribe();
    this.isLoadingOfs.set(true);
    this.ofsLiberadas.set([]);
    this.selectedOfNums.set([]);

    this.ofsSub = this.bodegaService
      .getOfLiberadasPesaje(codigo)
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
        },
      });
  }

  esOfExistente(numOf: number): boolean {
    return this.ofsExistentes.some(existing => Number(existing) === Number(numOf));
  }

  estaSeleccionada(numOf: number): boolean {
    return this.selectedOfNums().some(n => Number(n) === Number(numOf));
  }

  toggleSeleccion(ofItem: OfLiberadaPesaje): void {
    if (this.esOfExistente(ofItem.NumOrdenFabricacion) || this.isAdding()) return;

    const num = Number(ofItem.NumOrdenFabricacion);
    this.selectedOfNums.update(actuales =>
      actuales.includes(num) ? actuales.filter(n => n !== num) : [...actuales, num]
    );
  }

  toggleSeleccionarTodas(checked: boolean): void {
    if (this.isAdding()) return;
    if (checked) {
      this.selectedOfNums.set(this.ofsDisponibles().map(item => Number(item.NumOrdenFabricacion)));
    } else {
      this.selectedOfNums.set([]);
    }
  }

  agregarOFs(): void {
    const seleccionadas = this.selectedOfNums();
    if (seleccionadas.length === 0 || this.isAdding()) return;

    this.agregarSub?.unsubscribe();
    this.isAdding.set(true);

    this.agregarSub = this.generarPesajeCampaniaService
      .buscarOF(seleccionadas)
      .pipe(finalize(() => this.isAdding.set(false)))
      .subscribe({
        next: (res) => {
          const lista = Array.isArray(res) ? res : [];

          for (const data of lista) {
            if (data?.FechaFabricacion) {
              data.FechaFabricacion = data.FechaFabricacion.split('T')[0];
            }
            if (data?.FechaFinalizacion) {
              data.FechaFinalizacion = data.FechaFinalizacion.split('T')[0];
            }
            if (data?.FechaInicio) {
              data.FechaInicio = data.FechaInicio.split('T')[0];
            }
          }

          const devueltas = new Set(lista.map(item => Number(item?.DocNum)));
          const noEncontradas = seleccionadas.filter(num => !devueltas.has(num));

          if (noEncontradas.length > 0) {
            this.alertService.warning(
              'Aviso',
              `No se pudo obtener el detalle de las siguientes OFs: ${noEncontradas.join(', ')}`
            );
          }

          if (lista.length > 0) {
            this.selectedOfNums.set([]);
            this.ofAgregada.emit(lista);
          }
        },
        error: (err) => {
          console.error('Error al obtener OFs seleccionadas:', err);
          this.alertService.error(
            'Error',
            `❌ ${err?.error?.message || 'Error al obtener las OFs seleccionadas'}${err?.error?.error ? '\n' + err.error.error : ''}`
          );
        },
      });
  }
}

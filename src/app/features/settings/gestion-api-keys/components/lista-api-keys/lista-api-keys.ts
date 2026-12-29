import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { finalize } from 'rxjs/operators';
import { UserService } from '../../../../../core/services/user.service';
import { SweetAlertService } from '../../../../../shared/alert/services/sweet-alert.service';
import { LoaderPage } from '../../../../../shared/loader-page/loader-page';
import { Modal } from '../../../../../shared/modal/modal';
import { ApiKeyRecord } from '../../gestion-api-keys.model';
import { GestionApiKeysService } from '../../gestion-api-keys.service';
import { FormApiKey } from '../form-api-key/form-api-key';

export type EstadoApiKey = 'ACTIVA' | 'EXPIRADA' | 'REVOCADA';

interface ResultadoValidacion {
  valid: boolean;
  message: string;
  record?: ApiKeyRecord;
}

@Component({
  selector: 'app-lista-api-keys',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    LoaderPage,
    Modal,
    FormApiKey,
  ],
  providers: [DatePipe],
  templateUrl: './lista-api-keys.html',
  styleUrl: './lista-api-keys.scss',
})
export class ListaApiKeys implements OnInit {
  private readonly apiKeysService = inject(GestionApiKeysService);
  private readonly sweetAlert = inject(SweetAlertService);
  private readonly userService = inject(UserService);
  private readonly datePipe = inject(DatePipe);

  readonly apiKeys = signal<ApiKeyRecord[]>([]);
  readonly isLoading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly filtroAmbiente = signal<string>('TODOS');
  readonly terminoBusqueda = signal<string>('');
  readonly procesandoId = signal<number | null>(null);

  // Modal Crear / Editar
  readonly isFormModalOpen = signal<boolean>(false);
  readonly apiKeyEditando = signal<ApiKeyRecord | null>(null);
  readonly bloqueoCierreModalCrear = signal<boolean>(false);

  // Modal Revocar
  readonly isRevocarModalOpen = signal<boolean>(false);
  readonly apiKeyRevocando = signal<ApiKeyRecord | null>(null);
  readonly procesandoRevocacion = signal<boolean>(false);
  motivoRevocacion = '';

  // Modal Probar / Validar
  readonly isValidarModalOpen = signal<boolean>(false);
  readonly validandoClave = signal<boolean>(false);
  readonly resultadoValidacion = signal<ResultadoValidacion | null>(null);
  readonly ambientesFiltroValidacion = ['production', 'sfa', 'dev', 'localhost'];
  claveAValidar = '';
  ambienteValidar = '';

  readonly searchControl = new FormControl('', { nonNullable: true });

  readonly ambientesDisponibles = computed<string[]>(() => {
    const unicos = new Set(
      this.apiKeys()
        .map((item) => item.AMBIENTE?.trim())
        .filter((amb): amb is string => Boolean(amb)),
    );
    return ['TODOS', ...Array.from(unicos).sort((a, b) => a.localeCompare(b))];
  });

  readonly totalActivas = computed(
    () => this.apiKeys().filter((item) => this.getEstado(item) === 'ACTIVA').length,
  );

  readonly totalInactivas = computed(() => this.apiKeys().length - this.totalActivas());

  readonly apiKeysFiltradas = computed<ApiKeyRecord[]>(() => {
    const ambiente = this.filtroAmbiente();
    const termino = this.terminoBusqueda().trim().toLowerCase();

    return this.apiKeys().filter((item) => {
      const coincideAmbiente =
        ambiente === 'TODOS' || item.AMBIENTE?.trim().toLowerCase() === ambiente.toLowerCase();

      if (!coincideAmbiente) {
        return false;
      }

      if (!termino) {
        return true;
      }

      return [item.NOMBRE, item.DESCRIPCION, item.KEY_PREFIX, item.AMBIENTE, item.CREADO_POR]
        .filter((campo): campo is string => Boolean(campo))
        .some((campo) => campo.toLowerCase().includes(termino));
    });
  });

  constructor() {
    this.searchControl.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => this.terminoBusqueda.set(value));
  }

  ngOnInit(): void {
    this.cargarApiKeys();
  }

  cargarApiKeys(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.apiKeysService
      .getApiKeys()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: (data) => {
          this.apiKeys.set(data);
          const ambActual = this.filtroAmbiente();
          if (ambActual !== 'TODOS' && !data.some((item) => item.AMBIENTE?.trim() === ambActual)) {
            this.filtroAmbiente.set('TODOS');
          }
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.error ||
            err?.message ||
            'No se pudieron cargar las API Keys.';
          console.error('Error al obtener API Keys:', err);
          this.errorMessage.set(msg);
          this.sweetAlert.error('Error', msg);
        },
      });
  }

  // ===== Crear / Editar =====
  abrirModalCrear(): void {
    this.apiKeyEditando.set(null);
    this.bloqueoCierreModalCrear.set(false);
    this.isFormModalOpen.set(true);
  }

  abrirModalEditar(item: ApiKeyRecord): void {
    this.apiKeyEditando.set(item);
    this.bloqueoCierreModalCrear.set(false);
    this.isFormModalOpen.set(true);
  }

  cerrarModalForm(): void {
    this.isFormModalOpen.set(false);
    this.apiKeyEditando.set(null);
    this.bloqueoCierreModalCrear.set(false);
  }

  onClaveGeneradaVisibleChange(visible: boolean): void {
    this.bloqueoCierreModalCrear.set(visible);
  }

  onApiKeyGuardada(): void {
    this.cargarApiKeys();
  }

  // ===== Revocar =====
  abrirModalRevocar(item: ApiKeyRecord): void {
    this.apiKeyRevocando.set(item);
    this.motivoRevocacion = '';
    this.isRevocarModalOpen.set(true);
  }

  cerrarModalRevocar(): void {
    if (this.procesandoRevocacion()) {
      return;
    }
    this.isRevocarModalOpen.set(false);
    this.apiKeyRevocando.set(null);
    this.motivoRevocacion = '';
  }

  confirmarRevocacion(): void {
    const item = this.apiKeyRevocando();
    if (!item || this.procesandoRevocacion()) {
      return;
    }

    const revocadoPor =
      this.userService.currentUserValue?.Nombre || localStorage.getItem('Nombre') || null;

    this.procesandoRevocacion.set(true);
    this.apiKeysService
      .revokeApiKey(item.ID, {
        revocadoPor,
        motivoRevocacion: this.motivoRevocacion.trim() || null,
      })
      .pipe(finalize(() => this.procesandoRevocacion.set(false)))
      .subscribe({
        next: () => {
          this.isRevocarModalOpen.set(false);
          this.apiKeyRevocando.set(null);
          this.motivoRevocacion = '';
          this.sweetAlert.success('Revocada', `La API Key "${item.NOMBRE}" ha sido revocada.`);
          this.cargarApiKeys();
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.error ||
            err?.message ||
            'No se pudo revocar la API Key.';
          this.sweetAlert.error('Error al revocar', msg);
        },
      });
  }

  // ===== Reactivar =====
  reactivarApiKey(item: ApiKeyRecord): void {
    if (this.procesandoId() !== null) {
      return;
    }

    this.sweetAlert
      .confirm({
        title: '¿Reactivar API Key?',
        message: `¿Deseas volver a activar la API Key "${item.NOMBRE}" (${item.KEY_PREFIX}…)?`,
        type: 'info',
        confirmButtonText: 'Sí, reactivar',
        cancelButtonText: 'Cancelar',
      })
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.procesandoId.set(item.ID);
        this.apiKeysService
          .updateApiKey(item.ID, { activo: true })
          .pipe(finalize(() => this.procesandoId.set(null)))
          .subscribe({
            next: () => {
              this.sweetAlert.success(
                'Reactivada',
                `La API Key "${item.NOMBRE}" está activa nuevamente.`,
              );
              this.cargarApiKeys();
            },
            error: (err) => {
              const msg =
                err?.error?.message ||
                err?.error?.error ||
                err?.message ||
                'No se pudo reactivar la API Key.';
              this.sweetAlert.error('Error al reactivar', msg);
            },
          });
      });
  }

  // ===== Eliminar =====
  eliminarApiKey(item: ApiKeyRecord): void {
    if (this.procesandoId() !== null) {
      return;
    }

    this.sweetAlert
      .confirm({
        title: '¿Eliminar API Key permanentemente?',
        message: `Esta acción eliminará de forma definitiva la API Key "${item.NOMBRE}" (${item.KEY_PREFIX}…). Si solo deseas deshabilitarla temporalmente, usa "Revocar".`,
        type: 'warning',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar',
      })
      .subscribe((confirmed) => {
        if (!confirmed) {
          return;
        }

        this.procesandoId.set(item.ID);
        this.apiKeysService
          .deleteApiKey(item.ID)
          .pipe(finalize(() => this.procesandoId.set(null)))
          .subscribe({
            next: () => {
              this.sweetAlert.success(
                'Eliminada',
                `La API Key "${item.NOMBRE}" fue eliminada correctamente.`,
              );
              this.cargarApiKeys();
            },
            error: (err) => {
              const msg =
                err?.error?.message ||
                err?.error?.error ||
                err?.message ||
                'No se pudo eliminar la API Key.';
              this.sweetAlert.error('Error al eliminar', msg);
            },
          });
      });
  }

  // ===== Probar / Validar =====
  abrirModalValidar(): void {
    this.claveAValidar = '';
    this.ambienteValidar = '';
    this.resultadoValidacion.set(null);
    this.isValidarModalOpen.set(true);
  }

  cerrarModalValidar(): void {
    if (this.validandoClave()) {
      return;
    }
    this.isValidarModalOpen.set(false);
    this.resultadoValidacion.set(null);
  }

  ejecutarValidacion(): void {
    const apiKey = this.claveAValidar.trim();
    if (!apiKey) {
      this.resultadoValidacion.set({
        valid: false,
        message: 'Ingresa una API Key para validar.',
      });
      return;
    }

    this.validandoClave.set(true);
    this.resultadoValidacion.set(null);

    this.apiKeysService
      .validateApiKey({
        apiKey,
        ...(this.ambienteValidar ? { ambiente: this.ambienteValidar } : {}),
      })
      .pipe(finalize(() => this.validandoClave.set(false)))
      .subscribe({
        next: (res) => {
          this.resultadoValidacion.set({
            valid: Boolean(res?.valid),
            message: res?.valid ? 'API Key válida y activa.' : res?.message || 'API Key inválida.',
            record: res?.data,
          });
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.error ||
            err?.message ||
            'API Key inválida, revocada o expirada.';
          this.resultadoValidacion.set({
            valid: false,
            message: msg,
          });
        },
      });
  }

  // ===== Filtros y helpers =====
  onFiltroAmbienteChange(event: MatChipListboxChange): void {
    const valor = (event.value as string | undefined) || 'TODOS';
    this.filtroAmbiente.set(valor);
    if (!event.value) {
      event.source.value = 'TODOS';
    }
  }

  limpiarBusqueda(): void {
    this.searchControl.setValue('');
  }

  getEstado(item: ApiKeyRecord): EstadoApiKey {
    if (!item.ACTIVO) {
      return 'REVOCADA';
    }
    if (item.EXPIRA_EN) {
      const fechaExp = this.parseHanaDate(item.EXPIRA_EN);
      if (fechaExp && fechaExp.getTime() <= Date.now()) {
        return 'EXPIRADA';
      }
    }
    return 'ACTIVA';
  }

  getEstadoLabel(estado: EstadoApiKey): string {
    switch (estado) {
      case 'ACTIVA':
        return 'Activa';
      case 'EXPIRADA':
        return 'Expirada';
      case 'REVOCADA':
        return 'Revocada';
    }
  }

  formatearFecha(fecha?: string | null, fallback = '—'): string {
    if (!fecha) {
      return fallback;
    }
    const parsed = this.parseHanaDate(fecha);
    if (!parsed) {
      return String(fecha);
    }
    return this.datePipe.transform(parsed, 'dd/MM/yyyy HH:mm') || fallback;
  }

  private parseHanaDate(raw: string): Date | null {
    const limpio = String(raw).trim();
    if (!limpio) {
      return null;
    }
    // Normaliza formato TIMESTAMP de SAP HANA ("YYYY-MM-DD HH:mm:ss.fffffffff")
    const normalizado = limpio
      .replace(' ', 'T')
      .replace(/(\.\d{3})\d+/, '$1');
    const date = new Date(normalizado);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}

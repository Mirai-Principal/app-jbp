import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { finalize } from 'rxjs/operators';
import { UserService } from '../../../../../core/services/user.service';
import { SweetAlertService } from '../../../../../shared/alert/services/sweet-alert.service';
import { ApiKeyRecord, CreateApiKeyResult } from '../../gestion-api-keys.model';
import { GestionApiKeysService } from '../../gestion-api-keys.service';

@Component({
  selector: 'app-form-api-key',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './form-api-key.html',
  styleUrl: './form-api-key.scss',
})
export class FormApiKey implements OnChanges, OnDestroy {
  @Input() apiKeyToEdit: ApiKeyRecord | null = null;
  @Output() guardado = new EventEmitter<void>();
  @Output() cancelar = new EventEmitter<void>();
  @Output() claveGeneradaVisibleChange = new EventEmitter<boolean>();

  private readonly fb = inject(FormBuilder);
  private readonly apiKeysService = inject(GestionApiKeysService);
  private readonly sweetAlert = inject(SweetAlertService);
  private readonly userService = inject(UserService);

  readonly ambientes = ['production', 'sfa', 'dev', 'localhost'];
  readonly guardando = signal<boolean>(false);
  readonly claveGenerada = signal<CreateApiKeyResult | null>(null);
  readonly copyState = signal<'idle' | 'copied' | 'failed'>('idle');
  readonly copyStatusMessage = signal<string>('');

  private copyResetTimer?: ReturnType<typeof setTimeout>;
  private lastCopyAnnouncement = '';

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    descripcion: ['', [Validators.maxLength(255)]],
    ambiente: ['production', [Validators.required]],
    expiraEn: [''],
  });

  get esEdicion(): boolean {
    return this.apiKeyToEdit !== null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['apiKeyToEdit']) {
      this.limpiarClaveGenerada();
      if (this.apiKeyToEdit) {
        const expiraDate = this.apiKeyToEdit.EXPIRA_EN
          ? String(this.apiKeyToEdit.EXPIRA_EN).slice(0, 10)
          : '';
        this.form.reset({
          nombre: this.apiKeyToEdit.NOMBRE ?? '',
          descripcion: this.apiKeyToEdit.DESCRIPCION ?? '',
          ambiente: this.apiKeyToEdit.AMBIENTE ?? 'production',
          expiraEn: expiraDate,
        });
      } else {
        this.form.reset({
          nombre: '',
          descripcion: '',
          ambiente: 'production',
          expiraEn: '',
        });
      }
    }
  }

  ngOnDestroy(): void {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
    }
  }

  onSubmit(): void {
    if (this.form.invalid || this.guardando()) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const expiraEn = raw.expiraEn.trim() ? `${raw.expiraEn.trim()}T23:59:59Z` : null;
    const descripcion = raw.descripcion.trim() || null;

    this.guardando.set(true);

    if (this.apiKeyToEdit) {
      this.apiKeysService
        .updateApiKey(this.apiKeyToEdit.ID, {
          nombre: raw.nombre.trim(),
          descripcion,
          ambiente: raw.ambiente,
          expiraEn,
        })
        .pipe(finalize(() => this.guardando.set(false)))
        .subscribe({
          next: () => {
            this.sweetAlert.success('Actualizada', 'La API Key se actualizó correctamente.');
            this.guardado.emit();
            this.cancelar.emit();
          },
          error: (err) => {
            const msg =
              err?.error?.message ||
              err?.error?.error ||
              err?.message ||
              'No se pudo actualizar la API Key.';
            this.sweetAlert.error('Error al actualizar', msg);
          },
        });
      return;
    }

    const creadoPor =
      this.userService.currentUserValue?.Nombre || localStorage.getItem('Nombre') || null;

    this.apiKeysService
      .createApiKey({
        nombre: raw.nombre.trim(),
        descripcion,
        ambiente: raw.ambiente,
        expiraEn,
        creadoPor,
      })
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: (result) => {
          this.claveGenerada.set(result);
          this.resetCopyFeedback();
          this.claveGeneradaVisibleChange.emit(true);
          this.guardado.emit();
        },
        error: (err) => {
          const msg =
            err?.error?.message ||
            err?.error?.error ||
            err?.message ||
            'No se pudo generar la API Key.';
          this.sweetAlert.error('Error al crear API Key', msg);
        },
      });
  }

  async copiarApiKey(): Promise<void> {
    const text = this.claveGenerada()?.apiKey?.trim();
    if (!text) {
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (!this.legacyCopy(text)) {
        throw new Error('Copy failed');
      }
      this.reportCopy(true);
    } catch {
      if (this.legacyCopy(text)) {
        this.reportCopy(true);
      } else {
        this.reportCopy(false);
      }
    }
  }

  onCancelar(): void {
    this.limpiarClaveGenerada();
    this.cancelar.emit();
  }

  cerrarDespuesDeCrear(): void {
    this.limpiarClaveGenerada();
    this.cancelar.emit();
  }

  private limpiarClaveGenerada(): void {
    const habiaClave = this.claveGenerada() !== null;
    this.claveGenerada.set(null);
    this.resetCopyFeedback();
    if (habiaClave) {
      this.claveGeneradaVisibleChange.emit(false);
    }
  }

  private resetCopyFeedback(): void {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = undefined;
    }
    this.copyState.set('idle');
    this.copyStatusMessage.set('');
  }

  private reportCopy(ok: boolean): void {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
    }

    let message = ok ? 'API Key copiada al portapapeles' : 'No se pudo copiar. Selecciónala manualmente.';
    if (message === this.lastCopyAnnouncement) {
      message += '\u00A0';
    }
    this.lastCopyAnnouncement = message;

    this.copyState.set(ok ? 'copied' : 'failed');
    this.copyStatusMessage.set('');
    requestAnimationFrame(() => {
      this.copyStatusMessage.set(message);
    });

    this.copyResetTimer = setTimeout(() => {
      this.copyState.set('idle');
      this.copyStatusMessage.set('');
    }, 2500);
  }

  private legacyCopy(text: string): boolean {
    const previousFocus = document.activeElement as HTMLElement | null;
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      previousFocus?.focus({ preventScroll: true });
    }
  }
}

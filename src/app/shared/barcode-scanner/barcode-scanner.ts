import { CommonModule } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import type { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Modal } from '../modal/modal';

export type ScannerMode = 'all' | 'qr' | 'barcode';

interface CameraOption {
  id: string;
  label: string;
}

let nextScannerId = 0;

@Component({
  selector: 'app-barcode-scanner',
  imports: [
    CommonModule,
    MatCard,
    MatCardContent,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatFormFieldModule,
    Modal,
  ],
  templateUrl: './barcode-scanner.html',
  styleUrl: './barcode-scanner.scss',
})
export class BarcodeScanner implements OnDestroy {
  isOpen = input<boolean>(false);
  title = input<string>('Escanear código QR / Barras');
  subtitle = input<string>('Apunta la cámara al código QR o código de barras');
  mode = input<ScannerMode>('all');
  closeOnScan = input<boolean>(true);

  scanned = output<string>();
  closed = output<void>();

  readonly readerId = `barcode-scanner-reader-${++nextScannerId}`;

  isStarting = signal(false);
  isScanning = signal(false);
  isScanningFile = signal(false);
  errorMessage = signal<string | null>(null);
  cameras = signal<CameraOption[]>([]);
  selectedCameraId = signal<string | null>(null);
  torchSupported = signal(false);
  torchOn = signal(false);

  private html5QrCode: Html5Qrcode | null = null;
  private startTimer: ReturnType<typeof setTimeout> | null = null;
  private sessionToken = 0;

  constructor() {
    effect(() => {
      const open = this.isOpen();
      this.clearStartTimer();

      if (open) {
        const token = ++this.sessionToken;
        this.errorMessage.set(null);
        this.startTimer = setTimeout(() => {
          void this.iniciarEscaner(undefined, token);
        }, 80);
      } else {
        this.sessionToken++;
        void this.detenerEscaner();
      }
    });
  }

  ngOnDestroy(): void {
    this.sessionToken++;
    this.clearStartTimer();
    void this.detenerEscaner();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isOpen()) {
      this.cerrar();
    }
  }

  cerrar(): void {
    this.sessionToken++;
    this.clearStartTimer();
    void this.detenerEscaner();
    this.closed.emit();
  }

  reintentar(): void {
    const token = ++this.sessionToken;
    void this.iniciarEscaner(this.selectedCameraId() ?? undefined, token);
  }

  cambiarCamara(cameraId: string): void {
    if (!cameraId || cameraId === this.selectedCameraId()) return;
    this.selectedCameraId.set(cameraId);
    const token = ++this.sessionToken;
    void this.iniciarEscaner(cameraId, token);
  }

  async alternarLinterna(): Promise<void> {
    if (!this.html5QrCode || !this.torchSupported()) return;
    try {
      const torchFeature = this.html5QrCode
        .getRunningTrackCameraCapabilities()
        ?.torchFeature();
      if (!torchFeature?.isSupported()) return;

      const nextState = !this.torchOn();
      await torchFeature.apply(nextState);
      this.torchOn.set(nextState);
    } catch (err) {
      console.error('No se pudo cambiar el estado de la linterna:', err);
    }
  }

  async escanearDesdeImagen(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement | null;
    const file = inputEl?.files?.[0];
    if (inputEl) {
      inputEl.value = '';
    }
    if (!file) return;

    this.errorMessage.set(null);
    this.isScanningFile.set(true);

    try {
      this.sessionToken++;
      await this.detenerEscaner();

      if (!document.getElementById(this.readerId)) {
        return;
      }

      const html5Qr = await import('html5-qrcode');
      const formatsToSupport = this.obtenerFormatos(html5Qr.Html5QrcodeSupportedFormats);
      const scanner = new html5Qr.Html5Qrcode(this.readerId, {
        formatsToSupport,
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      this.html5QrCode = scanner;

      const decodedText = await scanner.scanFile(file, false);
      const valor = (decodedText || '').trim();
      await this.detenerEscaner();

      if (!valor) {
        this.errorMessage.set('El código detectado está vacío.');
        return;
      }

      this.scanned.emit(valor);
      if (this.closeOnScan()) {
        this.closed.emit();
      }
    } catch (err) {
      console.error('Error al leer código desde imagen:', err);
      await this.detenerEscaner();
      this.errorMessage.set(
        'No se pudo detectar ningún código QR o de barras en la imagen seleccionada.'
      );
    } finally {
      this.isScanningFile.set(false);
    }
  }

  private async iniciarEscaner(
    preferredCameraId?: string,
    token = this.sessionToken
  ): Promise<void> {
    await this.detenerEscaner();
    if (token !== this.sessionToken || !this.isOpen()) return;

    if (!this.esContextoSeguro()) {
      this.errorMessage.set(
        'El acceso a la cámara en navegadores requiere HTTPS o localhost. Puedes usar "Desde imagen" como alternativa.'
      );
      return;
    }

    if (!document.getElementById(this.readerId)) {
      return;
    }

    this.isStarting.set(true);
    this.errorMessage.set(null);
    this.torchSupported.set(false);
    this.torchOn.set(false);

    try {
      const html5Qr = await import('html5-qrcode');
      if (token !== this.sessionToken || !this.isOpen()) return;

      const formatsToSupport = this.obtenerFormatos(html5Qr.Html5QrcodeSupportedFormats);
      const scanner = new html5Qr.Html5Qrcode(this.readerId, {
        formatsToSupport,
        useBarCodeDetectorIfSupported: true,
        verbose: false,
      });
      this.html5QrCode = scanner;

      let camarasDisponibles: CameraOption[] = [];
      try {
        const devices = await html5Qr.Html5Qrcode.getCameras();
        camarasDisponibles = (devices || []).map((d, idx) => ({
          id: d.id,
          label: d.label || `Cámara ${idx + 1}`,
        }));
      } catch {
        camarasDisponibles = [];
      }

      if (token !== this.sessionToken || !this.isOpen()) {
        await this.detenerEscaner();
        return;
      }

      this.cameras.set(camarasDisponibles);

      let hasEmitted = false;
      const scanConfig = {
        fps: 10,
        aspectRatio: 1.333,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          if (this.mode() === 'qr') {
            const size = Math.max(50, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.7));
            return { width: size, height: size };
          }
          const width = Math.max(50, Math.floor(viewfinderWidth * 0.82));
          const height = Math.max(50, Math.floor(viewfinderHeight * 0.5));
          return { width, height };
        },
      };

      const onSuccess = (decodedText: string) => {
        if (hasEmitted || token !== this.sessionToken) return;
        const valor = (decodedText || '').trim();
        if (!valor) return;

        hasEmitted = true;
        this.sessionToken++;
        void this.detenerEscaner().then(() => {
          this.scanned.emit(valor);
          if (this.closeOnScan()) {
            this.closed.emit();
          }
        });
      };

      const cameraSource: string | MediaTrackConstraints =
        preferredCameraId || { facingMode: 'environment' };

      try {
        await scanner.start(cameraSource, scanConfig, onSuccess, () => {});
      } catch (startErr) {
        if (!preferredCameraId && camarasDisponibles.length > 0) {
          const fallbackId = camarasDisponibles[0].id;
          this.selectedCameraId.set(fallbackId);
          await scanner.start(fallbackId, scanConfig, onSuccess, () => {});
        } else {
          throw startErr;
        }
      }

      if (token !== this.sessionToken || !this.isOpen()) {
        await this.detenerEscaner();
        return;
      }

      this.isScanning.set(true);
      if (preferredCameraId) {
        this.selectedCameraId.set(preferredCameraId);
      }

      try {
        const supported = Boolean(
          scanner.getRunningTrackCameraCapabilities()?.torchFeature()?.isSupported()
        );
        this.torchSupported.set(supported);
      } catch {
        this.torchSupported.set(false);
      }
    } catch (err) {
      if (token === this.sessionToken && this.isOpen()) {
        this.errorMessage.set(this.traducirErrorCamara(err));
      }
      await this.detenerEscaner();
    } finally {
      if (token === this.sessionToken) {
        this.isStarting.set(false);
      }
    }
  }

  private async detenerEscaner(): Promise<void> {
    const scanner = this.html5QrCode;
    this.html5QrCode = null;
    this.isScanning.set(false);
    this.torchSupported.set(false);
    this.torchOn.set(false);

    if (!scanner) return;

    try {
      if (scanner.isScanning) {
        await scanner.stop();
      }
    } catch {
      // Ignorar errores al detener una instancia que no terminó de iniciar
    }

    try {
      scanner.clear();
    } catch {
      // Ignorar errores de limpieza si el DOM ya fue desmontado
    }
  }

  private obtenerFormatos(
    formats: typeof Html5QrcodeSupportedFormats
  ): Html5QrcodeSupportedFormats[] {
    const qrFormats: Html5QrcodeSupportedFormats[] = [
      formats.QR_CODE,
      formats.DATA_MATRIX,
      formats.AZTEC,
    ];
    const barcodeFormats: Html5QrcodeSupportedFormats[] = [
      formats.CODE_128,
      formats.CODE_39,
      formats.CODE_93,
      formats.EAN_13,
      formats.EAN_8,
      formats.UPC_A,
      formats.UPC_E,
      formats.ITF,
      formats.CODABAR,
    ];

    switch (this.mode()) {
      case 'qr':
        return qrFormats;
      case 'barcode':
        return barcodeFormats;
      default:
        return [...qrFormats, ...barcodeFormats];
    }
  }

  private esContextoSeguro(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    );
  }

  private traducirErrorCamara(err: unknown): string {
    const raw = err instanceof Error ? `${err.name} ${err.message}` : String(err || '');
    const lower = raw.toLowerCase();

    if (lower.includes('notallowed') || lower.includes('permission')) {
      return 'Permiso de cámara denegado. Habilita el acceso a la cámara en tu navegador y vuelve a intentarlo.';
    }
    if (lower.includes('notfound') || lower.includes('no camera') || lower.includes('requested device not found')) {
      return 'No se detectó ninguna cámara disponible en este dispositivo.';
    }
    if (lower.includes('notreadable') || lower.includes('trackstart')) {
      return 'La cámara está siendo utilizada por otra aplicación.';
    }
    if (lower.includes('overconstrained')) {
      return 'No se encontró una cámara compatible con la configuración solicitada.';
    }
    return 'No se pudo iniciar la cámara. Verifica los permisos o usa "Desde imagen".';
  }

  private clearStartTimer(): void {
    if (this.startTimer !== null) {
      clearTimeout(this.startTimer);
      this.startTimer = null;
    }
  }
}

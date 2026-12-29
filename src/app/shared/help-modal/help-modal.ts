import { CommonModule } from '@angular/common';
import { Component, ElementRef, Input, ViewChild, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-help-modal',
  standalone: true,
  imports: [
    MatButtonModule,
    MatIconModule,
    CommonModule
  ],
  templateUrl: './help-modal.html',
  styleUrl: './help-modal.scss'
})
export class HelpModal {
  private static nextId = 0;

  readonly titleId = `help-modal-title-${++HelpModal.nextId}`;
  isOpen = signal(false);

  @Input() title = '¿Cómo usar?';
  @Input() buttonText = '¿Cómo usar?';
  @Input() icon = 'help_outline';
  @Input() helpContent = '';
  @Input() maxWidth = '720px';

  @ViewChild('helpDialog') private helpDialogRef?: ElementRef<HTMLDialogElement>;
  private pressedOutside = false;

  openModal(): void {
    const dialog = this.helpDialogRef?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    this.isOpen.set(true);
  }

  closeModal(): void {
    const dialog = this.helpDialogRef?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.isOpen.set(false);
  }

  onDialogClose(): void {
    this.isOpen.set(false);
  }

  onDialogPointerDown(event: PointerEvent): void {
    if ('closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const dialog = this.helpDialogRef?.nativeElement;
    this.pressedOutside = dialog ? this.isOutsideDialog(event, dialog) : false;
  }

  onDialogPointerUp(event: PointerEvent): void {
    if ('closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const dialog = this.helpDialogRef?.nativeElement;
    if (dialog && this.pressedOutside && this.isOutsideDialog(event, dialog)) {
      dialog.close();
    }
    this.pressedOutside = false;
  }

  private isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }
}

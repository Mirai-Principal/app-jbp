import { DOCUMENT } from '@angular/common';
import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, Output, SimpleChanges, ViewChild, inject } from '@angular/core';

@Component({
  selector: 'app-modal',
  standalone: true,
  templateUrl: './modal.html',
  styleUrls: ['./modal.scss']
})
export class Modal implements OnChanges {
  private static nextId = 0;

  readonly titleId = `app-modal-title-${++Modal.nextId}`;

  @Input() isOpen = false;
  @Input() title = '';
  @Input() subtitle = '';
  @Input() showCloseButton = true;
  @Input() closeOnBackdropClick = true;
  @Input() loading = false;
  @Input() maxWidth = '800px';
  @Input() maxHeight = '90vh';

  @Output() close = new EventEmitter<void>();
  @Output() backdropClick = new EventEmitter<void>();

  @ViewChild('modalContent') private modalContentRef?: ElementRef<HTMLElement>;

  private readonly document = inject(DOCUMENT);
  private previousActiveElement: HTMLElement | null = null;
  private isMouseDownOnBackdrop = false;

  ngOnChanges(changes: SimpleChanges): void {
    const isOpenChange = changes['isOpen'];
    if (!isOpenChange) {
      return;
    }

    if (isOpenChange.currentValue === true) {
      this.previousActiveElement = this.document.activeElement as HTMLElement | null;
      setTimeout(() => {
        this.modalContentRef?.nativeElement.focus();
      });
    } else if (!isOpenChange.firstChange) {
      const target = this.previousActiveElement;
      this.previousActiveElement = null;
      if (target?.isConnected) {
        target.focus();
      }
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isOpen && this.showCloseButton && !this.loading) {
      this.onClose();
    }
  }

  onClose() {
    this.close.emit();
  }

  onMouseDown(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      this.isMouseDownOnBackdrop = true;
    } else {
      this.isMouseDownOnBackdrop = false;
    }
  }

  onMouseUp(event: MouseEvent) {
    if (this.isMouseDownOnBackdrop && event.target === event.currentTarget) {
      if (this.closeOnBackdropClick) {
        this.backdropClick.emit();
      }
    }
    this.isMouseDownOnBackdrop = false;
  }
}

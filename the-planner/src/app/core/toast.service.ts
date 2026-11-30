import { Injectable, signal } from '@angular/core';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  readonly toasts = signal<Toast[]>([]);

  show(message: string, tone: ToastTone = 'info'): void {
    const toast: Toast = { id: ++this.nextId, message, tone };
    this.toasts.update((toasts) => [...toasts, toast]);
    window.setTimeout(() => this.dismiss(toast.id), 4500);
  }

  dismiss(id: number): void {
    this.toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}

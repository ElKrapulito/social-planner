import { Injectable, signal } from '@angular/core';

export type AdminToastTone = 'info' | 'success' | 'error';

export interface AdminToast {
  id: number;
  message: string;
  tone: AdminToastTone;
}

@Injectable({ providedIn: 'root' })
export class AdminToastService {
  private nextId = 0;
  readonly toasts = signal<AdminToast[]>([]);

  show(message: string, tone: AdminToastTone = 'info'): void {
    const toast = { id: ++this.nextId, message, tone };
    this.toasts.update((toasts) => [...toasts, toast]);
    window.setTimeout(() => this.dismiss(toast.id), 4500);
  }

  dismiss(id: number): void {
    this.toasts.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}

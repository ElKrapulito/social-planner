import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { Badge, type BadgeTone } from '../badge/badge';

export interface KanbanCard {
  id: string;
  title: string;
  subtitle?: string;
  meta?: string;
  imageUrl?: string;
  imageAlt?: string;
  badge?: {
    label: string;
    tone: BadgeTone;
  };
}

export interface KanbanColumn {
  id: string;
  title: string;
  subtitle?: string;
  cards: readonly KanbanCard[];
}

export interface KanbanMoveEvent {
  card: KanbanCard;
  fromColumnId: string;
  toColumnId: string;
}

interface DraggedCard {
  card: KanbanCard;
  fromColumnId: string;
}

/**
 * Reusable kanban board with columns of generic cards.
 *
 * Cards, columns and the optional media thumbnail are data-driven so the board
 * can be reused for other task types. Drag-and-drop is opt-in via
 * `[dragEnabled]="true"`; when enabled it emits `cardMoved` and leaves the data
 * update to the consumer.
 */
@Component({
  selector: 'lib-kanban-board',
  templateUrl: './kanban.html',
  styleUrl: './kanban.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Badge],
  host: {
    class: 'lib-kanban',
  },
})
export class KanbanBoard {
  readonly columns = input.required<readonly KanbanColumn[]>();
  readonly dragEnabled = input(false, { transform: booleanAttribute });
  readonly emptyText = input('No items');
  readonly boardLabel = input('Kanban board');
  readonly cardSelected = output<KanbanCard>();
  readonly cardMoved = output<KanbanMoveEvent>();

  protected readonly dragOverColumn = signal<string | null>(null);

  private dragged: DraggedCard | null = null;
  private suppressClick = false;

  protected selectCard(card: KanbanCard): void {
    if (this.suppressClick) {
      return;
    }
    this.cardSelected.emit(card);
  }

  protected onDragStart(card: KanbanCard, columnId: string, event: DragEvent): void {
    if (!this.dragEnabled()) {
      event.preventDefault();
      return;
    }

    this.dragged = { card, fromColumnId: columnId };
    this.suppressClick = true;
    this.dragOverColumn.set(null);

    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', card.id);
    }
  }

  protected onDragEnd(): void {
    this.dragged = null;
    this.dragOverColumn.set(null);
    window.setTimeout(() => {
      this.suppressClick = false;
    }, 0);
  }

  protected onDragOver(columnId: string, event: DragEvent): void {
    if (!this.dragEnabled() || !this.dragged) {
      return;
    }

    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    this.dragOverColumn.set(columnId);
  }

  protected onDragLeave(columnId: string, event: DragEvent): void {
    const column = event.currentTarget as HTMLElement;
    if (column.contains(event.relatedTarget as Node | null)) {
      return;
    }
    if (this.dragOverColumn() === columnId) {
      this.dragOverColumn.set(null);
    }
  }

  protected onDrop(columnId: string, event: DragEvent): void {
    if (!this.dragEnabled() || !this.dragged) {
      return;
    }

    event.preventDefault();
    const move = {
      card: this.dragged.card,
      fromColumnId: this.dragged.fromColumnId,
      toColumnId: columnId,
    };

    this.dragged = null;
    this.dragOverColumn.set(null);
    this.cardMoved.emit(move);
  }
}

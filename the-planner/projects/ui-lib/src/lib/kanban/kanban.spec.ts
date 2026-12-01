import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { KanbanBoard, type KanbanCard, type KanbanColumn, type KanbanMoveEvent } from './kanban';

const COLUMNS: KanbanColumn[] = [
  {
    id: 'monday',
    title: 'Monday',
    cards: [
      { id: 'card-1', title: 'Plan the campaign', badge: { label: 'Draft', tone: 'surface' } },
    ],
  },
  {
    id: 'tuesday',
    title: 'Tuesday',
    cards: [],
  },
];

@Component({
  imports: [KanbanBoard],
  template: `
    <lib-kanban-board
      [columns]="columns"
      [dragEnabled]="dragEnabled()"
      emptyText="Nothing here"
      (cardSelected)="selected = $event"
      (cardMoved)="moved = $event"
    />
  `,
})
class BoardHost {
  readonly columns = COLUMNS;
  readonly dragEnabled = signal(false);
  selected: KanbanCard | null = null;
  moved: KanbanMoveEvent | null = null;
}

describe('KanbanBoard', () => {
  let fixture: ComponentFixture<BoardHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BoardHost] }).compileComponents();
    fixture = TestBed.createComponent(BoardHost);
    await fixture.whenStable();
  });

  it('renders columns and cards', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('.kanban__column')).toHaveLength(2);
    expect(host.querySelector('.kanban-card__title')?.textContent).toContain('Plan the campaign');
    expect(host.querySelector('.kanban__empty')?.textContent).toContain('Nothing here');
  });

  it('emits the selected card', async () => {
    const card = (fixture.nativeElement as HTMLElement).querySelector(
      '.kanban-card',
    ) as HTMLButtonElement;
    card.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.selected?.id).toBe('card-1');
  });

  it('keeps cards non-draggable unless drag is enabled', async () => {
    const findCard = (): HTMLElement =>
      (fixture.nativeElement as HTMLElement).querySelector('.kanban-card') as HTMLElement;

    expect(findCard().getAttribute('draggable')).toBeNull();

    fixture.componentInstance.dragEnabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(findCard().getAttribute('draggable')).toBe('true');
  });

  it('emits a move event when drag is enabled', async () => {
    fixture.componentInstance.dragEnabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const card = host.querySelector('.kanban-card') as HTMLButtonElement;
    const target = host.querySelectorAll('.kanban__column')[1] as HTMLElement;
    const transfer = {
      effectAllowed: '',
      dropEffect: '',
      setData: () => undefined,
    };

    const dragStart = new Event('dragstart', { bubbles: true });
    Object.defineProperty(dragStart, 'dataTransfer', { value: transfer });
    card.dispatchEvent(dragStart);

    const drop = new Event('drop', { bubbles: true });
    Object.defineProperty(drop, 'dataTransfer', { value: transfer });
    target.dispatchEvent(drop);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.moved?.card.id).toBe('card-1');
    expect(fixture.componentInstance.moved?.fromColumnId).toBe('monday');
    expect(fixture.componentInstance.moved?.toColumnId).toBe('tuesday');
  });
});

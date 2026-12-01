import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Alert, Avatar, Badge, Button, Dialog, FieldControl, Select, Spinner } from 'ui-lib';
import { ApiService } from '../../core/api.service';
import type { Post, PostSection } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { WorkspaceStore } from '../../core/workspace.store';
import {
  PLATFORM_LABELS,
  SECTION_LABELS,
  actionLabel,
  formatDateTime,
  formatTime,
  isEditable,
  postMediaAlt,
  relativeTime,
  statusMeta,
  toDateTimeLocal,
} from '../posts/post-utils';

type DetailTab = 'brief' | 'feedback' | 'history';

const SECTIONS: PostSection[] = ['caption', 'media', 'hashtags', 'schedule', 'targets', 'general'];

@Component({
  selector: 'app-post-detail-dialog',
  imports: [Alert, Avatar, Badge, Button, Dialog, FieldControl, Select, Spinner],
  templateUrl: './post-detail-dialog.html',
  styleUrl: './post-detail-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostDetailDialog {
  private readonly api = inject(ApiService);
  private readonly store = inject(WorkspaceStore);
  private readonly toasts = inject(ToastService);

  readonly open = model(false);
  readonly post = input<Post | null>(null);
  readonly changed = output<Post>();
  readonly editRequested = output<Post>();

  protected readonly localPost = signal<Post | null>(null);
  protected readonly tab = signal<DetailTab>('brief');
  protected readonly busy = signal<string | null>(null);
  protected readonly error = signal('');

  protected readonly showChanges = signal(false);
  protected readonly changeSection = signal<PostSection>('caption');
  protected readonly changeComment = signal('');

  protected readonly feedbackSection = signal<PostSection>('caption');
  protected readonly feedbackMessage = signal('');

  protected readonly scheduleValue = signal('');
  protected readonly approveComment = signal('');

  protected readonly sections = SECTIONS;
  protected readonly sectionLabels = SECTION_LABELS;
  protected readonly sectionOptions = SECTIONS.map((section) => ({
    value: section,
    label: SECTION_LABELS[section],
  }));
  protected readonly platformLabels = PLATFORM_LABELS;
  protected readonly statusMeta = statusMeta;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatTime = formatTime;
  protected readonly relativeTime = relativeTime;
  protected readonly actionLabel = actionLabel;
  protected readonly mediaAlt = postMediaAlt;
  protected readonly noCaptionLabel = $localize`:@@detail.noCaption:No caption yet.`;

  protected dialogTitle(): string {
    return this.localPost()
      ? $localize`:@@detail.reviewTitle:Post review`
      : $localize`:@@detail.postTitle:Post`;
  }

  protected submitActionLabel(): string {
    return this.localPost()?.status === 'changes_requested'
      ? $localize`:@@detail.resubmit:Resubmit`
      : $localize`:@@detail.submit:Submit for approval`;
  }

  protected openCount(count: number): string {
    return $localize`:@@detail.openCount:${count} open`;
  }

  protected eventsCount(count: number): string {
    return $localize`:@@detail.eventsCount:${count} events`;
  }

  protected requestedBy(name: string): string {
    return $localize`:@@detail.requestedBy:Requested by ${name}`;
  }

  protected resolvedBy(name: string): string {
    return $localize`:@@detail.resolvedBy:Resolved by ${name}`;
  }

  readonly canEdit = computed(() => {
    const post = this.localPost();
    return Boolean(post && isEditable(post) && this.store.has('posts:edit'));
  });

  readonly canSubmit = computed(() => {
    const post = this.localPost();
    return Boolean(
      post &&
      (post.status === 'draft' || post.status === 'changes_requested') &&
      this.store.has('posts:submit'),
    );
  });

  readonly canApprove = computed(
    () => this.localPost()?.status === 'pending_approval' && this.store.has('posts:approve'),
  );

  readonly canPublish = computed(() => {
    const status = this.localPost()?.status;
    return (
      (status === 'approved' || status === 'scheduled' || status === 'failed') &&
      this.store.has('posts:publish')
    );
  });

  readonly canGiveFeedback = computed(() => this.store.has('feedback:create'));
  readonly canResolveFeedback = computed(() => this.store.has('feedback:resolve'));

  readonly unresolvedFeedback = computed(
    () => this.localPost()?.feedback.filter((item) => !item.resolved).length ?? 0,
  );

  readonly reviewHistory = computed(() =>
    [...(this.localPost()?.history ?? [])].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
    ),
  );

  readonly feedbackSections = computed(() => {
    const post = this.localPost();
    return this.sections
      .map((section) => ({
        section,
        items: post?.feedback.filter((item) => item.section === section) ?? [],
      }))
      .filter((group) => group.items.length > 0);
  });

  private wasOpen = false;
  private lastPostId: string | null = null;

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const post = this.post();
      if (!isOpen) {
        this.wasOpen = false;
        return;
      }
      if (!post) {
        return;
      }

      const newSelection = !this.wasOpen || this.lastPostId !== post.id;
      if (newSelection) {
        this.tab.set('brief');
        this.showChanges.set(false);
        this.error.set('');
        this.feedbackMessage.set('');
        this.changeComment.set('');
        this.approveComment.set('');
      }
      this.wasOpen = true;
      this.lastPostId = post.id;
      this.localPost.set(post);
      const scheduled = post.scheduledAt ? new Date(post.scheduledAt) : this.defaultSchedule();
      this.scheduleValue.set(toDateTimeLocal(scheduled));
    });
  }

  protected isVideo(url: string): boolean {
    return /\.(mp4|webm|mov)(\?|$)/i.test(url);
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  protected unresolvedIn(section: PostSection): number {
    return (
      this.localPost()?.feedback.filter((item) => item.section === section && !item.resolved)
        .length ?? 0
    );
  }

  protected async submitForApproval(): Promise<void> {
    await this.run(
      'submit',
      async () => {
        const post = this.requirePost();
        return firstValueFrom(this.api.submitPost(this.requireWorkspace(), post.id));
      },
      $localize`:@@detail.sentForApproval:Sent for approval.`,
    );
  }
  protected async approve(): Promise<void> {
    await this.run(
      'approve',
      async () => {
        const post = this.requirePost();
        return firstValueFrom(
          this.api.approvePost(this.requireWorkspace(), post.id, this.approveComment()),
        );
      },
      $localize`:@@detail.approved:Post approved.`,
    );
  }

  protected async requestChanges(): Promise<void> {
    if (!this.changeComment().trim()) {
      this.error.set($localize`:@@detail.changesRequired:Tell the author what needs to change.`);
      return;
    }
    await this.run(
      'changes',
      async () => {
        const post = this.requirePost();
        return firstValueFrom(
          this.api.requestChanges(this.requireWorkspace(), post.id, {
            comment: this.changeComment().trim(),
            section: this.changeSection(),
          }),
        );
      },
      $localize`:@@detail.changesRequested:Changes requested.`,
    );
    this.changeComment.set('');
    this.showChanges.set(false);
  }

  protected async schedule(): Promise<void> {
    if (!this.scheduleValue()) {
      this.error.set($localize`:@@detail.pickDateTime:Pick a date and time first.`);
      return;
    }
    const date = new Date(this.scheduleValue());
    if (Number.isNaN(date.getTime())) {
      this.error.set($localize`:@@detail.invalidDate:That date is not valid.`);
      return;
    }
    await this.run(
      'schedule',
      async () => {
        const post = this.requirePost();
        return firstValueFrom(
          this.api.schedulePost(this.requireWorkspace(), post.id, date.toISOString()),
        );
      },
      $localize`:@@detail.scheduled:Post scheduled.`,
    );
  }

  protected async publishNow(): Promise<void> {
    const post = this.localPost();
    if (!post) {
      return;
    }
    const caption = post.caption.slice(0, 60) || $localize`:@@common.thisPost:this post`;
    if (
      !window.confirm(
        $localize`:@@detail.publishConfirm:Publish “${caption}” to ${post.targets.length} account(s) now?`,
      )
    ) {
      return;
    }
    await this.run(
      'publish',
      async () => {
        return firstValueFrom(this.api.publishPost(this.requireWorkspace(), this.requirePost().id));
      },
      $localize`:@@detail.published:Publishing finished.`,
    );
  }

  protected async addFeedback(): Promise<void> {
    if (!this.feedbackMessage().trim()) {
      this.error.set($localize`:@@detail.feedbackRequired:Write a feedback note first.`);
      return;
    }
    await this.run(
      'feedback',
      async () => {
        const post = this.requirePost();
        return firstValueFrom(
          this.api.addFeedback(this.requireWorkspace(), post.id, {
            section: this.feedbackSection(),
            message: this.feedbackMessage().trim(),
          }),
        );
      },
      $localize`:@@detail.feedbackAdded:Feedback added.`,
    );
    this.feedbackMessage.set('');
  }

  protected async resolveFeedback(feedbackId: string): Promise<void> {
    await this.run(
      'resolve',
      async () => {
        const post = this.requirePost();
        return firstValueFrom(
          this.api.resolveFeedback(this.requireWorkspace(), post.id, feedbackId),
        );
      },
      $localize`:@@detail.feedbackResolved:Feedback resolved.`,
    );
  }

  protected edit(): void {
    const post = this.localPost();
    if (!post) {
      return;
    }
    this.open.set(false);
    this.editRequested.emit(post);
  }

  protected setTab(tab: DetailTab): void {
    this.tab.set(tab);
  }

  protected onScheduleInput(event: Event): void {
    this.scheduleValue.set((event.target as HTMLInputElement).value);
  }

  protected onApproveComment(event: Event): void {
    this.approveComment.set((event.target as HTMLInputElement).value);
  }

  protected onChangeSection(value: string): void {
    this.changeSection.set(value as PostSection);
  }

  protected onChangeComment(event: Event): void {
    this.changeComment.set((event.target as HTMLTextAreaElement).value);
  }

  protected onFeedbackSection(value: string): void {
    this.feedbackSection.set(value as PostSection);
  }

  protected onFeedbackMessage(event: Event): void {
    this.feedbackMessage.set((event.target as HTMLTextAreaElement).value);
  }

  private async run(
    action: string,
    operation: () => Promise<Post>,
    successMessage: string,
  ): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(action);
    this.error.set('');
    try {
      const updated = await operation();
      this.localPost.set(updated);
      this.changed.emit(updated);
      this.toasts.show(successMessage, 'success');
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.busy.set(null);
    }
  }

  private requirePost(): Post {
    const post = this.localPost();
    if (!post) {
      throw new Error('No post selected.');
    }
    return post;
  }

  private requireWorkspace(): string {
    const id = this.store.currentId();
    if (!id) {
      throw new Error('No workspace selected.');
    }
    return id;
  }

  private defaultSchedule(): Date {
    const date = new Date();
    date.setHours(date.getHours() + 1, 0, 0, 0);
    return date;
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = (error.error as { message?: string | string[] } | null)?.message;
      if (Array.isArray(message)) {
        return message.join(' ');
      }
      if (typeof message === 'string') {
        return message;
      }
    }
    return $localize`:@@detail.actionError:The action could not be completed. Try again.`;
  }
}

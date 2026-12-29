import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Alert, Badge, Button, Spinner } from 'ui-lib';
import { ApiService } from '../../core/api.service';
import type { Post } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { WorkspaceStore } from '../../core/workspace.store';
import { ComposerDialog } from '../posts/composer-dialog';
import { PostDetailDialog } from '../posts/post-detail-dialog';
import {
  PLATFORM_LABELS,
  STATUS_META,
  formatDateTime,
  postCaption,
  postMediaAlt,
  relativeTime,
  statusMeta,
} from '../posts/post-utils';

@Component({
  selector: 'app-approvals-page',
  imports: [Alert, Badge, Button, Spinner, ComposerDialog, PostDetailDialog],
  templateUrl: './approvals-page.html',
  styleUrl: './approvals-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApprovalsPage {
  private readonly api = inject(ApiService);
  protected readonly store = inject(WorkspaceStore);
  private readonly toasts = inject(ToastService);

  protected readonly posts = signal<Post[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  protected readonly detailOpen = signal(false);
  protected readonly selectedPost = signal<Post | null>(null);
  protected readonly composerOpen = signal(false);
  protected readonly editingPost = signal<Post | null>(null);

  protected readonly statusMeta = STATUS_META;
  protected readonly platformLabels = PLATFORM_LABELS;
  protected readonly caption = postCaption;
  protected readonly mediaAlt = postMediaAlt;
  protected readonly formatDateTime = formatDateTime;
  protected readonly relativeTime = relativeTime;

  protected readonly reviewPosts = computed(() =>
    this.posts()
      .filter((post) => post.status === 'pending_approval' || post.status === 'changes_requested')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
  );

  protected readonly pendingCount = computed(
    () => this.reviewPosts().filter((post) => post.status === 'pending_approval').length,
  );

  protected readonly changesCount = computed(
    () => this.reviewPosts().filter((post) => post.status === 'changes_requested').length,
  );

  protected readonly openFeedback = computed(() =>
    this.reviewPosts().reduce(
      (total, post) => total + post.feedback.filter((item) => !item.resolved).length,
      0,
    ),
  );

  constructor() {
    effect(() => {
      const id = this.store.currentId();
      if (id) {
        void this.load(id);
      }
    });
  }

  protected async load(workspaceId = this.store.currentId()): Promise<void> {
    if (!workspaceId) {
      return;
    }
    this.loading.set(true);
    this.error.set('');
    try {
      this.posts.set(await firstValueFrom(this.api.listPosts(workspaceId)));
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.loading.set(false);
    }
  }

  protected openDetail(post: Post): void {
    this.selectedPost.set(post);
    this.detailOpen.set(true);
  }

  protected editFromDetail(post: Post): void {
    this.detailOpen.set(false);
    this.editingPost.set(post);
    this.composerOpen.set(true);
  }

  protected async composerSaved(post: Post): Promise<void> {
    this.upsert(post);
    this.editingPost.set(null);
    await this.store.loadWorkspaceData();
  }

  protected async detailChanged(post: Post): Promise<void> {
    this.upsert(post);
    this.selectedPost.set(post);
    if (post.status !== 'pending_approval' && post.status !== 'changes_requested') {
      this.toasts.show($localize`:@@approvals.leftQueue:Post left the review queue.`, 'success');
    }
    await this.store.loadWorkspaceData();
  }

  protected openNotes(post: Post): number {
    return post.feedback.filter((item) => !item.resolved).length;
  }

  private upsert(post: Post): void {
    this.posts.update((posts) =>
      posts.some((entry) => entry.id === post.id)
        ? posts.map((entry) => (entry.id === post.id ? post : entry))
        : [post, ...posts],
    );
  }

  private describeError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = (error.error as { message?: string } | null)?.message;
      if (typeof message === 'string') {
        return message;
      }
    }
    return $localize`:@@approvals.loadError:Could not load the approval queue.`;
  }
}

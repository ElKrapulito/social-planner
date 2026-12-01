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
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Alert, Badge, Button, Dialog, Field, FieldControl, Spinner } from 'ui-lib';
import { ApiService } from '../../core/api.service';
import type { MediaAsset, Post, StoredMedia } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { WorkspaceStore } from '../../core/workspace.store';
import { PLATFORM_LABELS, isEditable, postMediaAlt, toDateTimeLocal } from '../posts/post-utils';

@Component({
  selector: 'app-composer-dialog',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Alert,
    Badge,
    Button,
    Dialog,
    Field,
    FieldControl,
    Spinner,
  ],
  templateUrl: './composer-dialog.html',
  styleUrl: './composer-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComposerDialog {
  private readonly api = inject(ApiService);
  private readonly store = inject(WorkspaceStore);
  private readonly toasts = inject(ToastService);

  readonly open = model(false);
  readonly post = input<Post | null>(null);
  readonly defaultDate = input<Date | null>(null);
  readonly saved = output<Post>();

  protected readonly submitting = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal('');
  protected readonly media = signal<MediaAsset | null>(null);
  protected readonly altText = signal('');
  protected readonly selectedAccounts = signal<string[]>([]);

  protected readonly platformLabels = PLATFORM_LABELS;
  protected readonly mediaAlt = postMediaAlt;

  protected readonly form = new FormGroup({
    caption: new FormControl('', { nonNullable: true }),
    hashtags: new FormControl('', { nonNullable: true }),
    scheduledAt: new FormControl('', { nonNullable: true }),
    altText: new FormControl('', { nonNullable: true }),
  });

  protected readonly editing = computed(() => this.post() !== null);
  protected readonly canSubmit = computed(() => this.store.has('posts:submit'));
  protected readonly accounts = computed(() => this.store.accounts());
  protected readonly hasAccounts = computed(() => this.accounts().length > 0);
  protected readonly title = computed(() =>
    this.editing()
      ? $localize`:@@composer.editTitle:Edit post`
      : $localize`:@@composer.newTitle:New post`,
  );

  protected saveDraftLabel(): string {
    return this.editing()
      ? $localize`:@@composer.saveChanges:Save changes`
      : $localize`:@@composer.saveDraft:Save draft`;
  }

  protected submitLabel(): string {
    return this.editing()
      ? $localize`:@@composer.saveSubmit:Save & submit`
      : $localize`:@@composer.saveSubmitApproval:Save & submit for approval`;
  }

  constructor() {
    effect(() => {
      if (!this.open()) {
        return;
      }
      const post = this.post();
      const defaultDate = this.defaultDate();
      this.error.set('');
      this.selectedAccounts.set(post?.targets.map((target) => target.accountId) ?? []);
      const media = post?.media[0] ?? null;
      this.media.set(media);
      this.altText.set(media?.altText ?? '');
      const scheduled = post?.scheduledAt
        ? new Date(post.scheduledAt)
        : (defaultDate ?? this.nextHour());
      this.form.reset({
        caption: post?.caption ?? '',
        hashtags: post?.hashtags.join(' ') ?? '',
        scheduledAt: toDateTimeLocal(scheduled),
        altText: media?.altText ?? '',
      });
    });
  }

  protected toggleAccount(accountId: string): void {
    this.selectedAccounts.update((selected) =>
      selected.includes(accountId)
        ? selected.filter((id) => id !== accountId)
        : [...selected, accountId],
    );
  }

  protected isSelected(accountId: string): boolean {
    return this.selectedAccounts().includes(accountId);
  }

  protected async onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      this.error.set($localize`:@@composer.fileTooLarge:That file is larger than 15 MB.`);
      input.value = '';
      return;
    }
    const workspaceId = this.store.currentId();
    if (!workspaceId) {
      this.error.set($localize`:@@composer.selectWorkspace:Select a workspace first.`);
      return;
    }

    this.uploading.set(true);
    this.error.set('');
    try {
      const stored: StoredMedia = await firstValueFrom(this.api.uploadMedia(workspaceId, file));
      this.media.set({
        ...stored,
        altText: this.altText() || $localize`:@@common.postMedia:Post media`,
      });
      if (!this.altText()) {
        const fallback = $localize`:@@common.postMedia:Post media`;
        this.altText.set(fallback);
        this.form.controls.altText.setValue(fallback);
      }
      this.toasts.show($localize`:@@composer.mediaUploaded:Media uploaded.`, 'success');
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.uploading.set(false);
      input.value = '';
    }
  }

  protected removeMedia(): void {
    this.media.set(null);
  }

  protected async save(andSubmit: boolean): Promise<void> {
    if (this.submitting() || this.uploading()) {
      return;
    }
    this.error.set('');

    const post = this.post();
    if (post && !isEditable(post)) {
      this.error.set(
        $localize`:@@composer.onlyEditable:Only draft or changes-requested posts can be edited.`,
      );
      return;
    }
    if (this.selectedAccounts().length === 0) {
      this.error.set($localize`:@@composer.selectAccount:Select at least one social account.`);
      return;
    }
    const values = this.form.getRawValue();
    if (andSubmit && !values.caption.trim()) {
      this.error.set(
        $localize`:@@composer.captionRequired:Add a caption before submitting for approval.`,
      );
      return;
    }
    const media = this.media();
    if (andSubmit && !media) {
      this.error.set(
        $localize`:@@composer.mediaRequired:Upload an image or video before submitting for approval.`,
      );
      return;
    }

    const workspaceId = this.store.currentId();
    if (!workspaceId) {
      this.error.set($localize`:@@composer.selectWorkspace:Select a workspace first.`);
      return;
    }

    const hashtags = values.hashtags
      .split(/[\s,]+/)
      .map((tag) => tag.trim().replace(/^#+/, ''))
      .filter(Boolean);
    const scheduled = values.scheduledAt ? new Date(values.scheduledAt) : null;
    const payload = {
      caption: values.caption.trim(),
      hashtags,
      media: media
        ? [
            {
              ...media,
              altText:
                values.altText.trim() || media.altText || $localize`:@@common.postMedia:Post media`,
            },
          ]
        : [],
      targetAccountIds: this.selectedAccounts(),
      scheduledAt: scheduled && !Number.isNaN(scheduled.getTime()) ? scheduled.toISOString() : null,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      campaignId: post?.campaignId ?? null,
    };

    this.submitting.set(true);
    try {
      let result: Post;
      if (post) {
        result = await firstValueFrom(this.api.updatePost(workspaceId, post.id, payload));
      } else {
        result = await firstValueFrom(this.api.createPost(workspaceId, payload));
      }
      if (andSubmit) {
        result = await firstValueFrom(this.api.submitPost(workspaceId, result.id));
      }
      this.saved.emit(result);
      this.open.set(false);
      this.toasts.show(
        andSubmit
          ? $localize`:@@composer.submitted:Post submitted for approval.`
          : post
            ? $localize`:@@composer.updated:Post updated.`
            : $localize`:@@composer.draftSaved:Draft saved.`,
        'success',
      );
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.submitting.set(false);
    }
  }

  private nextHour(): Date {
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
    return $localize`:@@composer.saveError:Could not save the post. Try again.`;
  }
}

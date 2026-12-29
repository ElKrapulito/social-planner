import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  Dialog,
  Field,
  FieldControl,
  Reveal,
  SectionHeading,
  Select,
  Skeleton,
  Spinner,
  Switch,
  WavyEdge,
  type AvatarTone,
} from 'ui-lib';

type SwatchInk = 'light' | 'dark';

interface Swatch {
  token: string;
  name: string;
  use: string;
  ink: SwatchInk;
}

interface Person {
  name: string;
  handle: string;
  tone: AvatarTone;
}

@Component({
  selector: 'app-style-guide',
  imports: [
    ReactiveFormsModule,
    Alert,
    Avatar,
    Badge,
    Button,
    Card,
    Checkbox,
    Dialog,
    Field,
    FieldControl,
    Reveal,
    SectionHeading,
    Select,
    Skeleton,
    Spinner,
    Switch,
    WavyEdge,
  ],
  templateUrl: './style-guide.html',
  styleUrl: './style-guide.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StyleGuide {
  protected readonly palette: Swatch[] = [
    { token: '--primary', name: 'Primary', use: 'Page, dark surfaces', ink: 'light' },
    { token: '--secondary', name: 'Secondary', use: 'Info, links', ink: 'light' },
    { token: '--highlight', name: 'Highlight', use: 'Primary actions', ink: 'dark' },
    { token: '--accent', name: 'Accent', use: 'Success, soft bands', ink: 'dark' },
    { token: '--background', name: 'Background', use: 'Paper, text on dark', ink: 'dark' },
    { token: '--text', name: 'Text', use: 'Ink, outlines', ink: 'light' },
    { token: '--natural1', name: 'Natural 1', use: 'Playful accents', ink: 'dark' },
    { token: '--natural2', name: 'Natural 2', use: 'Secondary actions', ink: 'light' },
  ];

  protected readonly people: Person[] = [
    { name: 'Maya Quispe', handle: '@maya.creates', tone: 'highlight' },
    { name: 'Leo Mamani', handle: '@leo.makes', tone: 'accent' },
    { name: 'Sofia Rojas', handle: '@sofia.plans', tone: 'natural1' },
  ];

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(3)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    platform: new FormControl('instagram', { nonNullable: true }),
    bio: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(160)],
    }),
    reminders: new FormControl(true, { nonNullable: true }),
    weekly: new FormControl(false, { nonNullable: true }),
  });

  protected readonly platformOptions = [
    { value: 'instagram', label: 'Instagram', icon: 'bi-instagram' },
    { value: 'tiktok', label: 'TikTok', icon: 'bi-tiktok' },
    { value: 'linkedin', label: 'LinkedIn', icon: 'bi-linkedin' },
    { value: 'youtube', label: 'YouTube', icon: 'bi-youtube' },
  ];

  protected readonly showErrors = signal(false);
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly dialogOpen = signal(false);

  protected nameError(): string {
    const control = this.form.controls.name;
    if (!this.showErrors() || control.valid) {
      return '';
    }
    return control.hasError('required')
      ? 'Tell us what to call you.'
      : 'Use at least 3 characters.';
  }

  protected emailError(): string {
    const control = this.form.controls.email;
    if (!this.showErrors() || control.valid) {
      return '';
    }
    return control.hasError('required')
      ? 'We need an email to send the good stuff.'
      : 'That email address looks off.';
  }

  protected bioError(): string {
    const control = this.form.controls.bio;
    if (!this.showErrors() || control.valid) {
      return '';
    }
    return 'Keep it under 160 characters.';
  }

  protected submit(): void {
    if (this.saving()) {
      return;
    }

    this.showErrors.set(true);
    this.submitted.set(false);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.saving.set(true);
    window.setTimeout(() => {
      this.saving.set(false);
      this.submitted.set(true);
    }, 900);
  }
}

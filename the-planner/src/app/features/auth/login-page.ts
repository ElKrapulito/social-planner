import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Alert, Badge, Button, Card, Field, FieldControl, Select } from 'ui-lib';
import { AuthService } from '../../core/auth.service';
import { SUPPORTED_LOCALES, readLocale, setLocale, type AppLocale } from '../../core/locale';
import { WorkspaceStore } from '../../core/workspace.store';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, Alert, Badge, Button, Card, Field, FieldControl, Select],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly workspaces = inject(WorkspaceStore);
  private readonly router = inject(Router);

  protected readonly languages = SUPPORTED_LOCALES;
  protected readonly locale = readLocale();
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly showErrors = signal(false);

  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  protected changeLocale(locale: string): void {
    setLocale(locale as AppLocale);
  }

  protected emailError(): string {
    return this.showErrors() && this.form.controls.email.invalid
      ? $localize`:@@login.emailError:Enter a valid email address.`
      : '';
  }

  protected passwordError(): string {
    return this.showErrors() && this.form.controls.password.invalid
      ? $localize`:@@login.passwordError:Enter your password.`
      : '';
  }

  protected submitLabel(): string {
    return this.submitting()
      ? $localize`:@@login.opening:Opening desk…`
      : $localize`:@@login.open:Open the planner`;
  }

  protected demoLogin(email: string, password: string): void {
    this.form.setValue({ email, password });
    void this.submit();
  }

  /**
   * Opens the tenant People demo. The current seed has a dedicated manager
   * account; older databases still use Maya as the Northlight manager, so that
   * account is the fallback when the manager credentials are not present.
   */
  protected async demoManagerLogin(): Promise<void> {
    this.form.setValue({
      email: 'manager@theplanner.dev',
      password: 'Manager123!',
    });
    await this.submit();

    if (/incorrect/i.test(this.error())) {
      this.form.setValue({
        email: 'maya@theplanner.dev',
        password: 'Planner123!',
      });
      await this.submit();
    }
  }

  protected async submit(): Promise<void> {
    this.showErrors.set(true);
    this.error.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    try {
      const { email, password } = this.form.getRawValue();
      await firstValueFrom(this.auth.login(email, password));
      await this.workspaces.load();
      await this.router.navigate(['/calendar']);
    } catch (error) {
      this.error.set(this.describeError(error));
    } finally {
      this.submitting.set(false);
    }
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
      if (error.status === 0) {
        return $localize`:@@login.apiUnavailable:The API is not reachable. Is the Docker stack running?`;
      }
    }
    return $localize`:@@login.genericError:Could not sign in. Try again.`;
  }
}

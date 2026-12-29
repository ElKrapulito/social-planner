import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AdminRole,
  AdminStats,
  AdminUserRow,
  AdminWorkspaceDetail,
  AdminWorkspaceRow,
  AuthResult,
  CreateRoleInput,
  CreateUserInput,
  CreateWorkspaceInput,
  PermissionCatalog,
  Tenant,
  UpdateRoleInput,
  UpdateUserInput,
  User,
} from './models';

const API = '/api';

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  login(email: string, password: string): Observable<AuthResult> {
    return this.http.post<AuthResult>(`${API}/auth/login`, { email, password });
  }

  me(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>(`${API}/auth/me`);
  }

  stats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${API}/admin/stats`);
  }

  users(search?: string): Observable<AdminUserRow[]> {
    const params = search ? new HttpParams().set('search', search) : undefined;
    return this.http.get<AdminUserRow[]>(`${API}/admin/users`, { params });
  }

  createUser(input: CreateUserInput): Observable<User> {
    return this.http.post<User>(`${API}/admin/users`, input);
  }

  updateUser(id: string, input: UpdateUserInput): Observable<User> {
    return this.http.patch<User>(`${API}/admin/users/${id}`, input);
  }

  workspaces(): Observable<AdminWorkspaceRow[]> {
    return this.http.get<AdminWorkspaceRow[]>(`${API}/admin/workspaces`);
  }

  workspace(id: string): Observable<AdminWorkspaceDetail> {
    return this.http.get<AdminWorkspaceDetail>(`${API}/admin/workspaces/${id}`);
  }

  createWorkspace(input: CreateWorkspaceInput): Observable<{ id: string; name: string }> {
    return this.http.post<{ id: string; name: string }>(`${API}/admin/workspaces`, input);
  }

  updateWorkspaceManagers(id: string, managerIds: string[]): Observable<{ ok: boolean }> {
    return this.http.patch<{ ok: boolean }>(`${API}/admin/workspaces/${id}/managers`, {
      managerIds,
    });
  }

  roles(): Observable<AdminRole[]> {
    return this.http.get<AdminRole[]>(`${API}/admin/roles`);
  }

  createRole(input: CreateRoleInput): Observable<AdminRole> {
    return this.http.post<AdminRole>(`${API}/admin/roles`, input);
  }

  updateRole(id: string, input: UpdateRoleInput): Observable<AdminRole> {
    return this.http.patch<AdminRole>(`${API}/admin/roles/${id}`, input);
  }

  deleteRole(id: string): Observable<{ ok: boolean }> {
    return this.http.delete<{ ok: boolean }>(`${API}/admin/roles/${id}`);
  }

  permissions(): Observable<PermissionCatalog> {
    return this.http.get<PermissionCatalog>(`${API}/admin/permissions`);
  }

  tenants(): Observable<Tenant[]> {
    return this.http.get<Tenant[]>(`${API}/admin/tenants`);
  }
}

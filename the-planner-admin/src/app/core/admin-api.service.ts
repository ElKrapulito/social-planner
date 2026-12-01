import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AdminStats,
  AdminUserRow,
  AdminWorkspaceDetail,
  AdminWorkspaceRow,
  AuthResult,
  CreateUserInput,
  CreateWorkspaceInput,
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
}

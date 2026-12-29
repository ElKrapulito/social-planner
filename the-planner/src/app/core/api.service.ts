import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  AuthResult,
  CreatePostPayload,
  CreateTenantUserInput,
  MemberView,
  MetricsOverview,
  PermissionGroup,
  Post,
  PostSection,
  PostStatus,
  SetTenantUserWorkspacesInput,
  SocialAccount,
  SocialPlatform,
  StoredMedia,
  TenantPeopleDirectory,
  UpdatePostPayload,
  UpdateTenantUserInput,
  User,
  Workspace,
  WorkspaceContext,
  WorkspaceManager,
} from './models';

const API = '/api';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  login(email: string, password: string): Observable<AuthResult> {
    return this.http.post<AuthResult>(`${API}/auth/login`, { email, password });
  }

  me(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>(`${API}/auth/me`);
  }

  getTenantPeople(): Observable<TenantPeopleDirectory> {
    return this.http.get<TenantPeopleDirectory>(`${API}/tenant/people`);
  }

  createTenantUser(input: CreateTenantUserInput): Observable<User> {
    return this.http.post<User>(`${API}/tenant/users`, input);
  }

  updateTenantUser(id: string, input: UpdateTenantUserInput): Observable<User> {
    return this.http.patch<User>(`${API}/tenant/users/${id}`, input);
  }

  setTenantUserWorkspaces(id: string, input: SetTenantUserWorkspacesInput): Observable<User> {
    return this.http.put<User>(`${API}/tenant/users/${id}/workspaces`, input);
  }

  listWorkspaces(): Observable<WorkspaceContext[]> {
    return this.http.get<WorkspaceContext[]>(`${API}/workspaces`);
  }

  getWorkspace(id: string): Observable<WorkspaceContext> {
    return this.http.get<WorkspaceContext>(`${API}/workspaces/${id}`);
  }

  createWorkspace(input: { name: string; description?: string }): Observable<WorkspaceContext> {
    return this.http.post<WorkspaceContext>(`${API}/workspaces`, input);
  }

  updateWorkspace(
    id: string,
    input: { name?: string; description?: string },
  ): Observable<Workspace> {
    return this.http.patch<Workspace>(`${API}/workspaces/${id}`, input);
  }

  listMembers(workspaceId: string): Observable<MemberView[]> {
    return this.http.get<MemberView[]>(`${API}/workspaces/${workspaceId}/members`);
  }

  listManagers(workspaceId: string): Observable<WorkspaceManager[]> {
    return this.http.get<WorkspaceManager[]>(`${API}/workspaces/${workspaceId}/managers`);
  }

  addMember(
    workspaceId: string,
    input: { email: string; groupId: string },
  ): Observable<MemberView> {
    return this.http.post<MemberView>(`${API}/workspaces/${workspaceId}/members`, input);
  }

  setMemberGroup(workspaceId: string, memberId: string, groupId: string): Observable<unknown> {
    return this.http.patch(`${API}/workspaces/${workspaceId}/members/${memberId}`, { groupId });
  }

  removeMember(workspaceId: string, memberId: string): Observable<unknown> {
    return this.http.delete(`${API}/workspaces/${workspaceId}/members/${memberId}`);
  }

  listGroups(workspaceId: string): Observable<PermissionGroup[]> {
    return this.http.get<PermissionGroup[]>(`${API}/workspaces/${workspaceId}/groups`);
  }

  createGroup(
    workspaceId: string,
    input: { name: string; description?: string; permissions: string[] },
  ): Observable<PermissionGroup> {
    return this.http.post<PermissionGroup>(`${API}/workspaces/${workspaceId}/groups`, input);
  }

  updateGroup(
    workspaceId: string,
    groupId: string,
    input: { name?: string; description?: string; permissions?: string[] },
  ): Observable<PermissionGroup> {
    return this.http.patch<PermissionGroup>(
      `${API}/workspaces/${workspaceId}/groups/${groupId}`,
      input,
    );
  }

  deleteGroup(workspaceId: string, groupId: string): Observable<unknown> {
    return this.http.delete(`${API}/workspaces/${workspaceId}/groups/${groupId}`);
  }

  listAccounts(workspaceId: string): Observable<SocialAccount[]> {
    return this.http.get<SocialAccount[]>(`${API}/workspaces/${workspaceId}/social-accounts`);
  }

  connectAccount(
    workspaceId: string,
    input: {
      platform: SocialPlatform;
      handle: string;
      displayName?: string;
      externalAccountId?: string;
      accessToken?: string;
    },
  ): Observable<SocialAccount> {
    return this.http.post<SocialAccount>(`${API}/workspaces/${workspaceId}/social-accounts`, input);
  }

  disconnectAccount(workspaceId: string, accountId: string): Observable<unknown> {
    return this.http.delete(`${API}/workspaces/${workspaceId}/social-accounts/${accountId}`);
  }

  listPosts(
    workspaceId: string,
    params?: { status?: PostStatus; from?: string; to?: string },
  ): Observable<Post[]> {
    return this.http.get<Post[]>(`${API}/workspaces/${workspaceId}/posts`, {
      params: params ?? {},
    });
  }

  getPost(workspaceId: string, postId: string): Observable<Post> {
    return this.http.get<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}`);
  }

  createPost(workspaceId: string, input: CreatePostPayload): Observable<Post> {
    return this.http.post<Post>(`${API}/workspaces/${workspaceId}/posts`, input);
  }

  updatePost(workspaceId: string, postId: string, input: UpdatePostPayload): Observable<Post> {
    return this.http.patch<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}`, input);
  }

  submitPost(workspaceId: string, postId: string): Observable<Post> {
    return this.http.post<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}/submit`, {});
  }

  approvePost(workspaceId: string, postId: string, comment?: string): Observable<Post> {
    return this.http.post<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}/approve`, {
      comment: comment ?? '',
    });
  }

  requestChanges(
    workspaceId: string,
    postId: string,
    input: { comment: string; section: PostSection },
  ): Observable<Post> {
    return this.http.post<Post>(
      `${API}/workspaces/${workspaceId}/posts/${postId}/request-changes`,
      input,
    );
  }

  schedulePost(workspaceId: string, postId: string, scheduledAt: string): Observable<Post> {
    return this.http.post<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}/schedule`, {
      scheduledAt,
    });
  }

  publishPost(workspaceId: string, postId: string): Observable<Post> {
    return this.http.post<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}/publish`, {});
  }

  addFeedback(
    workspaceId: string,
    postId: string,
    input: { section: PostSection; message: string },
  ): Observable<Post> {
    return this.http.post<Post>(`${API}/workspaces/${workspaceId}/posts/${postId}/feedback`, input);
  }

  resolveFeedback(workspaceId: string, postId: string, feedbackId: string): Observable<Post> {
    return this.http.post<Post>(
      `${API}/workspaces/${workspaceId}/posts/${postId}/feedback/${feedbackId}/resolve`,
      {},
    );
  }

  metricsOverview(workspaceId: string): Observable<MetricsOverview> {
    return this.http.get<MetricsOverview>(`${API}/workspaces/${workspaceId}/metrics/overview`);
  }

  uploadMedia(workspaceId: string, file: File): Observable<StoredMedia> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<StoredMedia>(`${API}/workspaces/${workspaceId}/media`, body);
  }
}

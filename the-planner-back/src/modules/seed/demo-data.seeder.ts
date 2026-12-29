import { Inject, Injectable, Logger } from '@nestjs/common';
import { UsersService } from '../users/application/users.service.js';
import type { GlobalRole, User } from '../users/domain/user.js';
import { TenantsService } from '../tenants/application/tenants.service.js';
import { CreateWorkspaceForOwnerUseCase } from '../workspaces/application/use-cases/create-workspace-for-owner.use-case.js';
import {
  PERMISSION_GROUP_REPOSITORY,
  type PermissionGroupRepositoryPort,
} from '../workspaces/domain/permission-group.repository.port.js';
import {
  SOCIAL_ACCOUNT_REPOSITORY,
  type SocialAccountRepositoryPort,
} from '../workspaces/domain/social-account.repository.port.js';
import {
  WORKSPACE_REPOSITORY,
  type WorkspaceRepositoryPort,
} from '../workspaces/domain/workspace.repository.port.js';
import { SocialAccount } from '../workspaces/domain/social-account.js';
import type { Workspace } from '../workspaces/domain/workspace.js';
import { Post } from '../posts/domain/post.js';
import type {
  PostActor,
  PostSection,
  PostTarget,
  PostStatus,
} from '../posts/domain/post.types.js';
import {
  POST_REPOSITORY,
  type PostRepositoryPort,
} from '../posts/domain/post.repository.port.js';
import {
  MEDIA_STORAGE,
  type MediaStoragePort,
  type StoredMedia,
} from '../posts/domain/media-storage.port.js';
import { posterSvg } from './demo-poster.js';

interface SeedUser {
  email: string;
  name: string;
  password: string;
  role: GlobalRole;
}

const USERS: SeedUser[] = [
  {
    email: 'admin@theplanner.dev',
    name: 'Ada Admin',
    password: 'Admin123!',
    role: 'superadmin',
  },
  {
    email: 'manager@theplanner.dev',
    name: 'Mara Manager',
    password: 'Manager123!',
    role: 'manager',
  },
  {
    email: 'maya@theplanner.dev',
    name: 'Maya Quispe',
    password: 'Planner123!',
    role: 'worker',
  },
  {
    email: 'leo@theplanner.dev',
    name: 'Leo Mamani',
    password: 'Planner123!',
    role: 'worker',
  },
  {
    email: 'sofia@theplanner.dev',
    name: 'Sofia Rojas',
    password: 'Planner123!',
    role: 'worker',
  },
  {
    email: 'noah@theplanner.dev',
    name: 'Noah Vargas',
    password: 'Planner123!',
    role: 'worker',
  },
];

const atDay = (offset: number, hour: number, minute = 0): Date => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offset);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
};

const daysAgo = (days: number, hour = 10): Date => atDay(-days, hour);

/**
 * Creates the demo users, tenants, workspaces and calendar content.
 *
 * Versioning lives in SeedService: this class only writes the current demo
 * shape and must keep working for a completely empty database.
 */
@Injectable()
export class DemoDataSeeder {
  private readonly logger = new Logger(DemoDataSeeder.name);

  constructor(
    private readonly users: UsersService,
    private readonly tenants: TenantsService,
    private readonly workspacesService: CreateWorkspaceForOwnerUseCase,
    @Inject(WORKSPACE_REPOSITORY)
    private readonly workspaces: WorkspaceRepositoryPort,
    @Inject(PERMISSION_GROUP_REPOSITORY)
    private readonly groups: PermissionGroupRepositoryPort,
    @Inject(SOCIAL_ACCOUNT_REPOSITORY)
    private readonly accounts: SocialAccountRepositoryPort,
    @Inject(POST_REPOSITORY) private readonly posts: PostRepositoryPort,
    @Inject(MEDIA_STORAGE) private readonly media: MediaStoragePort,
  ) {}

  async seed(): Promise<void> {
    this.logger.log('Seeding demo workspace data...');
    const users = {
      admin: await this.createUser(USERS[0]),
      manager: await this.createUser(USERS[1]),
      maya: await this.createUser(USERS[2]),
      leo: await this.createUser(USERS[3]),
      sofia: await this.createUser(USERS[4]),
      noah: await this.createUser(USERS[5]),
    };

    const managerTenant = await this.tenants.ensureForOwner(
      users.manager.id,
      'Mara Studio Group',
    );
    users.manager = await this.users.update(users.manager.id, {
      tenantId: managerTenant.id,
    });

    const [northlight, andes] = await Promise.all([
      this.createWorkspace(
        'Northlight Studio',
        'A small independent studio for editorial photography, identity work and motion.',
        users.maya,
      ),
      this.createWorkspace(
        'Andes Coffee',
        'Specialty coffee roasters sharing farm stories, drops and café rituals.',
        users.sofia,
      ),
    ]);

    northlight.workspace.tenantId = managerTenant.id;
    andes.workspace.tenantId = managerTenant.id;
    northlight.workspace.addManager(users.manager.id);
    await Promise.all([
      this.workspaces.save(northlight.workspace),
      this.workspaces.save(andes.workspace),
    ]);

    users.maya = await this.users.update(users.maya.id, {
      tenantId: managerTenant.id,
    });
    users.leo = await this.users.update(users.leo.id, {
      tenantId: managerTenant.id,
    });
    users.sofia = await this.users.update(users.sofia.id, {
      tenantId: managerTenant.id,
    });
    users.noah = await this.users.update(users.noah.id, {
      tenantId: managerTenant.id,
    });

    await this.addMember(
      northlight.workspace,
      users.manager,
      'Managers',
      users.maya,
    );

    await this.addMember(
      northlight.workspace,
      users.leo,
      'Creators',
      users.maya,
    );
    await this.addMember(
      northlight.workspace,
      users.sofia,
      'Approvers',
      users.maya,
    );
    await this.addMember(
      northlight.workspace,
      users.noah,
      'Viewers',
      users.maya,
    );
    await this.addMember(andes.workspace, users.maya, 'Creators', users.sofia);
    await this.addMember(andes.workspace, users.leo, 'Approvers', users.sofia);

    const northlightAccounts = await this.createAccounts(
      northlight.workspace,
      users.maya,
      [
        {
          platform: 'instagram',
          handle: 'northlight.studio',
          displayName: 'Northlight Studio',
        },
        {
          platform: 'tiktok',
          handle: 'northlight.studio',
          displayName: 'Northlight Studio',
        },
      ],
    );
    const andesAccounts = await this.createAccounts(
      andes.workspace,
      users.sofia,
      [
        {
          platform: 'instagram',
          handle: 'andes.coffee',
          displayName: 'Andes Coffee',
        },
        {
          platform: 'tiktok',
          handle: 'andes.coffee',
          displayName: 'Andes Coffee',
        },
      ],
    );

    const posters = await this.createPosters();
    const maya: PostActor = { id: users.maya.id, name: users.maya.displayName };
    const sofia: PostActor = {
      id: users.sofia.id,
      name: users.sofia.displayName,
    };
    const leo: PostActor = { id: users.leo.id, name: users.leo.displayName };

    // Northlight calendar
    await this.seedPost({
      workspace: northlight.workspace,
      author: maya,
      approver: sofia,
      status: 'published',
      caption:
        'Golden hour in the studio, and the whole room turned amber. This is the light we chase all winter.',
      hashtags: ['northlightstudio', 'goldenhour', 'editorialphotography'],
      targets: [northlightAccounts.instagram],
      media: posters[0],
      scheduledAt: daysAgo(1, 17),
      daysBack: 1,
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: leo,
      approver: sofia,
      status: 'published',
      caption:
        'Take the long way home. A short film about the streets between the studio and the last train.',
      hashtags: ['shortfilm', 'citynights', 'northlight'],
      targets: [northlightAccounts.tiktok],
      media: posters[1],
      scheduledAt: daysAgo(3, 20),
      daysBack: 3,
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: maya,
      approver: sofia,
      status: 'scheduled',
      caption:
        'The winter open studio is this Saturday. Bring a friend, take a print, stay for coffee.',
      hashtags: ['openstudio', 'winterlight', 'printmaking'],
      targets: [northlightAccounts.instagram, northlightAccounts.tiktok],
      media: posters[2],
      scheduledAt: atDay(1, 10, 30),
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: leo,
      approver: sofia,
      status: 'scheduled',
      caption:
        'Three frames from the archive, one unreleased. Swipe to the end for the one we almost cut.',
      hashtags: ['archive', 'filmphotography', 'studio'],
      targets: [northlightAccounts.instagram],
      media: posters[3],
      scheduledAt: atDay(2, 18, 0),
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: maya,
      approver: sofia,
      status: 'pending_approval',
      caption:
        'A quick look at the risograph tests. The second color pass is doing something magical.',
      hashtags: ['risograph', 'print', 'process'],
      targets: [northlightAccounts.instagram, northlightAccounts.tiktok],
      media: posters[4],
      scheduledAt: atDay(3, 14, 0),
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: leo,
      approver: sofia,
      status: 'changes_requested',
      caption:
        'The studio is hiring a part-time producer. Link in bio for the full brief and how to apply.',
      hashtags: ['hiring', 'studiojobs', 'producer'],
      targets: [northlightAccounts.tiktok],
      media: posters[5],
      scheduledAt: atDay(4, 16, 0),
      changes: [
        {
          section: 'caption',
          message:
            'Lead with the role, not the studio. Cut the first sentence and make the call to action explicit.',
        },
        {
          section: 'media',
          message:
            'The crop hides the poster edge. Use the 4:5 version so the type breathes.',
        },
      ],
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: maya,
      approver: sofia,
      status: 'draft',
      caption:
        'Notes from a walk with no destination. To be finished after the next film scan.',
      hashtags: ['fieldnotes', 'photowalk'],
      targets: [northlightAccounts.instagram],
      media: posters[0],
      scheduledAt: null,
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: leo,
      approver: sofia,
      status: 'approved',
      caption:
        'A small carousel on setting up a home scanning station without losing your weekend.',
      hashtags: ['film', 'scanning', 'tutorial'],
      targets: [northlightAccounts.instagram],
      media: posters[1],
      scheduledAt: null,
    });
    await this.seedPost({
      workspace: northlight.workspace,
      author: maya,
      approver: sofia,
      status: 'failed',
      caption: 'Tonight: the last print sale of the season. Doors at six.',
      hashtags: ['printsale', 'northlight'],
      targets: [northlightAccounts.instagram],
      media: posters[2],
      scheduledAt: daysAgo(1, 19),
      daysBack: 1,
    });

    // Andes Coffee calendar
    await this.seedPost({
      workspace: andes.workspace,
      author: sofia,
      approver: leo,
      status: 'published',
      caption:
        'The new washed Cusco is here: apricot, panela, a little jasmine on the finish. Come taste it at the bar.',
      hashtags: ['specialtycoffee', 'cusco', 'andescoffee'],
      targets: [andesAccounts.instagram],
      media: posters[3],
      scheduledAt: daysAgo(2, 9),
      daysBack: 2,
    });
    await this.seedPost({
      workspace: andes.workspace,
      author: sofia,
      approver: leo,
      status: 'scheduled',
      caption:
        'Weekend brewing: a 45-second recipe for the new lot, no scale gymnastics required.',
      hashtags: ['brewing', 'coffeetok', 'recipe'],
      targets: [andesAccounts.tiktok],
      media: posters[4],
      scheduledAt: atDay(2, 11, 0),
    });
    await this.seedPost({
      workspace: andes.workspace,
      author: sofia,
      approver: leo,
      status: 'draft',
      caption:
        'Behind the roast: the first crack, the drop, and the ten seconds that decide the whole profile.',
      hashtags: ['roasting', 'behindthescenes'],
      targets: [andesAccounts.instagram, andesAccounts.tiktok],
      media: posters[5],
      scheduledAt: null,
    });

    this.logger.log(
      'Seed complete. Demo login: maya@theplanner.dev / Planner123!',
    );
    this.logger.log('Manager demo login: manager@theplanner.dev / Manager123!');
  }

  private async createUser(input: SeedUser): Promise<User> {
    return this.users.create({
      email: input.email,
      displayName: input.name,
      password: input.password,
      globalRole: input.role,
    });
  }

  private async createWorkspace(
    name: string,
    description: string,
    owner: User,
  ) {
    return this.workspacesService.execute(owner.id, {
      name,
      description,
    });
  }

  private async addMember(
    workspace: Workspace,
    user: User,
    groupName: string,
    addedBy: User,
  ): Promise<void> {
    const groups = await this.groups.findByWorkspace(workspace.id);
    const group = groups.find((candidate) => candidate.name === groupName);
    if (!group) {
      return;
    }
    workspace.addMember(user.id, group.id, addedBy.id);
    await this.workspaces.save(workspace);
  }

  private async createAccounts(
    workspace: Workspace,
    connectedBy: User,
    definitions: Array<{
      platform: 'instagram' | 'tiktok';
      handle: string;
      displayName: string;
    }>,
  ): Promise<Record<'instagram' | 'tiktok', SocialAccount>> {
    const result = {} as Record<'instagram' | 'tiktok', SocialAccount>;
    for (const definition of definitions) {
      const account = SocialAccount.create({
        workspaceId: workspace.id,
        platform: definition.platform,
        handle: definition.handle,
        displayName: definition.displayName,
        externalAccountId: `demo-${definition.platform}-${workspace.id.slice(0, 6)}`,
        accessToken: `demo-${definition.platform}-token`,
        connectedBy: connectedBy.id,
      });
      await this.accounts.save(account);
      result[definition.platform] = account;
    }
    return result;
  }

  private async createPosters(): Promise<StoredMedia[]> {
    const definitions = [
      {
        eyebrow: 'NORTHLIGHT / 001',
        title: 'WINTER\nLIGHT',
        meta: 'OPEN STUDIO',
        accent: '#7ebab5',
        secondary: '#D9B48B',
      },
      {
        eyebrow: 'NORTHLIGHT / 002',
        title: 'LONG\nWAY\nHOME',
        meta: 'SHORT FILM',
        accent: '#D9B48B',
        secondary: '#7ebab5',
      },
      {
        eyebrow: 'NORTHLIGHT / 003',
        title: 'PRINT\nSALE',
        meta: 'SAT 18:00',
        accent: '#7ebab5',
        secondary: '#A3D0C9',
      },
      {
        eyebrow: 'ANDES / 014',
        title: 'NEW\nLOT',
        meta: 'CUSCO WASHED',
        accent: '#D9B48B',
        secondary: '#7ebab5',
      },
      {
        eyebrow: 'ANDES / 015',
        title: 'SLOW\nBREW',
        meta: '45 SECONDS',
        accent: '#7ebab5',
        secondary: '#D9B48B',
      },
      {
        eyebrow: 'NORTHLIGHT / 004',
        title: 'OPEN\nROLE',
        meta: 'PRODUCER',
        accent: '#D9B48B',
        secondary: '#7ebab5',
      },
    ];

    const stored: StoredMedia[] = [];
    for (const [index, definition] of definitions.entries()) {
      const file = posterSvg(definition);
      stored.push(
        await this.media.save({
          buffer: file,
          filename: `demo-poster-${index + 1}.svg`,
          mimeType: 'image/svg+xml',
          size: file.byteLength,
        }),
      );
    }
    return stored;
  }

  private async seedPost(input: {
    workspace: Workspace;
    author: PostActor;
    approver: PostActor;
    status: PostStatus;
    caption: string;
    hashtags: string[];
    targets: SocialAccount[];
    media: StoredMedia;
    scheduledAt: Date | null;
    daysBack?: number;
    changes?: Array<{ section: PostSection; message: string }>;
  }): Promise<void> {
    const targets: PostTarget[] = input.targets.map((account) => ({
      accountId: account.id,
      platform: account.platform,
      handle: account.handle,
    }));

    const post = Post.create({
      workspaceId: input.workspace.id,
      author: input.author,
      caption: input.caption,
      hashtags: input.hashtags,
      media: [
        {
          url: input.media.url,
          altText: 'Demo poster generated for the seeded calendar',
          filename: input.media.filename,
          mimeType: input.media.mimeType,
          size: input.media.size,
        },
      ],
      targets,
      scheduledAt: input.scheduledAt,
      timezone: 'UTC',
    });

    if (input.status !== 'draft') {
      post.submit(input.author);
    }

    if (
      input.status === 'pending_approval' ||
      input.status === 'changes_requested' ||
      input.status === 'approved' ||
      input.status === 'scheduled' ||
      input.status === 'published' ||
      input.status === 'failed'
    ) {
      if (input.status === 'pending_approval') {
        post.addFeedback(
          input.approver,
          'caption',
          'Flag the CTA in the first line for review.',
        );
      } else if (input.status === 'changes_requested') {
        const changes = input.changes ?? [
          {
            section: 'caption' as PostSection,
            message: 'Tighten the caption before this goes live.',
          },
        ];
        for (const [index, change] of changes.entries()) {
          if (index === 0) {
            post.requestChanges(input.approver, change.message, change.section);
          } else {
            post.addFeedback(input.approver, change.section, change.message);
          }
        }
      } else {
        const alreadyResolved = post.addFeedback(
          input.approver,
          'hashtags',
          'Keep the first three tags, the rest are doing nothing for reach.',
        );
        post.resolveFeedback(input.author, alreadyResolved.id);
        post.approve(
          input.approver,
          'Approved. The crop and caption are working now.',
        );

        if (input.status === 'published' || input.status === 'failed') {
          post.beginPublishing(input.approver);
          if (input.status === 'published') {
            post.markPublished(
              input.approver,
              targets.map((target) => ({
                accountId: target.accountId,
                platform: target.platform,
                handle: target.handle,
                externalPostId: `demo_${post.id.slice(0, 8)}_${target.platform}`,
                url:
                  target.platform === 'instagram'
                    ? `https://www.instagram.com/p/demo_${post.id.slice(0, 8)}/`
                    : `https://www.tiktok.com/@${target.handle}/video/demo_${post.id.slice(0, 8)}`,
                publishedAt: new Date(),
                error: null,
              })),
            );
          } else {
            post.markFailed(input.approver, [
              {
                accountId: targets[0].accountId,
                platform: targets[0].platform,
                handle: targets[0].handle,
                externalPostId: null,
                url: null,
                publishedAt: null,
                error:
                  'The platform token expired. Reconnect the account and try again.',
              },
            ]);
          }
        }
      }
    }

    if (input.daysBack) {
      this.backdate(post, input.daysBack);
    }

    await this.posts.save(post);
  }

  private backdate(post: Post, days: number): void {
    const delta = days * 24 * 60 * 60 * 1000;
    const shift = (date: Date | null): Date | null =>
      date ? new Date(date.getTime() - delta) : null;

    post.createdAt = shift(post.createdAt) as Date;
    post.updatedAt = shift(post.updatedAt) as Date;
    post.publishedAt = shift(post.publishedAt);
    post.approval.requestedAt = shift(post.approval.requestedAt);
    post.approval.decidedAt = shift(post.approval.decidedAt);
    post.history = post.history.map((entry) => ({
      ...entry,
      at: shift(entry.at) as Date,
    }));
    post.feedback = post.feedback.map((item) => ({
      ...item,
      createdAt: shift(item.createdAt) as Date,
      resolvedAt: shift(item.resolvedAt),
    }));
    post.publishResults = post.publishResults.map((result) => ({
      ...result,
      publishedAt: shift(result.publishedAt),
    }));
  }
}

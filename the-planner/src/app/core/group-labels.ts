import type { PermissionGroup } from './models';

const DEFAULT_GROUP_NAMES: Record<string, string> = {
  Managers: $localize`:@@group.managers:Managers`,
  Creators: $localize`:@@group.creators:Creators`,
  Approvers: $localize`:@@group.approvers:Approvers`,
  Viewers: $localize`:@@group.viewers:Viewers`,
};

const DEFAULT_GROUP_DESCRIPTIONS: Record<string, string> = {
  Managers: $localize`:@@group.managersDescription:Full control over the workspace, its people and its publishing queue.`,
  Creators: $localize`:@@group.creatorsDescription:Draft posts, upload media, submit work and leave feedback.`,
  Approvers: $localize`:@@group.approversDescription:Review posts, approve them, request changes and publish approved work.`,
  Viewers: $localize`:@@group.viewersDescription:Read only access to the calendar and reports.`,
};

export const NO_GROUP_LABEL = $localize`:@@people.noGroup:No group`;

export function groupNameLabel(name: string | null | undefined): string {
  if (!name) {
    return NO_GROUP_LABEL;
  }
  return DEFAULT_GROUP_NAMES[name] ?? name;
}

export function groupDisplayName(group: PermissionGroup): string {
  return group.system ? (DEFAULT_GROUP_NAMES[group.name] ?? group.name) : group.name;
}

export function groupDescriptionLabel(group: PermissionGroup): string {
  if (group.system) {
    const translated = DEFAULT_GROUP_DESCRIPTIONS[group.name];
    if (translated) {
      return translated;
    }
  }
  return group.description || $localize`:@@people.noDescription:No description.`;
}

type ScheduleActivity = {
  id: string;
  originalId?: string;
  floor: string;
  macro: string;
  service: string;
  isParent?: boolean;
  inheritedDependenciesFrom?: string;
  predecessors?: string[];
  successors?: string[];
  responsible?: string;
  end?: string;
};

export function indexPlanningDependencies(
  schedule: ScheduleActivity[],
  familyKey: (activity: ScheduleActivity) => string,
  isParent: (activity: ScheduleActivity) => boolean
) {
  const byId = new Map<string, ScheduleActivity>();
  const byOriginalId = new Map<string, ScheduleActivity[]>();
  const parents = new Map<string, ScheduleActivity>();
  const children = new Map<string, ScheduleActivity[]>();
  for (const activity of schedule) {
    if (!activity) continue;
    byId.set(activity.id, activity);
    if (activity.originalId) {
      const id = String(activity.originalId).trim();
      if (!byOriginalId.has(id)) byOriginalId.set(id, []);
      byOriginalId.get(id)!.push(activity);
    }
    const family = familyKey(activity);
    if (isParent(activity)) parents.set(family, activity);
    else {
      if (!children.has(family)) children.set(family, []);
      children.get(family)!.push(activity);
    }
  }

  const resolve = (id: string) => {
    const key = String(id ?? '').trim();
    const exact = byId.get(key);
    return exact ? [exact] : byOriginalId.get(key) || [];
  };
  const successors = new Map<string, Set<ScheduleActivity>>();
  const prerequisites = new Map<string, Set<string>>();
  const addLink = (from: string, to: ScheduleActivity) => {
    if (from === to.id) return;
    if (!successors.has(from)) successors.set(from, new Set());
    if (!prerequisites.has(to.id)) prerequisites.set(to.id, new Set());
    successors.get(from)!.add(to);
    prerequisites.get(to.id)!.add(from);
  };

  for (const activity of byId.values()) {
    const inheritedFrom = activity.inheritedDependenciesFrom && byId.get(activity.inheritedDependenciesFrom);
    for (const id of activity.successors || []) {
      if (inheritedFrom && inheritedFrom.successors?.includes(id)) continue;
      for (const target of resolve(id)) addLink(activity.id, target);
    }
    for (const id of activity.predecessors || []) {
      if (inheritedFrom && inheritedFrom.predecessors?.includes(id)) continue;
      const sources = resolve(id);
      for (const source of sources) addLink(source.id, activity);
      if (!sources.length && String(id ?? '').trim()) {
        if (!prerequisites.has(activity.id)) prerequisites.set(activity.id, new Set());
        prerequisites.get(activity.id)!.add(String(id).trim());
      }
    }
  }

  const getChildren = (activity: ScheduleActivity) => isParent(activity) ? children.get(familyKey(activity)) || [] : [];

  return {
    releasedBy(sourceId: string, progress: (activity: ScheduleActivity) => number) {
      const source = byId.get(sourceId);
      if (!source) return [];

      const isComplete = (activity: ScheduleActivity) => {
        const parts = getChildren(activity);
        return parts.length ? parts.every(part => progress(part) >= 100) : progress(activity) >= 100;
      };
      const parentOfSource = parents.get(familyKey(source));
      const released = new Set<ScheduleActivity>(successors.get(sourceId));
      if (parentOfSource && parentOfSource !== source && isComplete(parentOfSource)) {
        for (const activity of successors.get(parentOfSource.id) || []) released.add(activity);
      }

      const candidates = new Set<ScheduleActivity>();
      for (const activity of released) {
        const parts = getChildren(activity);
        for (const candidate of parts.length ? parts : [activity]) candidates.add(candidate);
      }

      return [...candidates].filter(candidate => {
        if (candidate.id === sourceId) return false;
        const parent = parents.get(familyKey(candidate));
        const parentRequirements = parent && parent !== candidate ? prerequisites.get(parent.id) : undefined;
        const required = [
          ...(prerequisites.get(candidate.id) || []),
          ...(parentRequirements || [])
        ];
        return required.every(id => {
          const prerequisite = byId.get(id);
          return prerequisite && isComplete(prerequisite);
        });
      });
    }
  };
}

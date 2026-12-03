import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';

export type PackageDetails = {
  serviceComplement?: string;
  delayReason?: string;
  observations?: string;
  efetivo?: number | null;
};

export type WeekPackageDetailsPatch = {
  weekId: string;
  packages: Record<string, PackageDetails | null>;
};

export const planningPackageDetailsDocumentId = (projectId: string, weekId: string) => `${projectId}_planning_packages_${weekId}`;

type Snapshot = {
  path: string;
  details: Record<string, PackageDetails | null>;
  error?: Error;
};

export function usePlanningPackageDetails(db: Firestore | null, collection: string, projectId: string, weekId: string) {
  const ref = useMemo(() => db && projectId ? doc(db, collection, planningPackageDetailsDocumentId(projectId, weekId)) : null,
    [db, collection, projectId, weekId]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => {
    if (!ref) return;
    return onSnapshot(ref, next => {
      setSnapshot({ path: ref.path, details: next.data() || {} });
    }, error => {
      setSnapshot({ path: ref.path, details: {}, error });
    });
  }, [ref]);

  const current = ref && snapshot?.path === ref.path ? snapshot : null;
  const ready = !!current && !current.error;
  return { details: current?.details, ready, error: current?.error };
}

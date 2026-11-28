import type { Project, Task } from '@ayatodoist/core-kernel';

export interface ProjectTreeNode extends Project {
  /** Child projects that belong to this project (by parentId). */
  children: ProjectTreeNode[];
  /** How deep this node is in the tree (0 = root). */
  depth: number;
  /** Whether this node has children and should show an expand/collapse toggle. */
  hasChildren: boolean;
  /** Whether this node is currently expanded in the UI. */
  expanded: boolean;
}

/**
 * Builds a hierarchical tree from a flat list of projects.
 *
 * - Projects with no `parentId` (or a `parentId` that does not match any project)
 *   become root nodes.
 * - Projects whose `parentId` matches an existing project become children of that parent.
 * - Circular references are detected and broken: if following parent links would loop,
 *   the project is treated as a root node.
 * - Projects with a `parentId` pointing to a missing project are still rendered as roots
 *   so flat projects never break.
 */
export function buildProjectTree(
  projects: Project[],
  options?: { expandedByIds?: Set<string> },
): ProjectTreeNode[] {
  const expandedByIds = options?.expandedByIds ?? new Set<string>();
  const projectMap = new Map<string, Project>();
  for (const project of projects) {
    projectMap.set(project.id, project);
  }

  // Detect circular references: for each project, follow parent links up to a limit.
  const visited = new Set<string>();
  const ancestors = new Map<string, Set<string>>();

  function getAncestors(projectId: string): Set<string> {
    if (ancestors.has(projectId)) return ancestors.get(projectId)!;
    const result = new Set<string>();
    const stack = [projectId];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (seen.has(current)) {
        // Circular reference detected — mark all as root candidates.
        result.clear();
        result.add('__circular__');
        break;
      }
      seen.add(current);
      const project = projectMap.get(current);
      if (!project || !project.parentId) {
        for (const id of seen) result.add(id);
        break;
      }
      if (current !== projectId) result.add(current);
      stack.push(project.parentId);
    }
    ancestors.set(projectId, result);
    return result;
  }

  // Build tree: assign each project to its parent (if parent exists and no cycle).
  const childrenMap = new Map<string, ProjectTreeNode[]>();
  const roots: ProjectTreeNode[] = [];

  for (const project of projects) {
    const node: ProjectTreeNode = {
      ...project,
      children: [],
      depth: 0,
      hasChildren: false,
      expanded: expandedByIds.has(project.id),
    };

    const parentId = project.parentId;
    if (!parentId) {
      // No parent → root.
      roots.push(node);
      continue;
    }

    const parent = projectMap.get(parentId);
    if (!parent) {
      // Parent does not exist → treat as root (flat project fallback).
      roots.push(node);
      continue;
    }

    // Check for circular references.
    const ancestorSet = getAncestors(project.id);
    if (ancestorSet.has('__circular__') || ancestorSet.has(project.id)) {
      // Circular reference — treat as root.
      roots.push(node);
      continue;
    }

    // Assign to parent.
    if (!childrenMap.has(parentId)) {
      childrenMap.set(parentId, []);
    }
    childrenMap.get(parentId)!.push(node);
  }

  // Recursively assign depths and children.
  function assignDepths(nodes: ProjectTreeNode[], depth: number): void {
    for (const node of nodes) {
      node.depth = depth;
      node.hasChildren = node.children.length > 0;
      if (node.expanded && node.hasChildren) {
        const childNodes = childrenMap.get(node.id) ?? [];
        node.children = childNodes;
        assignDepths(node.children, depth + 1);
      } else {
        // Even when collapsed, we still track children for count aggregation.
        const childNodes = childrenMap.get(node.id) ?? [];
        node.children = childNodes;
        // Don't recurse into children when collapsed for depth assignment
        // but we still need correct depths for visual representation.
        // We'll compute depths lazily when expanding.
      }
    }
  }

  // First pass: assign depths for root nodes.
  assignDepths(roots, 0);

  // Sort children within each parent by orderKey.
  function sortChildren(nodes: ProjectTreeNode[]): void {
    for (const node of nodes) {
      node.children.sort((a, b) => {
        const aOrder = a.orderKey ?? '~';
        const bOrder = b.orderKey ?? '~';
        return aOrder < bOrder ? -1 : aOrder > bOrder ? 1 : 0;
      });
      sortChildren(node.children);
    }
  }

  sortChildren(roots);

  return roots;
}

/**
 * Recursively collects all descendant project IDs for a given project.
 * Used to filter tasks that belong to a project and all its subprojects.
 */
export function collectDescendantProjectIds(
  projectId: string,
  projects: Project[],
): string[] {
  const result: string[] = [];
  const projectMap = new Map<string, Project>();
  for (const project of projects) {
    projectMap.set(project.id, project);
  }

  const visited = new Set<string>();

  function visit(id: string): void {
    if (visited.has(id)) return;
    visited.add(id);
    const project = projectMap.get(id);
    if (!project) return;
    for (const child of projects.filter((p) => p.parentId === id)) {
      result.push(child.id);
      visit(child.id);
    }
  }

  visit(projectId);
  return result;
}

/**
 * Computes the total count of active (incomplete, non-deleted) tasks
 * belonging to a project and all its recursive descendants.
 */
export function computeProjectTaskCount(
  projectId: string,
  tasks: Task[],
  projects: Project[],
): number {
  const descendantIds = collectDescendantProjectIds(projectId, projects);
  const allIds = new Set([projectId, ...descendantIds]);
  return tasks.filter(
    (task) =>
      allIds.has(task.projectId) &&
      !task.isCompleted &&
      !task.deletedAt,
  ).length;
}

/**
 * Finds a project by id with tolerant string/number coercion.
 * Returns the project and its subtree path (list of ancestor ids).
 */
export function findProjectById(
  projects: Project[],
  projectId: string | null | undefined,
): Project | null {
  if (!projectId) return null;
  const target = String(projectId);
  for (const project of projects) {
    if (project && String(project.id) === target) {
      return project;
    }
  }
  return null;
}

import { DepGraphBuildOptions, PackageJsonBase } from './types';
import { createFromJSON, DepGraphBuilder } from '@snyk/dep-graph';
import type { NodeInfo } from '@snyk/dep-graph/dist/core/types';
import { NormalisedPkgs } from './types';
import { OutOfSyncError } from '../errors';
import { parseJsonFile } from '../utils';
import { LockfileType } from '../parsers';
import { parseNpmAlias } from '../aliasesPreprocessors/pkgJson';
import { getComponentMetadataLabels } from '../component-metadata-labels';

export type Dependencies = Record<
  string,
  { version: string; isDev: boolean; isOptional?: boolean; isPeer?: boolean }
>;

export interface PkgNode {
  id: string;
  name: string;
  version: string;
  dependencies: Dependencies;
  isDev: boolean;
  missingLockFileEntry?: boolean;
  inBundle?: boolean;
  key?: string;
  // Raw lockfile metadata, emitted as component-metadata labels when requested.
  integrity?: string;
  resolved?: string;
  alias?: {
    aliasName: string;
    aliasTargetDepName: string;
    semver: string;
    version: string;
  };
}

export const createNodeInfo = (
  options: DepGraphBuildOptions,
  scope = 'unknown',
): NodeInfo | undefined => {
  if (options.showNpmScope) {
    return {
      labels: {
        'npm:scope': scope,
      },
    };
  }
  return;
};

export const addPkgNodeToGraph = (
  depGraphBuilder: DepGraphBuilder,
  node: PkgNode,
  options: {
    isCyclic?: boolean;
    isWorkspacePkg?: boolean;
    showNpmScope?: boolean;
    includeComponentMetadata?: boolean;
  },
): DepGraphBuilder => {
  return depGraphBuilder.addPkgNode(
    { name: node.name, version: node.version },
    node.id,
    {
      labels: {
        scope: node.isDev ? 'dev' : 'prod',
        ...(options.showNpmScope && {
          'npm:scope': node.isDev ? 'dev' : 'prod',
        }),
        ...(options.isCyclic && { pruned: 'cyclic' }),
        ...(options.isWorkspacePkg && { pruned: 'true' }),
        ...(node.missingLockFileEntry && { missingLockFileEntry: 'true' }),
        ...(node.alias && {
          alias: `${node.alias.aliasName}=>${node.alias.aliasTargetDepName}@${node.version}`,
        }),
        ...(options.includeComponentMetadata &&
          getComponentMetadataLabels(node)),
      },
    },
  );
};

/**
 * A package reachable from both a prod and a dev dependency is prod, as npm and pnpm label it.
 * The simple yarn builders and the pnpm builder visit a shared package once per top-level
 * dependency, and DepGraphBuilder.addPkgNode overwrites a node's labels, so the last visit
 * would win, and dev roots are visited last. Once a node id has been labelled prod it stays prod, whatever order
 * the visits come in.
 */
export const isDevPreferringProd = (
  prodNodeIds: Set<string>,
  nodeId: string,
  isDev: boolean,
): boolean => {
  if (!isDev) {
    prodNodeIds.add(nodeId);
    return false;
  }
  return !prodNodeIds.has(nodeId);
};

const PRUNED_SUFFIX = ':pruned';

type PkgNodeArgs = Parameters<DepGraphBuilder['addPkgNode']>;

// Per builder: for each parent node, the node it links to for each package, keyed by the
// package's unpruned node id, and the ids of the `:pruned` nodes added.
interface LinkedDeps {
  links: Map<string, Map<string, string>>;
  prunedNodeIds: Set<string>;
}
const linkedDepsByBuilder = new WeakMap<DepGraphBuilder, LinkedDeps>();

const getLinkedDeps = (depGraphBuilder: DepGraphBuilder): LinkedDeps => {
  let linkedDeps = linkedDepsByBuilder.get(depGraphBuilder);
  if (!linkedDeps) {
    linkedDeps = { links: new Map(), prunedNodeIds: new Set() };
    linkedDepsByBuilder.set(depGraphBuilder, linkedDeps);
  }
  return linkedDeps;
};

/**
 * Record a link from a parent to a dependency, linking the parent to each package once. If the
 * parent links to both a package's full node and its `:pruned` copy, the full node wins.
 * The links are connected by buildWithLinkedDeps.
 *
 * With pruneWithinTopLevelDeps, the simple yarn builders and the pnpm builder start a fresh
 * visited set for each top-level dependency, but node ids are shared across the graph. A node
 * reached from two top-level dependencies is walked twice, and its child can be already visited
 * in one walk (linked as `:pruned`) and not in the other (linked as the full node). Keeping both
 * links counts every path through that parent twice. A `:pruned` link is only right for the walk
 * that made it, while the full link is right for every walk that reaches the parent, so keeping
 * the full link loses no path.
 */
export const linkDep = (
  depGraphBuilder: DepGraphBuilder,
  parentNodeId: string,
  depNodeId: string,
): void => {
  const { links } = getLinkedDeps(depGraphBuilder);
  let parentDeps = links.get(parentNodeId);
  if (!parentDeps) {
    parentDeps = new Map();
    links.set(parentNodeId, parentDeps);
  }
  const isPruned = depNodeId.endsWith(PRUNED_SUFFIX);
  const unprunedId = isPruned
    ? depNodeId.slice(0, -PRUNED_SUFFIX.length)
    : depNodeId;
  if (isPruned && parentDeps.has(unprunedId)) {
    return;
  }
  parentDeps.set(unprunedId, depNodeId);
};

/**
 * Add a `:pruned` node. buildWithLinkedDeps drops it if no kept link points to it, so a pruned
 * copy whose links were all replaced by the full node is not left in the graph without a parent.
 */
export const addPrunedPkgNode = (
  depGraphBuilder: DepGraphBuilder,
  ...args: PkgNodeArgs
): void => {
  getLinkedDeps(depGraphBuilder).prunedNodeIds.add(args[1]);
  depGraphBuilder.addPkgNode(...args);
};

/**
 * Connect the links recorded with linkDep and build the graph, without any `:pruned` node
 * that no kept link points to.
 */
export const buildWithLinkedDeps = (depGraphBuilder: DepGraphBuilder) => {
  const { links, prunedNodeIds } = getLinkedDeps(depGraphBuilder);
  linkedDepsByBuilder.delete(depGraphBuilder);
  const unlinkedPrunedIds = new Set(prunedNodeIds);
  for (const [parentNodeId, parentDeps] of links) {
    for (const depNodeId of parentDeps.values()) {
      depGraphBuilder.connectDep(parentNodeId, depNodeId);
      unlinkedPrunedIds.delete(depNodeId);
    }
  }
  const depGraph = depGraphBuilder.build();
  if (unlinkedPrunedIds.size === 0) {
    return depGraph;
  }
  // DepGraphBuilder cannot remove a node, so rebuild the graph from its JSON without them.
  const json = depGraph.toJSON();
  json.graph.nodes = json.graph.nodes.filter(
    (node) => !unlinkedPrunedIds.has(node.nodeId),
  );
  return createFromJSON(json);
};

/**
 * Get top level dependencies from the given package json object which is parsed from a package.json file.
 * This includes both prod dependencies and dev dependencies supposing includeDevDeps is supported.
 */
export const getTopLevelDeps = (
  pkgJson: PackageJsonBase,
  options: {
    includeDevDeps: boolean;
    includeOptionalDeps?: boolean;
    includePeerDeps?: boolean;
  },
): Dependencies => {
  const prodDeps = getGraphDependencies(pkgJson.dependencies || {}, {
    isDev: false,
  });

  const devDeps = getGraphDependencies(pkgJson.devDependencies || {}, {
    isDev: true,
  });

  const optionalDeps = options.includeOptionalDeps
    ? getGraphDependencies(pkgJson.optionalDependencies || {}, {
        isDev: false,
        isOptional: true,
      })
    : {};

  const peerDeps = options.includePeerDeps
    ? getGraphDependencies(pkgJson.peerDependencies || {}, { isDev: false })
    : {};

  const deps = { ...prodDeps, ...optionalDeps, ...peerDeps };

  if (pkgJson.aliases) {
    for (const alias of Object.keys(pkgJson.aliases)) {
      // Only add alias metadata to dependencies that are actually in deps
      if (deps[alias]) {
        deps[alias] = {
          ...deps[alias],
          ...{ alias: { ...pkgJson.aliases[alias] } },
        };
      }
    }
  }

  if (options.includeDevDeps) {
    // Ensure dev dependency 'isDev' flags are correctly set.
    // Dev dependencies are applied last to override shared keys with regular dependencies.
    return { ...deps, ...devDeps };
  }

  // For includeDevDeps option set to false, simulate pnpm install --prod
  // by excluding all devDependencies,
  // ignoring potential duplicates in other dependency lists.
  // https://pnpm.io/cli/install#--prod--p
  return Object.keys(deps)
    .filter((packageName) => !devDeps.hasOwnProperty(packageName))
    .reduce((result, packageName) => {
      result[packageName] = deps[packageName];
      return result;
    }, {});
};

/**
 * Validates if a package name is valid for inclusion in dependency graph.
 * Invalid cases include:
 * - Empty names
 * - Scoped packages with empty names after the scope (e.g., "@types/")
 */
function isValidPackageName(name: string): boolean {
  if (!name || name.trim() === '') {
    return false;
  }

  // Check for scoped packages with empty names after the scope
  // e.g., "@types/" is invalid (ends with slash after scope)
  if (name.startsWith('@')) {
    const slashIndex = name.indexOf('/');
    if (slashIndex !== -1) {
      // Get the part after the scope
      const afterScope = name.substring(slashIndex + 1);
      // Invalid if nothing after the slash or only whitespace
      if (!afterScope || afterScope.trim() === '') {
        return false;
      }
    }
  }

  return true;
}

/**
 * Converts dependencies parsed from the a lock file to a dependencies object required by the graph.
 * For example, { 'mime-db': '~1.12.0' } will be converted to { 'mime-db': { version: '~1.12.0', isDev: true/false } }.
 */
export const getGraphDependencies = (
  dependencies: Record<string, string>,
  options: {
    isDev: boolean;
    isOptional?: boolean;
  },
): Dependencies => {
  return Object.entries(dependencies).reduce(
    (pnpmDeps: Dependencies, [name, semver]) => {
      // Skip invalid package names to prevent downstream errors
      if (!isValidPackageName(name)) {
        return pnpmDeps;
      }

      pnpmDeps[name] = {
        version: semver,
        isDev: options.isDev,
        isOptional: options.isOptional || false,
      };
      return pnpmDeps;
    },
    {},
  );
};

/**
 * Converts a package's peerDependencies into graph dependencies.
 *
 * From npm v7 onwards peer dependencies are installed by default and recorded
 * in the lockfile (flagged `"peer": true`), so they are a real part of the
 * resolved tree and must be scanned. The only peers npm does NOT auto-install
 * are those explicitly marked optional in `peerDependenciesMeta`, so those are
 * excluded here. Dependencies are flagged `isPeer` so the graph builder can
 * tolerate a peer that is absent from the lockfile (e.g. an unmet/conflicting
 * peer) by skipping it, rather than treating it as an out-of-sync lockfile.
 */
export const getPeerDependencies = (
  peerDependencies: Record<string, string> | undefined,
  peerDependenciesMeta: Record<string, { optional?: boolean }> | undefined,
  options: {
    isDev: boolean;
  },
): Dependencies => {
  if (!peerDependencies) {
    return {};
  }
  return Object.entries(peerDependencies).reduce(
    (peerDeps: Dependencies, [name, semver]) => {
      // Skip invalid package names to prevent downstream errors
      if (!isValidPackageName(name)) {
        return peerDeps;
      }
      // Optional peer dependencies are not installed by npm v7+ by default.
      if (peerDependenciesMeta?.[name]?.optional) {
        return peerDeps;
      }
      peerDeps[name] = {
        version: semver,
        isDev: options.isDev,
        isPeer: true,
      };
      return peerDeps;
    },
    {},
  );
};

export function parsePkgJson(pkgJsonContent: string): PackageJsonBase {
  const parsedPkgJson = parseJsonFile<PackageJsonBase>(
    pkgJsonContent,
    'package.json',
  );
  if (!parsedPkgJson.name) {
    parsedPkgJson.name = 'package.json';
  }
  return parsedPkgJson;
}

export const getChildNode = (
  name: string,
  depInfo: {
    version: string;
    isDev: boolean;
    isOptional?: boolean;
    alias?: {
      aliasName: string;
      aliasTargetDepName: string;
      semver: string;
      version: string;
    };
  },
  pkgs: NormalisedPkgs,
  strictOutOfSync: boolean,
  includeOptionalDeps: boolean,
) => {
  const childNodeKey = `${name}@${depInfo.version}`;
  let childNode: PkgNode;

  // Check if this lockfile entry is for an aliased package
  // by looking for a corresponding npm: entry in the lockfile
  let aliasInfo = depInfo.alias;
  if (!aliasInfo && pkgs[childNodeKey]) {
    // Look for any key in pkgs that matches the pattern: name@npm:*
    // and has the same version as our current entry
    for (const key in pkgs) {
      if (key.startsWith(`${name}@npm:`)) {
        const pkgEntry = pkgs[key];
        if (pkgEntry.version === pkgs[childNodeKey].version) {
          // Extract the npm: portion and parse it using the shared helper
          const npmPortion = key.substring(name.length + 1); // Remove "name@" prefix
          const parsed = parseNpmAlias(npmPortion);
          if (parsed) {
            const targetPkgName = parsed.packageName;
            // Only add alias info if the alias name is different from the target name
            if (targetPkgName !== name) {
              aliasInfo = {
                aliasName: name,
                aliasTargetDepName: targetPkgName,
                semver: parsed.version,
                version: parsed.version,
              };
            }
            break;
          }
        }
      }
    }
  }

  if (!pkgs[childNodeKey]) {
    // Handle optional dependencies that don't have separate package entries
    if (depInfo.isOptional) {
      childNode = {
        id: childNodeKey,
        name: aliasInfo?.aliasTargetDepName ?? name,
        version: depInfo.version,
        dependencies: {},
        isDev: depInfo.isDev,
        missingLockFileEntry: true,
        alias: aliasInfo,
      };
    } else if (strictOutOfSync && !/^file:/.test(depInfo.version)) {
      throw new OutOfSyncError(childNodeKey, LockfileType.yarn);
    } else {
      childNode = {
        id: childNodeKey,
        name: aliasInfo?.aliasTargetDepName ?? name,
        version: depInfo.version,
        dependencies: {},
        isDev: depInfo.isDev,
        missingLockFileEntry: true,
        alias: aliasInfo,
      };
    }
  } else {
    const depData = pkgs[childNodeKey];
    const dependencies = getGraphDependencies(depData.dependencies || {}, {
      isDev: depInfo.isDev,
    });
    const optionalDependencies = includeOptionalDeps
      ? getGraphDependencies(depData.optionalDependencies || {}, {
          isDev: depInfo.isDev,
          isOptional: true,
        })
      : {};
    childNode = {
      id: `${name}@${depData.version}`,
      name: aliasInfo?.aliasTargetDepName ?? name,
      version: depData.version,
      dependencies: { ...dependencies, ...optionalDependencies },
      isDev: depInfo.isDev,
      alias: aliasInfo,
      // Raw lockfile metadata, emitted as component-metadata labels when requested (yarn v1).
      integrity: depData.integrity,
      resolved: depData.resolved,
    };
  }

  return childNode;
};

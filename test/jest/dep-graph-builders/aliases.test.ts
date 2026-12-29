import { join } from 'path';
import { readFileSync } from 'fs';
import {
  buildDepTreeFromFiles,
  parseNpmLockV2Project,
  parsePnpmProject,
  parseYarnLockV1Project,
  parseYarnLockV2Project,
} from '../../../lib/';

describe('Testing aliases for yarn', () => {
  it('match aliased package - yarn-lock-v1', async () => {
    const pkgJsonContent = readFileSync(
      join(__dirname, `./fixtures/aliases/yarn-lock-v1/package.json`),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(__dirname, `./fixtures/aliases/yarn-lock-v1/yarn.lock`),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV1Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        includePeerDeps: false,
        pruneLevel: 'withinTopLevelDeps',
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    const pkgs = newDepGraph.getPkgs();
    expect(pkgs.some((x) => x.name === 'pkg')).toBeFalsy();
    expect(pkgs.some((x) => x.name === '@yao-pkg/pkg')).toBeTruthy();
    expect(JSON.stringify(newDepGraph)).toContain(
      '"alias":"pkg=>@yao-pkg/pkg@6.5.0"',
    );
  });

  it('match aliased package also used in transitive deps - yarn-lock-v1', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-npm-alias-also-on-transitive/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-npm-alias-also-on-transitive/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV1Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        includePeerDeps: false,
        pruneLevel: 'withinTopLevelDeps',
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;

    const pkgs = newDepGraph.getPkgs();
    expect(pkgs.some((x) => x.name === 'pkg')).toBeFalsy();
    expect(pkgs.some((x) => x.name === '@yao-pkg/pkg')).toBeTruthy();
  });

  it('match aliased package also used in transitive deps - prune cycles - yarn-lock-v1', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-npm-alias-also-on-transitive/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-npm-alias-also-on-transitive/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV1Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        includePeerDeps: false,
        pruneLevel: 'cycles',
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    const pkgs = newDepGraph.getPkgs();
    expect(pkgs.some((x) => x.name === 'pkg')).toBeFalsy();
    expect(pkgs.some((x) => x.name === '@yao-pkg/pkg')).toBeTruthy();
  });

  it('ignore aliased package in transitive deps - yarn-lock-v1', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-npm-prefixed-sub-dep-version/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-npm-prefixed-sub-dep-version/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV1Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        includePeerDeps: false,
        pruneLevel: 'withinTopLevelDeps',
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    const pkgs = newDepGraph.getPkgs();
    // expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(pkgs.some((x) => x.name === 'pkg')).toBeFalsy();
    expect(pkgs.some((x) => x.name === '@yao-pkg/pkg')).toBeTruthy();
  });

  it('match aliased package - yarn-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(__dirname, `./fixtures/aliases/yarn-lock-v2/package.json`),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(__dirname, `./fixtures/aliases/yarn-lock-v2/yarn.lock`),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV2Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        strictOutOfSync: true,
        pruneWithinTopLevelDeps: true,
        honorAliases: true,
      },
    );
    expect(newDepGraph).toBeDefined;
    const pkgs = newDepGraph.getPkgs();
    // With the fix, alias packages are created with the alias name
    expect(pkgs.some((x) => x.name === 'pkg')).toBeTruthy();
    expect(JSON.stringify(newDepGraph)).toContain(
      '"alias":"pkg=>@yao-pkg/pkg@6.5.0"',
    );
  });

  it('match aliased package also used in transitive deps - yarn-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v2-with-npm-alias-also-on-transitive/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v2-with-npm-alias-also-on-transitive/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV2Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        strictOutOfSync: true,
        pruneWithinTopLevelDeps: true,
        honorAliases: true,
      },
    );
    expect(newDepGraph).toBeDefined;
    const pkgs = newDepGraph.getPkgs();
    // With the fix, alias packages are created with the alias name
    expect(pkgs.some((x) => x.name === 'pkg')).toBeTruthy();
  });

  it('ignore aliased package in transitive deps - yarn-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v2-with-npm-prefixed-sub-dep-version/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v2-with-npm-prefixed-sub-dep-version/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV2Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        strictOutOfSync: true,
        pruneWithinTopLevelDeps: true,
        honorAliases: true,
      },
    );
    expect(newDepGraph).toBeDefined;
    const pkgs = newDepGraph.getPkgs();
    // With the fix, alias packages are created with the alias name
    expect(pkgs.some((x) => x.name === 'pkg')).toBeTruthy();
  });
});
describe('Testing aliases for npm', () => {
  it('match aliased package - npm-lock-v1', async () => {
    const rootPath = join(__dirname, './fixtures/aliases/npm-lock-v1');

    const newDepGraph = await buildDepTreeFromFiles(
      rootPath,
      join(__dirname, `./fixtures/aliases/npm-lock-v1/package.json`),
      join(__dirname, `./fixtures/aliases/npm-lock-v1/package-lock.json`),
      true,
      true,
      true,
    );
    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(newDepGraph.dependencies['pkg'].name).toStrictEqual('@yao-pkg/pkg');
  });
  it('match aliased package also used in transitive deps - npm-lock-v1', async () => {
    const rootPath = join(
      __dirname,
      './fixtures/aliases/npm-lock-v1-with-npm-alias-also-on-transitive',
    );

    const newDepGraph = await buildDepTreeFromFiles(
      rootPath,
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v1-with-npm-alias-also-on-transitive/package.json`,
      ),
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v1-with-npm-alias-also-on-transitive/package-lock.json`,
      ),
      true,
      true,
      true,
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(newDepGraph.dependencies['pkg'].name).toStrictEqual('@yao-pkg/pkg');
  });
  it('match aliased package - npm-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(__dirname, `./fixtures/aliases/npm-lock-v2/package.json`),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(__dirname, `./fixtures/aliases/npm-lock-v2/package-lock.json`),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg@');
    expect(JSON.stringify(newDepGraph)).not.toContain('"pkg@"');
  });
  it('match aliased package also used in transitive deps - npm-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v2-with-npm-alias-also-on-transitive/package.json`,
      ),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v2-with-npm-alias-also-on-transitive/package-lock.json`,
      ),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );
    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(JSON.stringify(newDepGraph)).not.toContain('"pkg@"');
  });
  it('match aliased package - npm-lock-v3', async () => {
    const pkgJsonContent = readFileSync(
      join(__dirname, `./fixtures/aliases/npm-lock-v3/package.json`),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(__dirname, `./fixtures/aliases/npm-lock-v3/package-lock.json`),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(JSON.stringify(newDepGraph)).not.toContain('"pkg@"');
  });
  it('match aliased package also used in transitive deps - npm-lock-v3', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v3-with-npm-alias-also-on-transitive/package.json`,
      ),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v3-with-npm-alias-also-on-transitive/package-lock.json`,
      ),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(JSON.stringify(newDepGraph)).not.toContain('"pkg@"');
  });
  it('ignore aliased package in transitive deps not throwing out of sync error - npm-lock-v1 testing', async () => {
    const rootPath = join(__dirname, './fixtures/aliases/npm-lock-v1');

    const newDepGraph = await buildDepTreeFromFiles(
      rootPath,
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v1-with-npm-prefixed-sub-dep-version/package.json`,
      ),
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v1-with-npm-prefixed-sub-dep-version/package-lock.json`,
      ),
      true,
      true,
      true,
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
    expect(JSON.stringify(newDepGraph)).not.toContain('"pkg@"');
  });
  it('ignore aliased package in transitive deps not throwing out of sync error - npm-lock-v2 testing', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v2-with-npm-prefixed-sub-dep-version/package.json`,
      ),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v2-with-npm-prefixed-sub-dep-version/package-lock.json`,
      ),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
  });
  it('ignore aliased package in transitive deps not throwing out of sync error - npm-lock-v3 testing', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v3-with-npm-prefixed-sub-dep-version/package.json`,
      ),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v3-with-npm-prefixed-sub-dep-version/package-lock.json`,
      ),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
  });
  it('match aliased same package used in different version across several alias names - npm-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v2-with-same-package-in-many-aliases/package.json`,
      ),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/npm-lock-v2-with-same-package-in-many-aliases/package-lock.json`,
      ),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
    expect(JSON.stringify(newDepGraph)).toContain('hello-world-npm@1.1.1');
    expect(JSON.stringify(newDepGraph)).toContain('hello-world-npm@1.1.0');
  });
  it('match aliased package in overrides - npm-lock-v2', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/npm-lock-v2/override-with-alias/package.json`,
      ),
      'utf8',
    );
    const pkgLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/npm-lock-v2/override-with-alias/package-lock.json`,
      ),
      'utf8',
    );

    const newDepGraph = await parseNpmLockV2Project(
      pkgJsonContent,
      pkgLockContent,
      {
        includeDevDeps: true,
        includeOptionalDeps: true,
        pruneCycles: true,
        strictOutOfSync: true,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined;
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();

    // elliptic should be aliased to dry-uninstall
    const depGraphJson = JSON.stringify(newDepGraph);
    expect(depGraphJson).toContain('dry-uninstall');

    // Verify the alias metadata is present
    expect(depGraphJson).toContain('"alias":"elliptic=>dry-uninstall@0.3.0"');
  });

  it('match aliased package in resolutions field - yarn-lock-v1', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-resolutions/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v1-with-resolutions/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV1Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: false,
        includeOptionalDeps: false,
        includePeerDeps: false,
        pruneLevel: 'cycles',
        strictOutOfSync: false,
        honorAliases: true,
      },
    );

    expect(newDepGraph).toBeDefined();
    expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();

    // ms should be aliased to dry-uninstall via resolutions
    const depGraphJson = JSON.stringify(newDepGraph);
    expect(depGraphJson).toContain('dry-uninstall');

    // Verify the alias metadata is present (version will be from lockfile)
    expect(depGraphJson).toContain('"alias":"ms=>dry-uninstall');
  });

  it('uses the resolved package name for npm alias in resolutions - yarn-lock-v4', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v4-with-resolutions/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v4-with-resolutions/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV2Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: false,
        includeOptionalDeps: true,
        strictOutOfSync: true,
        pruneWithinTopLevelDeps: false,
        honorAliases: true,
      },
    );

    const pkgs = newDepGraph.getPkgs();
    expect(pkgs.some((x) => x.name === 'fast-uri' && x.version === '3.1.9')).toBeTruthy();
    expect(pkgs.some((x) => x.name === 'uri-js')).toBeFalsy();
  });

  it('keeps original and resolution-aliased packages distinct - yarn-lock-v4', async () => {
    const pkgJsonContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v4-with-partial-resolution-alias/package.json`,
      ),
      'utf8',
    );
    const yarnLockContent = readFileSync(
      join(
        __dirname,
        `./fixtures/aliases/yarn-lock-v4-with-partial-resolution-alias/yarn.lock`,
      ),
      'utf8',
    );

    const newDepGraph = await parseYarnLockV2Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: false,
        includeOptionalDeps: true,
        strictOutOfSync: true,
        pruneWithinTopLevelDeps: false,
        honorAliases: true,
      },
    );

    const pkgs = newDepGraph.getPkgs();
    expect(pkgs.some((x) => x.name === 'lodash' && x.version === '4.17.20')).toBeTruthy();
    expect(pkgs.some((x) => x.name === 'lodash-es' && x.version === '4.17.20')).toBeTruthy();
  });

  it('does not treat non-alias resolution locators as package names - yarn-lock-v4', async () => {
    const pkgJsonContent = JSON.stringify({
      name: 'non-alias-resolutions',
      version: '1.0.0',
      dependencies: {
        parent: '1.0.0',
      },
      resolutions: {
        pinned: 'npm:1.2.3',
        patched: 'patch:patched@npm%3A1.2.3#./patches/patched.patch',
        gitdep: 'git@github.com:example/repo.git',
      },
    });
    const yarnLockContent = `__metadata:\n  version: 8\n  cacheKey: 10c0\n\n"parent@npm:1.0.0":\n  version: 1.0.0\n  resolution: "parent@npm:1.0.0"\n  dependencies:\n    pinned: 1.0.0\n    patched: 1.0.0\n    gitdep: 1.0.0\n`;

    const newDepGraph = await parseYarnLockV2Project(
      pkgJsonContent,
      yarnLockContent,
      {
        includeDevDeps: false,
        includeOptionalDeps: true,
        strictOutOfSync: false,
        pruneWithinTopLevelDeps: false,
        honorAliases: true,
      },
    );

    const pkgs = newDepGraph.getPkgs();
    expect(pkgs.some((x) => x.name === 'pinned')).toBeTruthy();
    expect(pkgs.some((x) => x.name === 'patched')).toBeTruthy();
    expect(pkgs.some((x) => x.name === 'gitdep')).toBeTruthy();
    expect(pkgs.some((x) => x.name === '1.2.3')).toBeFalsy();
    expect(pkgs.some((x) => x.name === 'patch:patched')).toBeFalsy();
    expect(pkgs.some((x) => x.name === 'git')).toBeFalsy();
  });
});

describe.each(['pnpm-lock-v5', 'pnpm-lock-v6', 'pnpm-lock-v9'])(
  'Testing aliases for pnpm %s',
  (lockFileVersionPath) => {
    it('match aliased package', async () => {
      const fixtureName = 'pnpm-lock';
      const pkgJsonContent = readFileSync(
        join(
          __dirname,
          `./fixtures/aliases/pnpm/${lockFileVersionPath}/${fixtureName}/package.json`,
        ),
        'utf8',
      );
      const pkgLockContent = readFileSync(
        join(
          __dirname,
          `./fixtures/aliases/pnpm/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
        ),
        'utf8',
      );

      const newDepGraph = await parsePnpmProject(
        pkgJsonContent,
        pkgLockContent,
        {
          includeDevDeps: true,
          includePeerDeps: true,
          includeOptionalDeps: true,
          strictOutOfSync: true,
          pruneWithinTopLevelDeps: true,
        },
      );

      expect(newDepGraph).toBeDefined;
      expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
      expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
      expect(JSON.stringify(newDepGraph)).not.toContain('"pkg"');
    });
    it('match aliased package also used in transitive deps', async () => {
      const fixtureName = 'pnpm-lock-with-npm-alias-also-on-transitive';
      const pkgJsonContent = readFileSync(
        join(
          __dirname,
          `./fixtures/aliases/pnpm/${lockFileVersionPath}/${fixtureName}/package.json`,
        ),
        'utf8',
      );
      const pkgLockContent = readFileSync(
        join(
          __dirname,
          `./fixtures/aliases/pnpm/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
        ),
        'utf8',
      );

      const newDepGraph = await parsePnpmProject(
        pkgJsonContent,
        pkgLockContent,
        {
          includeDevDeps: true,
          includePeerDeps: true,
          includeOptionalDeps: true,
          strictOutOfSync: true,
          pruneWithinTopLevelDeps: true,
        },
      );

      expect(newDepGraph).toBeDefined;
      expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
      expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
      expect(JSON.stringify(newDepGraph)).not.toContain('"pkg"');
    });

    it('ignore aliased package in transitive deps not throwing out of sync error', async () => {
      const fixtureName = 'pnpm-lock-with-npm-prefixed-sub-dep-version';
      const pkgJsonContent = readFileSync(
        join(
          __dirname,
          `./fixtures/aliases/pnpm/${lockFileVersionPath}/${fixtureName}/package.json`,
        ),
        'utf8',
      );
      const pkgLockContent = readFileSync(
        join(
          __dirname,
          `./fixtures/aliases/pnpm/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
        ),
        'utf8',
      );

      const newDepGraph = await parsePnpmProject(
        pkgJsonContent,
        pkgLockContent,
        {
          includeDevDeps: true,
          includePeerDeps: true,
          includeOptionalDeps: true,
          strictOutOfSync: true,
          pruneWithinTopLevelDeps: true,
        },
      );

      expect(newDepGraph).toBeDefined;
      expect(() => JSON.parse(JSON.stringify(newDepGraph))).not.toThrow();
      expect(JSON.stringify(newDepGraph)).toContain('@yao-pkg/pkg');
      expect(JSON.stringify(newDepGraph)).not.toContain('"pkg"');
    });
  },
);

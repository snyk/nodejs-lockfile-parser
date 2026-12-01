import { join } from 'path';
import { existsSync, readFileSync } from 'fs';
import {
  parsePnpmProject,
  parsePnpmWorkspaceProject,
} from '../../../lib/dep-graph-builders';
import { OpenSourceEcosystems } from '@snyk/error-catalog-nodejs-public';
import { InvalidUserInputError, MissingPnpmImporterError } from '../../../lib';

describe.each(['pnpm-lock-v5', 'pnpm-lock-v6', 'pnpm-lock-v9'])(
  'pnpm dep-graph-builder %s',
  (lockFileVersionPath) => {
    describe('Happy path tests', () => {
      describe('Expected Result tests', () => {
        describe.each([
          'goof',
          'one-dep',
          'cyclic-dep',
          // 'deeply-nested-packages',
          'deeply-scoped',
          'different-versions',
          'local-pkg-without-workspaces',
          // 'dist-tag-sub-dependency',
          'external-tarball',
          'git-ssh-url-deps',
          'simple-override',
          'npm-protocol',
          'scoped-override',
          'alias-sub-dependency',
          'empty-project',
          'git-protocol-peer-deps',
          'codelab-ref-deps',
        ])('[simple tests] project: %s ', (fixtureName) => {
          jest.setTimeout(50 * 1000);
          it('matches expected', async () => {
            const pkgJsonContent = readFileSync(
              join(
                __dirname,
                `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
              ),
              'utf8',
            );
            const lockfilePath = join(
              __dirname,
              `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
            );
            let pkgLockContent: string | undefined = undefined;
            if (existsSync(lockfilePath)) {
              pkgLockContent = readFileSync(lockfilePath, 'utf8');
            }

            const newDepGraph = await parsePnpmProject(
              pkgJsonContent,
              pkgLockContent,
              {
                includeDevDeps: false,
                includeOptionalDeps: false,
                strictOutOfSync: true,
                pruneWithinTopLevelDeps: false,
              },
            );

            const expectedDepGraphJson = JSON.parse(
              readFileSync(
                join(
                  __dirname,
                  `./fixtures/${lockFileVersionPath}/${fixtureName}/expected.json`,
                ),
                'utf8',
              ),
            );

            expect(
              Buffer.from(JSON.stringify(newDepGraph)).toString('base64'),
            ).toBe(
              Buffer.from(JSON.stringify(expectedDepGraphJson)).toString(
                'base64',
              ),
            );
          });
        });
        it('peer dependencies are included if in options', async () => {
          const fixtureName = 'peer-dependencies';
          const pkgJsonContent = readFileSync(
            join(
              __dirname,
              `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
            ),
            'utf8',
          );
          const pkgLockContent = readFileSync(
            join(
              __dirname,
              `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
            ),
            'utf8',
          );

          const newDepGraph = await parsePnpmProject(
            pkgJsonContent,
            pkgLockContent,
            {
              includeDevDeps: false,
              includePeerDeps: true,
              includeOptionalDeps: false,
              strictOutOfSync: false,
              pruneWithinTopLevelDeps: false,
            },
          );

          const expectedDepGraphJson = JSON.parse(
            readFileSync(
              join(
                __dirname,
                `./fixtures/${lockFileVersionPath}/${fixtureName}/expected.json`,
              ),
              'utf8',
            ),
          );

          expect(
            Buffer.from(JSON.stringify(newDepGraph)).toString('base64'),
          ).toBe(
            Buffer.from(JSON.stringify(expectedDepGraphJson)).toString(
              'base64',
            ),
          );
        });
      });

      it('correctly resolves dev=false dependencies when a dependency shows up in both peer and dev deps', async () => {
        const fixtureName = 'duplicate-dev-peer-deps';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
          ),
          'utf8',
        );
        const pkgLockContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
          ),
          'utf8',
        );

        const newDepGraph = await parsePnpmProject(
          pkgJsonContent,
          pkgLockContent,
          {
            includeDevDeps: false,
            includePeerDeps: true,
            includeOptionalDeps: true,
            strictOutOfSync: true,
            pruneWithinTopLevelDeps: false,
          },
        );

        const expectedDepGraphJson = JSON.parse(
          readFileSync(
            join(
              __dirname,
              `./fixtures/${lockFileVersionPath}/${fixtureName}/expected.json`,
            ),
            'utf8',
          ),
        );

        expect(
          Buffer.from(JSON.stringify(newDepGraph)).toString('base64'),
        ).toBe(
          Buffer.from(JSON.stringify(expectedDepGraphJson)).toString('base64'),
        );
      });
    });
    describe('Unhappy path tests', () => {
      it('project: invalid-pkg-json -> fails as expected', async () => {
        const fixtureName = 'invalid-pkg-json';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json_content`,
          ),
          'utf8',
        );
        const pnpmLockContent = '';

        const nodeMajorVersion = parseInt(
          process.version.substring(1).split('.')[0],
          10,
        );
        const expectedErrorMessage =
          nodeMajorVersion >= 22
            ? 'package.json parsing failed with error Expected double-quoted property name in JSON at position 100 (line 6 column 3)'
            : nodeMajorVersion >= 20
              ? 'package.json parsing failed with error Expected double-quoted property name in JSON at position 100'
              : 'package.json parsing failed with error Unexpected token } in JSON at position 100';

        await expect(
          parsePnpmProject(pkgJsonContent, pnpmLockContent, {
            includeDevDeps: false,
            includeOptionalDeps: true,
            pruneWithinTopLevelDeps: true,
            strictOutOfSync: false,
          }),
        ).rejects.toThrow(new InvalidUserInputError(expectedErrorMessage));
      });
      it('project: simple-non-top-level-out-of-sync -> throws OutOfSyncError', async () => {
        const fixtureName = 'missing-non-top-level-deps';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
          ),
          'utf8',
        );
        const pnpmLockContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
          ),
          'utf8',
        );
        await expect(
          parsePnpmProject(pkgJsonContent, pnpmLockContent, {
            includeDevDeps: false,
            includeOptionalDeps: true,
            pruneWithinTopLevelDeps: true,
            strictOutOfSync: true,
          }),
        ).rejects.toThrow(
          new OpenSourceEcosystems.PnpmOutOfSyncError(
            'Dependency ms@0.6.2 was not found in pnpm-lock.yaml. Your package.json and pnpm-lock.yaml are probably out of sync. Please run "pnpm install" and try again.',
          ),
        );
      });
      it('project: simple-top-level-out-of-sync -> throws OutOfSyncError', async () => {
        const fixtureName = 'missing-top-level-deps';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
          ),
          'utf8',
        );
        const pnpmLockContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
          ),
          'utf8',
        );
        await expect(
          parsePnpmProject(pkgJsonContent, pnpmLockContent, {
            includeDevDeps: false,
            includeOptionalDeps: true,
            pruneWithinTopLevelDeps: true,
            strictOutOfSync: true,
          }),
        ).rejects.toThrow(
          new OpenSourceEcosystems.PnpmOutOfSyncError(
            'Dependency lodash was not found in pnpm-lock.yaml. Your package.json and pnpm-lock.yaml are probably out of sync. Please run "pnpm install" and try again.',
          ),
        );
      });

      it('project: simple-non-top-level-out-of-sync does not throws OutOfSyncError for strictOutOfSync=false', async () => {
        const fixtureName = 'missing-non-top-level-deps';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
          ),
          'utf8',
        );
        const pnpmLockContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
          ),
          'utf8',
        );
        const deGraph = parsePnpmProject(pkgJsonContent, pnpmLockContent, {
          includeDevDeps: false,
          includeOptionalDeps: true,
          pruneWithinTopLevelDeps: true,
          strictOutOfSync: false,
        });
        expect(deGraph).toBeDefined();
      });

      it('project: dot-as-dependency does not crash and processes nested deps when "." appears in root dependencies', async () => {
        const fixtureName = 'workspace-with-dot-dep';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/pnpm-lock-v6/${fixtureName}/package.json`,
          ),
          'utf8',
        );
        const pnpmLockContent = readFileSync(
          join(
            __dirname,
            `./fixtures/pnpm-lock-v6/${fixtureName}/pnpm-lock.yaml`,
          ),
          'utf8',
        );
        const depGraph = await parsePnpmProject(
          pkgJsonContent,
          pnpmLockContent,
          {
            includeDevDeps: false,
            includeOptionalDeps: false,
            strictOutOfSync: true,
            pruneWithinTopLevelDeps: false,
          },
        );
        expect(depGraph).toBeDefined();
        expect(depGraph.rootPkg.name).toEqual('dot-dep-project');

        // '.' should not appear as a dependency
        const depPkgNames = depGraph.getDepPkgs().map((pkg) => pkg.name);
        expect(depPkgNames).not.toContain('.');
        // deps from the '.' nested block should be resolved
        expect(depPkgNames).toContain('ms');
        expect(depPkgNames).toContain('debug');
      });

      it('project: simple-top-level-out-of-sync does not throws OutOfSyncError for strictOutOfSync=false', async () => {
        const fixtureName = 'missing-top-level-deps';
        const pkgJsonContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/package.json`,
          ),
          'utf8',
        );
        const pnpmLockContent = readFileSync(
          join(
            __dirname,
            `./fixtures/${lockFileVersionPath}/${fixtureName}/pnpm-lock.yaml`,
          ),
          'utf8',
        );
        const deGraph = parsePnpmProject(pkgJsonContent, pnpmLockContent, {
          includeDevDeps: false,
          includeOptionalDeps: true,
          pruneWithinTopLevelDeps: true,
          strictOutOfSync: false,
        });
        expect(deGraph).toBeDefined();
      });
    });
  },
);

describe('pnpm lockfile with missing importer', () => {
  const pkgJson = JSON.stringify({
    name: 'member',
    version: '1.0.0',
    dependencies: { ms: '2.1.2' },
  });
  const options = {
    includeDevDeps: false,
    includeOptionalDeps: false,
    strictOutOfSync: false,
    pruneWithinTopLevelDeps: false,
  };

  it.each([
    [
      'v6 lockfile without a matching importer',
      "lockfileVersion: '6.0'\n\nimporters:\n  .:\n    dependencies:\n      ms:\n        specifier: 2.1.2\n        version: 2.1.2\n",
    ],
    [
      'v9 lockfile without a matching importer',
      "lockfileVersion: '9.0'\n\nimporters:\n  .:\n    dependencies:\n      ms:\n        specifier: 2.1.2\n        version: 2.1.2\n",
    ],
    [
      'v6 lockfile without importers key',
      "lockfileVersion: '6.0'\n\ndependencies:\n  ms:\n    specifier: 2.1.2\n    version: 2.1.2\n",
    ],
    ['v9 lockfile without importers key', "lockfileVersion: '9.0'\n"],
  ])('throws MissingPnpmImporterError for %s', async (_name, lockfile) => {
    const promise = parsePnpmWorkspaceProject(
      pkgJson,
      lockfile,
      options,
      'packages/member',
    );
    await expect(promise).rejects.toBeInstanceOf(MissingPnpmImporterError);
    await expect(promise).rejects.toThrow('packages/member');
  });

  it('still parses a v6 lockfile with "." under top-level dependencies', async () => {
    const dir = join(
      __dirname,
      './fixtures/pnpm-lock-v6/workspace-with-dot-dep',
    );
    const depGraph = await parsePnpmWorkspaceProject(
      readFileSync(join(dir, 'package.json'), 'utf8'),
      readFileSync(join(dir, 'pnpm-lock.yaml'), 'utf8'),
      options,
      '.',
    );
    expect(depGraph.getDepPkgs().map((p) => p.name)).toContain('debug');
  });
});

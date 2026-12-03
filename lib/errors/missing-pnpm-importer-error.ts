export class MissingPnpmImporterError extends Error {
  public code = 422;
  public name = 'MissingPnpmImporterError';
  public importer: string;

  constructor(importer: string) {
    super(
      `Importer "${importer}" was not found in pnpm-lock.yaml. The workspace ` +
        `project may have been removed or renamed. Please run "pnpm install" ` +
        `and try again.`,
    );
    this.importer = importer;
    Error.captureStackTrace(this, MissingPnpmImporterError);
  }
}

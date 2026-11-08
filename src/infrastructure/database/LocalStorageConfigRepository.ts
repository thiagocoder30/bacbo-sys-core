import { IConfigRepository } from '../../application/ports/IRepository';
import { Result, success, failure } from '../../application/utils/Result';

export class LocalStorageConfigRepository implements IConfigRepository {
  private static readonly KEY = '@BacBoCore:warmedUp';

  async getWarmedUp(): Promise<boolean> {
    try {
      return localStorage.getItem(LocalStorageConfigRepository.KEY) === 'true';
    } catch {
      return false;
    }
  }

  async setWarmedUp(value: boolean): Promise<Result<void, Error>> {
    try {
      localStorage.setItem(LocalStorageConfigRepository.KEY, String(value));
      return success(undefined);
    } catch (e) {
      return failure(e as Error);
    }
  }
}

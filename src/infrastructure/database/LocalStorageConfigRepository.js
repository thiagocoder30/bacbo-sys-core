import { success, failure } from '../../application/utils/Result';
export class LocalStorageConfigRepository {
    static KEY = '@BacBoCore:warmedUp';
    async getWarmedUp() {
        try {
            return localStorage.getItem(LocalStorageConfigRepository.KEY) === 'true';
        }
        catch {
            return false;
        }
    }
    async setWarmedUp(value) {
        try {
            localStorage.setItem(LocalStorageConfigRepository.KEY, String(value));
            return success(undefined);
        }
        catch (e) {
            return failure(e);
        }
    }
}

export class MediaStorage {
  async saveMediaFile(filename: string, blob: Blob) {
    try {
      if (!navigator.storage || !navigator.storage.getDirectory) {
        console.warn('OPFS not supported in this browser');
        return;
      }
      const dir = await navigator.storage.getDirectory();
      const fileHandle = await dir.getFileHandle(filename, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
    } catch (error) {
      console.error('Media storage error:', error);
    }
  }

  async readMediaFile(filename: string): Promise<File | null> {
    try {
       if (!navigator.storage || !navigator.storage.getDirectory) {
        console.warn('OPFS not supported in this browser');
        return null;
      }
      const dir = await navigator.storage.getDirectory();
      const fileHandle = await dir.getFileHandle(filename);
      return await fileHandle.getFile();
    } catch (error) {
      console.error('Media storage error:', error);
      return null;
    }
  }

  async deleteMediaFile(filename: string) {
    try {
       if (!navigator.storage || !navigator.storage.getDirectory) {
        console.warn('OPFS not supported in this browser');
        return;
      }
      const dir = await navigator.storage.getDirectory();
      await dir.removeEntry(filename);
    } catch (error) {
      console.error('Media storage error:', error);
    }
  }
}

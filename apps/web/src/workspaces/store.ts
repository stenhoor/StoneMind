// The presets of every profile, as the desk and the Layouts app share them: the starting ones until the player's
// files are read, then those, saved again when the player changes them (`/settings/layouts-<profile>.json`).
import { type OpfsFileStore } from '@stonemind/files';
import { PROFILES, type PresetSet, type Profile, presetsPath, writeExport, writePresets } from '@stonemind/workspace';
import { importedPresets, profilePresets, startingPresets } from './presets.js';

export class PresetStore extends EventTarget {
  #sets = new Map<Profile, PresetSet>(PROFILES.map((p) => [p, startingPresets(p)]));
  #files: OpfsFileStore | null = null;
  /** Problems reading the files, to say once. */
  readonly problems: string[] = [];

  /** Reads the player's presets files; a profile with none keeps the starting presets. */
  async load(files: OpfsFileStore): Promise<void> {
    this.#files = files;
    for (const p of PROFILES) {
      const path = presetsPath(p);
      const text = (await files.stat(path))?.kind === 'file' ? await (await files.read(path)).text() : null;
      const read = profilePresets(p, text);
      this.#sets.set(p, read.set);
      this.problems.push(...read.problems.map((x) => `Layouts (${p}): ${x}`));
    }
    this.dispatchEvent(new Event('change'));
  }

  get(profile: Profile): PresetSet {
    return this.#sets.get(profile)!;
  }

  /** Changes a profile's presets and saves them. A `change` event follows at once; the file is written after. */
  async set(set: PresetSet): Promise<void> {
    this.#sets.set(set.profile, set);
    this.dispatchEvent(new Event('change'));
    if (!this.#files) return;
    await this.#files.write(presetsPath(set.profile), writePresets(set));
  }

  /** Every profile's presets as one file's text, for export. */
  exportText(): string {
    return writeExport(PROFILES.map((p) => this.get(p)));
  }

  /** What an exported file holds, read but not yet used: the profiles in it, and any problems. */
  read(text: string): ReturnType<typeof importedPresets> {
    return importedPresets(text);
  }
}

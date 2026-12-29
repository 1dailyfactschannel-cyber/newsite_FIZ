import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { media } from "../../../db/schema";
import type { CoreStore } from "../application/core-service";
import { readWorkspace, saveWorkspace } from "./repository";
import { profileRepository } from "./profile-repository";

export const coreStore: CoreStore = {
  read: readWorkspace,
  save: saveWorkspace,
  profiles: profileRepository,
  async media(id) {
    const [asset] = await getDb()
      .select({ owner: media.owner, mime: media.mime, objectKey: media.objectKey })
      .from(media)
      .where(eq(media.id, id));
    return (
      asset && {
        owner: asset.owner,
        mime: asset.mime,
        publication: asset.objectKey.startsWith("dev/publication/")
          ? true
          : asset.objectKey.startsWith("dev/private/")
            ? false
            : undefined,
      }
    );
  },
};

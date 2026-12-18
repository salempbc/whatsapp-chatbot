# Private member portraits and celebrations

SPBC stores each member's optional portrait and makes approved portraits available in the CMS and in private Telegram greeting review. Photos are not automatically posted to WhatsApp or group chats.

## Connect Blomp

1. Make a folder named `spbc/member-photos` in Blomp.
2. Create a dedicated S3 key, limited to that folder and allowing upload, read and delete. Do not share the secret or grant access to other files.
3. In the existing Render service's Environment settings add these variables without modifying any other secrets:

   | Variable | Value |
   |---|---|
   | PHOTO_S3_BUCKET | The existing bucket name shown in the Blomp dashboard |
   | PHOTO_S3_ACCESS_KEY_ID | Dedicated key ID |
   | PHOTO_S3_SECRET_ACCESS_KEY | Dedicated secret |

   The application uses https://storage.blomp.com, us-east-1, SigV4, path-style addressing. It never creates a bucket.
4. After deploying, sign into Settings → Member photo storage → Test storage connection. The test uploads a disposable synthetic PNG, verifies its bytes, and deletes that object. No member photo is used.

Reference: [Blomp’s AWS JavaScript SDK guide](https://www.blomp.com/apps/aws-sdk-javascript/).

## Operations

- People → filter Active without photo → open a member → upload a JPEG, PNG or WebP → Save member. Client compresses photos to fit the existing request limit; original files are not retained by the CMS.
- The member checkbox “Include photo in private birthday and anniversary greetings” can be disabled. Upload only portraits approved for church administration and private greeting preparation.
- Manual editing, replacing and removing the portrait are supported. The previous Blomp object is deleted after the new database reference is committed, provided no other active/archived record still references it. If cleanup fails, it is recorded in server logs and requires storage review.
- The CMS displays available portraits with Today’s greetings and upcoming celebrations. Download the portrait or create a greeting poster. Opening WhatsApp opens only the text; upload the image manually.
- The morning job sends each eligible portrait and wish to the positive numeric primary ADMIN_ID. The normal text summary is still delivered if the portrait is unavailable. A per-draft persisted lease reduces repeated sends. Exactly-once delivery across an ambiguous Telegram network failure cannot be guaranteed.
- In the Telegram greeting review, “Photo and greeting” resends the current approved portrait upon request.
- If all three storage variables are absent, existing database/Telegram storage remains supported. A partially configured store rejects new uploads instead of pretending to save them. Existing photo references remain readable after activating Blomp; old photos are not migrated in bulk.
- Keys and original private object URLs never enter public API responses or Git. Object references use random identifiers, not member names. Images are served through permission-checked, non-cacheable endpoints.
- The encrypted MongoDB backup contains references, not the bytes of photos stored in Blomp. Arrange private photo backups separately, preserve access to the bucket when restoring, and verify restore before relying on the backup.
- A free Render instance may sleep; the existing persisted scheduler catch-up mechanism remains. Availability is not guaranteed around the clock.

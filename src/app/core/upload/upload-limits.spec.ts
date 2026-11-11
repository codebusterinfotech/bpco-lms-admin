// Unit tests for the upload limits the admin app reads from the API (LF83).
import { BACKUP_LIMITS, limitsFromApi } from './upload-limits';

const MB = 1024 * 1024;

describe('upload limits (admin, LF83)', () => {
  it('uses the numbers the API sends', () => {
    expect(
      limitsFromApi({
        video_bytes: 2048 * MB,
        audio_bytes: 100 * MB,
        pdf_bytes: 2048,
        gallery_image_bytes: 10 * MB,
        gallery_files_per_upload: 5,
        course_image_bytes: 5 * MB,
        lesson_thumbnail_bytes: 5 * MB,
        tenant_logo_bytes: 2 * MB,
        signature_bytes: 500 * 1024,
        lesson_text_bytes: 5 * MB,
      }),
    ).toEqual({
      video: 2048 * MB,
      audio: 100 * MB,
      pdf: 2048,
      galleryImage: 10 * MB,
      galleryFiles: 5,
      courseImage: 5 * MB,
      lessonThumbnail: 5 * MB,
      tenantLogo: 2 * MB,
      signature: 500 * 1024,
      lessonTextHtml: 5 * MB,
    });
  });

  it('keeps the backup for a missing or wrong number', () => {
    const got = limitsFromApi({ pdf_bytes: 'abc', video_bytes: -1, audio_bytes: 7 * MB });
    expect(got.pdf).toBe(BACKUP_LIMITS.pdf);
    expect(got.video).toBe(BACKUP_LIMITS.video);
    expect(got.audio).toBe(7 * MB);
    expect(limitsFromApi(null)).toEqual(BACKUP_LIMITS);
  });

  it('backup numbers match the agreed ones (video 2 GB, 20 images per upload)', () => {
    expect(BACKUP_LIMITS.video).toBe(2048 * MB);
    expect(BACKUP_LIMITS.galleryFiles).toBe(20);
  });
});

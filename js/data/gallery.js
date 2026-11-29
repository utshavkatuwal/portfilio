/**
 * Your six gallery photos.
 *
 * TO ADD A PHOTO
 *   1. Copy it into  public/gallery/   (JPG, PNG or WebP; not HEIC).
 *   2. Type its exact file name in `file` below, e.g. file: 'photo-1.jpg'
 *   3. Rewrite `alt` to describe what is really in the picture.
 *
 * Any shape works: photos are cropped to fit their frame. To change which part
 * stays visible, set `position`, e.g. 'center top' or '30% center'.
 * Keep files small (long edge about 1600px) and remove location data first.
 *
 * Slot 1 is the large frame. `title` is the text shown on the frame.
 */
export const galleryItems = [
  { file: 'photo-01.png', title: 'Portrait',        category: 'personal',  alt: 'Utshav Katuwal',                    position: 'center' },
  { file: 'photo-02.jpeg', title: 'Festivals',       category: 'Festivals', alt: 'My technical workspace',            position: 'center' },
  { file: 'photo-05.jpeg', title: 'Special moments',  category: 'project',   alt: 'Screenshot from one of my projects', position: 'center' },
  { file: 'photo-03.jpeg', title: 'Special moments',          category: 'music',     alt: 'A guitar',                          position: 'center' },
  { file: 'photo-04.jpeg', title: 'Special moments',  category: 'music',     alt: 'Keyboard and audio equipment',      position: 'center' },
  { file: 'photo-06.jpeg', title: 'Selected moment', category: 'other',     alt: 'A photograph I chose to share',     position: 'center' },
];

export const galleryCategories = {
  personal: 'Personal',
  workspace: 'Workspace',
  project: 'Project screens',
  music: 'Music',
  other: 'Other',
};

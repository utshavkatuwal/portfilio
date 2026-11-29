# Please confirm before publishing

## Missing information

- [ ] **Public email address** (`js/config.js`), or leave it off.
- [ ] **Formspree link** (`js/config.js`, steps in the README). Until then the form cannot send.
- [ ] **Six photos** (`public/gallery/` and `js/data/gallery.js`). Change the frame titles to
      match your pictures, or set `showEmptySlots: false` to hide unfilled frames.
- [ ] **JarvisMain**: what it does, its technologies and status. The repository could not be
      opened from here. Check that it is public, or visitors will get a 404; if it is private,
      remove the link.

## Wording written for you — keep only what is true

- [ ] **Learning topics** under each of the six skill areas. I chose these. Remove any you are
      not actually studying.
- [ ] **Which tools connect to which area** (`data-tools` in `index.html`).
- [ ] **About text**, including "Each one raises questions about identity, access and trust that
      I want to learn to answer properly", and the phrase "I'm interested in the machinery
      underneath".
- [ ] **"What I'm learning"** descriptions in the Journey section.
- [ ] **Contact invitation** and the footer line.
- [ ] **Diagrams** for CraftLane, RepairConnect and Wilson Academy LMS. They are marked as
      intended designs. Check the order of steps, especially "verification before a technician
      is matched".

## Projects

- [ ] **Status** of CraftLane, RepairConnect and Wilson Academy LMS. None is shown.
- [ ] **Wilson Academy LMS technologies.** None were given, so none are listed.
- [ ] **Wilson Academy LMS**: make sure the school is happy to be named, with the student scale.
- [ ] **Public repositories** for those three, if any.

## EventFlow — what the public repository showed

Read from commit `4f7b0c0` (23 September 2026). The code was read, **not run**.

- The page lists React, Vite, Python, FastAPI, SQLAlchemy and MySQL. Django and Laravel were
  options in your notes but the repository uses FastAPI. The sample `.env` points at SQLite;
  Docker Compose and the README use MySQL.
- "In development" comes from the roadmap's "In Progress" list.
- Payments: I found only a payment status field, no gateway. Your plan says eSewa and Khalti;
  `ROADMAP.md` says Stripe/Khalti. Update whichever is out of date.
- Organizer document submission: not found. Listed as planned.
- QR check-in: the README says scanning, but the check-in page takes a typed token.

## Worth fixing in EventFlow (not shown on the portfolio)

Noticed while reading, which was not a security review. A reviewer opening the repository
could see these.

- [ ] `POST /checkins/verify` has no authentication, and takes `scanned_by_user_id` from the
      request body. Anyone holding a ticket token could mark it used.
- [ ] Admin approve routes get their token from `Depends(lambda: None)`, so it appears to be
      always empty. The routes would then reject everyone, including real admins.
- [ ] `core/config.py` ships a default `SECRET_KEY`. Make startup fail if it is not set.

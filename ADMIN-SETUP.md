# SAUL & D’ai’na content admin setup

## What is in place
- `admin.html`: password sign-in, story create/edit/publish/delete, image upload and media listing.
- Supabase tables: `public.stories`, `public.media_assets`.
- Storage bucket: `site-media` (public file delivery; admin-only uploads/changes).
- RLS protects content editing. Public visitors can read published stories only.
- The admin page has no public sign-up form.

## One-time administrator activation
1. In Supabase Dashboard open Authentication → Users.
2. Add/invite the intended administrator account using Saul's own email address. Do not send the password to anyone.
3. After the user has signed up, set the immutable `app_metadata.role` claim to `admin` for that exact account using a trusted Supabase admin operation. Never use user-editable `user_metadata` for authorization.
4. Sign in at `/admin.html`. If the user was already signed in before the role was assigned, sign out and sign in again to refresh the JWT.

The Supabase publishable key in admin.html is intended for browser use. Never place a Supabase secret or service_role key in this file.

## Deployment
This file is staged on the feature branch `feature/content-admin-cms-2026-12-25`. It must be reviewed and merged before it appears on the production website.

## Current limitation
The existing `stories.html` archive is still a static HTML archive. This admin writes to Supabase; the public archive needs a separate integration change before database stories appear on the website.

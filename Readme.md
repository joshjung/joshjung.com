# joshjung.com

A plain HTML, CSS and JavaScript site. No build step, no dependencies.

Preview locally (needs Node.js; run once to install the server):

```
npm install
npm start
```

then open http://localhost:3000. A server is needed because the gallery uses `fetch`. The server runs with `--dev`, so edits show up on reload without caching.

## Adding photos

Photos live in the `joshjung-com` S3 bucket under `photos/` and are served at `https://joshjung.com/photos/<file>` through CloudFront.

Originals are big (8 to 30 MB), so the site uses resized copies. Generate them with:

```
scripts/resize-photos.sh [folder]     # default: ~/Pictures/Photos/wallpapers
```

For every `NAME.jpg` this writes `resized/NAME-tn.jpg` (256px wide), `NAME-medium.jpg` (1080px) and `NAME-large.jpg` (3840px) inside that folder. Images are never enlarged, and re-running skips files already done. Then upload the originals and resized copies with a long cache header:

```
aws s3 sync ~/Pictures/Photos/wallpapers/resized s3://joshjung-com/photos/ --region us-east-2 \
  --exclude "*" --include "*.jpg" --cache-control "public, max-age=31536000, immutable"
```

Then list them in `data/photos.json`, in display order. For now `src` points at the `-large` version everywhere:

```json
{
  "src": "https://joshjung.com/photos/ridge-large.jpg",
  "title": "Ridge at dawn",
  "alt": "Sunrise over a mountain ridge",
  "width": 3000,
  "height": 2000,
  "enabled": true,
  "featured": true,
  "categories": ["Landscapes"],
  "location": "Colorado",
  "collection": ""
}
```

- `enabled`: when `true`, the photo appears on the photography page. Missing or `false` means it is not shown there.
- `featured`: when `true`, the photo appears on the home page. The two flags are independent: a photo can be featured without being enabled, and the other way round.
- `categories` (a list), `location` (one name), and `collection` (one name, optional) drive the filter bar on the photography page. Any name works: a button appears for each one used by an enabled photo. Spell names the same way every time.
- `src`, `width`, `height` are required. Width and height must be those of the `src` file; they reserve space so the page doesn't jump while loading. `sips -g pixelWidth -g pixelHeight file.jpg` prints them on macOS.
- `title` is shown as a caption. `alt` is the image description for screen readers; it falls back to `title`.
- `srcset` is optional. If you upload resized copies, the browser picks the right one for the screen.
- `full` is optional: the image shown in the full-screen viewer (defaults to `src`).

Note that `enabled: false` only hides a photo on the site. Anything uploaded to `photos/` is still reachable by anyone who knows its URL, and `data/photos.json` is public and lists every file.

## The book

When the online book is live, set `BOOK_URL` at the top of `js/gallery.js`. The home page banner then links to it and a "Read the book online" button appears on the Deliverance Star page. Replace `img/cover-placeholder.svg` with the real cover (and update the `src` in `index.html` and `deliverance-star.html`).

## Deploying

```
npm run deploy
```

This uploads the site files to the `joshjung-com` bucket (HTML is always revalidated, other files are cached for a day) and clears the CloudFront cache. It does not delete anything from the bucket, and it leaves `photos/` alone. It needs the AWS CLI signed in to the account.

Hosting: S3 bucket `joshjung-com` (us-east-2, private) behind CloudFront, with a certificate in ACM and DNS in Route 53.

#!/bin/sh
# Sends out/audio and out/transcripts to the R2 bucket the app reads from. Nothing here goes into git.
#   upload.sh               everything
#   upload.sh transcripts   transcripts only (then raise LISTEN.v in js/listen-data.js, so browsers fetch them again)
cd "$(dirname "$0")/out" || exit 1
B=francais-a2-audio
put() { # the CLI sometimes drops a request, so try three times
  for try in 1 2 3; do npx --yes wrangler@4.86.0 r2 object put "$B/$1" --file "$1" --content-type "$2" --cache-control "$3" --remote >/dev/null 2>&1 && return; done
  echo "FAILED $1"
}
if [ "$1" = one ]; then case "$2" in
  *.mp3) put "$2" audio/mpeg "public, max-age=31536000, immutable" ;;
  *) put "$2" "application/json; charset=utf-8" "public, max-age=300" ;; esac; exit; fi
for d in ${1:-audio transcripts}; do ls "$d" | sed "s|^|$d/|"; done | xargs -P 6 -n 1 "../$(basename "$0")" one

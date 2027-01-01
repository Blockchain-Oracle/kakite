#!/usr/bin/env bash
# Cuts the film that demo.html names into pieces of about 4 seconds, in five sizes, and puts them on Cloudflare,
# so it plays at once wherever somebody is. The biggest size is the film itself: cut, never encoded again.
#   ./film.sh        cut and put online
#   ./film.sh cut    only cut, into .film/
set -euo pipefail
cd "$(dirname "$0")"

readonly PROJECT=kakite-film PLAYER=1.7.5
film=$(sed -n 's/.*data-film="\([^"]*\)".*/\1/p' public/demo.html)
name=$(basename "$film")
whole=public$film.mp4
site=.film/site
pieces=$site/$name
[[ -n $film && -s $whole ]] || { echo "film: $whole isn't here" >&2; exit 1; }

if [[ ! -s $pieces/film.m3u8 ]]; then
  echo "cutting $name"
  rm -rf "$pieces.part" && mkdir -p "$pieces.part"
  # Every size has its picture starts where the film has them, so the player can change size between any two pieces.
  size() { echo "-filter:v:$1 scale=-2:$2:flags=lanczos -c:v:$1 libx264 -preset slow -profile:v:$1 high -crf:v:$1 $3 -maxrate:v:$1 $4 -bufsize:v:$1 $5 -sc_threshold:v:$1 0 -force_key_frames:v:$1 source -pix_fmt:v:$1 yuv420p"; }
  # shellcheck disable=SC2046
  nice ffmpeg -v error -y -i "$whole" \
    -map 0:v -map 0:a -map 0:v -map 0:a -map 0:v -map 0:a -map 0:v -map 0:a -map 0:v -map 0:a \
    $(size 0 540 23 900k 1800k) $(size 1 270 26 220k 440k) $(size 2 360 24 420k 840k) $(size 3 720 22 1800k 3600k) \
    -c:v:4 copy -c:a copy \
    -f hls -hls_time 4 -hls_playlist_type vod -hls_segment_type fmp4 -hls_flags independent_segments \
    -hls_fmp4_init_filename start-%v.mp4 -hls_segment_filename "$pieces.part/%v/%03d.m4s" \
    -var_stream_map "v:0,a:0,name:540 v:1,a:1,name:270 v:2,a:2,name:360 v:3,a:3,name:720 v:4,a:4,name:1080" \
    -master_pl_name film.m3u8 "$pieces.part/%v/list.m3u8"
  rm -rf "$pieces" && mv "$pieces.part" "$pieces"
fi

# The player for browsers that can't play pieces by themselves. Its licence (Apache 2.0) stands in its first lines or beside it.
if [[ ! -s $site/player-$PLAYER.js ]]; then
  box=$(mktemp -d)
  (cd "$box" && npm pack --silent "hls.js@$PLAYER" >/dev/null && tar xzf ./*.tgz)
  cp "$box/package/dist/hls.light.min.js" "$site/player-$PLAYER.js"
  cp "$box/package/LICENSE" "$site/player-LICENSE.txt"
  rm -rf "$box"
fi
# The short moving pictures before and after the film stay on our own server: Safari asks for them in parts, and Pages only sends whole files.

# A new film gets a new name, so a piece never changes and every browser may keep it.
cat >"$site/_headers" <<'EOF'
/*
  Access-Control-Allow-Origin: *
  X-Content-Type-Options: nosniff
  Cache-Control: public, max-age=31536000, immutable
EOF
echo "the player's fingerprint, for data-player in demo.html: sha384-$(openssl dgst -sha384 -binary "$site/player-$PLAYER.js" | openssl base64 -A)"
du -sh "$pieces"/* | awk '{print "  "$2": "$1}'
[[ ${1:-} == cut ]] && exit 0

wrangler pages project list 2>/dev/null | grep -qw "$PROJECT" || wrangler pages project create "$PROJECT" --production-branch main
wrangler pages deploy "$site" --project-name "$PROJECT" --branch main --commit-dirty=true
curl -sSf -m 20 -o /dev/null "https://$PROJECT.pages.dev/$name/film.m3u8" && echo "online: https://$PROJECT.pages.dev/$name/film.m3u8"

#!/bin/sh
# Replace the website CV and give every link a new version stamp, so browsers fetch the new file.
# Usage: tools/update_cv.sh path/to/new-CV.pdf   (run from the repository root)
set -e
[ -n "$1" ] && cp "$1" assets/docs/Atalla_CV.pdf
H=$(md5sum assets/docs/Atalla_CV.pdf | cut -c1-8)
grep -rl "Atalla_CV.pdf" --include=*.html --include=*.js . | xargs sed -i -E "s#assets/docs/Atalla_CV\.pdf(\?v=[a-z0-9]+)?#assets/docs/Atalla_CV.pdf?v=$H#g"
echo "CV links now point to Atalla_CV.pdf?v=$H"

#!/bin/bash
# rules tests, short: [ONE=2] tools/t.sh [file]
cd "$(dirname "$0")/.."; timeout 118 node --test ${1:-tests/*.test.mjs} 2>&1 | grep -E "^not ok|^ok.*finishes|^# (pass|fail|[0-9]|beg|ord|good)|error: |seed" | cut -c1-230

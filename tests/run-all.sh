#!/bin/bash
# Ejecuta a la vez todas las pruebas; falla si alguna falla.
cd "$(dirname "$0")/.."
out=$(mktemp -d); status=0; declare -A jobs
npm test >"$out/unit" 2>&1 & jobs[unit]=$!
for f in tests/e2e/*.mjs; do n=$(basename "$f" .mjs); [ "$n" = helpers ] && continue; node "$f" >"$out/$n" 2>&1 & jobs[$n]=$!; done
for n in "${!jobs[@]}"; do if wait "${jobs[$n]}"; then echo "ok $n"; else status=1; echo "FALLA $n"; grep -vE '^ok|duration' "$out/$n" | head -25; fi; done
exit $status

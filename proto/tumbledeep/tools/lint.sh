# evaluates one Sculta file part by part and prints the parts that fail: sh tools/lint.sh props
f=models/$1.sculta; g="$(mktemp -d)"; timeout 100 node $SCULTA eval --strict --scene --out $g/a.glb $f 2>&1 | grep -o "line [0-9]*: .*" | cut -c1-230 | sort -u | head -${2:-12}; ls $g

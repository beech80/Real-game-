# python3 tools/ed.py file <<< json [[old,new],...] : exact replacements, stops if one is missing
import sys, json
p = sys.argv[1]; s = open(p).read()
for a, b in json.load(sys.stdin):
    if a not in s: print('MISSING', a[:80]); sys.exit(1)
    s = s.replace(a, b)
open(p, 'w').write(s)

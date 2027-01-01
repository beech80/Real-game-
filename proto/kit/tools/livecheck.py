# livecheck.py <saved list_files answer> <site folder>: every live file against the local copy, by sha256
import sys,json,re,os,hashlib
s=open(sys.argv[1]).read();L={m[0]:m[1] for m in re.findall(r'"path":"([^"]+)","size":\d+,"content_type":"[^"]*","sha256":"([0-9a-f]+)"',s)}
b=sys.argv[2];B={os.path.relpath(os.path.join(r,f),b) for r,_,fs in os.walk(b) for f in fs}-{'.arcade'}
print(len(L),'live,',len(B),'local');print('not live:',sorted(B-set(L)));print('only live:',sorted(set(L)-B))
print('different:',[q for q in sorted(B&set(L)) if hashlib.sha256(open(f'{b}/{q}','rb').read()).hexdigest()!=L[q]])

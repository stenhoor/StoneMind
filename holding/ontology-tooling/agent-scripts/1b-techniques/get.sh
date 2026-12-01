#!/bin/bash
for p in "$@"; do
curl -s -L -A "StoneMind research (read-only)" -w "%{http_code}" "https://senseis.xmp.net/?$p" -o "p_$p.html" > code_$p
python3 - "$p" <<'PY'
import html,re,sys
p=sys.argv[1]
b=open(f'p_{p}.html','rb').read()
s=b.decode('latin-1');m=re.search(r'charset=([\w-]+)',s);enc=m.group(1) if m else 'utf-8'
s=b.decode(enc,errors='replace')
s=re.sub(r'<(script|style).*?</\1>','',s,flags=re.S)
s=re.sub(r'<br\s*/?>|</(p|li|tr|div|h\d|dd|dt)>','\n',s)
s=re.sub(r'<[^>]+>','',s); s=html.unescape(s)
s=re.sub(r'\n\s*\n+','\n',s)
i=s.find('last edited by')
open(f'p_{p}.txt','w').write(s[:i] if i>0 else s)
PY
echo "== $p $(cat code_$p) $(wc -c < p_$p.txt)"
sleep 2
done

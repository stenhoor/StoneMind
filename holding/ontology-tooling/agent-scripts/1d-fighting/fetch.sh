for p in "$@"; do
  code=$(curl -sL -A "StoneMind research (read-only)" -o "$p.html" -w '%{http_code}' "https://senseis.xmp.net/?$p")
  echo "$p $code"
  python3 - "$p" <<'PY'
import sys,re,html
p=sys.argv[1]; s=open(p+'.html',encoding='utf-8',errors='replace').read()
s=re.sub(r'(?is)<(script|style).*?</\1>','',s)
s=re.sub(r'(?i)<br\s*/?>|</p>|</li>|</h\d>|</tr>|</div>','\n',s)
s=re.sub(r'<[^>]+>','',s); s=html.unescape(s)
s=re.sub(r'\n\s*\n+','\n',s)
open(p+'.txt','w').write(s)
PY
  sleep 2
done

for p in "$@"; do
  curl -sL -A "StoneMind research (read-only)" -o "$p.html" -w "$p %{http_code}\n" "https://senseis.xmp.net/?$p"
  python3 -c "
import sys,re,html
s=open(sys.argv[1]+'.html',encoding='utf-8',errors='replace').read()
s=re.sub(r'(?s)<(script|style).*?</\1>','',s)
s=re.sub(r'<br\s*/?>|</p>|</div>|</li>|</tr>|</h\d>','\n',s)
s=re.sub(r'<[^>]+>','',s)
s=html.unescape(s)
s=re.sub(r'\n\s*\n+','\n\n',s)
open(sys.argv[1]+'.txt','w').write(s)
" "$p"
  sleep 2
done

import html,re,sys
for p in sys.argv[1:]:
    s=open(p+'.html',encoding='latin-1').read()
    s=re.sub(r'<(script|style)[^>]*>.*?</\1>','',s,flags=re.S)
    s=re.sub(r'<br ?/?>|</p>|</li>|</tr>|</dd>|</dt>|</h\d>|</div>','\n',s)
    s=re.sub(r'<[^>]+>','',s)
    s=html.unescape(s)
    s=re.sub(r'\n\s*\n+','\n',s)
    i=s.find('Partner sites'); s=s[:i] if i>0 else s
    open(p+'.txt','w').write(s)
